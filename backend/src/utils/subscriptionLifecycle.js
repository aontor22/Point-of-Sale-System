const { randomUUID } = require("crypto");
const prisma = require("../config/prisma");

const normalizeCurrency = (value) => String(value || "USD").trim().toUpperCase() || "USD";

const getSubscriptionLifecycleState = (row = {}, now = new Date()) => {
  const storedStatus = String(row.subscriptionStatus || "Pending").trim().toLowerCase();
  if (["cancelled", "canceled"].includes(storedStatus)) return "Cancelled";
  if (storedStatus === "superseded") return "Superseded";
  if (storedStatus === "renewed") return "Renewed";
  if (["pending", "renewal due", "failed", "refunded"].includes(storedStatus)) {
    return storedStatus === "renewal due"
      ? "Renewal Due"
      : storedStatus.charAt(0).toUpperCase() + storedStatus.slice(1);
  }

  const expiryDate = row.expiryDate ? new Date(row.expiryDate) : null;
  const graceEndsAt = row.graceEndsAt ? new Date(row.graceEndsAt) : expiryDate;
  if (!expiryDate || Number.isNaN(expiryDate.getTime())) return "Active";
  if (now <= expiryDate) return "Active";
  if (
    !row.cancelAtPeriodEnd &&
    graceEndsAt &&
    !Number.isNaN(graceEndsAt.getTime()) &&
    now <= graceEndsAt
  ) {
    return "Grace";
  }
  return row.cancelAtPeriodEnd ? "Cancelled" : "Expired";
};

const revokeCompanySessions = (tx, companyId) =>
  tx.user.updateMany({
    where: { companyId },
    data: { authVersion: { increment: 1 } },
  });

const reconcileSubscriptionLifecycle = async ({
  client = prisma,
  now = new Date(),
  updatedById = null,
} = {}) => {
  const effectiveNow = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(effectiveNow.getTime())) {
    throw new Error("Subscription reconciliation time must be a valid date");
  }

  return client.$transaction(async (tx) => {
    // Lock companies first and subscriptions second. Manual activation, renewal,
    // cancellation and the scheduler use the same order to avoid deadlocks and
    // prevent stale reconciliation from expiring a subscription that was just renewed.
    const currentCompanies = await tx.$queryRawUnsafe(`
      SELECT company_row."id", company_row."currentSubscriptionId"
      FROM "Company" company_row
      LEFT JOIN "SuperAdminDeletedCompany" deleted
        ON deleted."companyId" = company_row."id"
      WHERE deleted."companyId" IS NULL
        AND company_row."currentSubscriptionId" IS NOT NULL
      ORDER BY company_row."id" ASC
      FOR UPDATE OF company_row
    `);

    const result = {
      reviewed: currentCompanies.length,
      active: 0,
      grace: 0,
      expired: 0,
      cancelled: 0,
      renewalDueCreated: 0,
      sessionsRevoked: 0,
    };

    for (const company of currentCompanies) {
      const lockedRows = await tx.$queryRawUnsafe(`
        SELECT transaction_row.*
        FROM "SuperAdminPurchaseTransaction" transaction_row
        WHERE transaction_row."id" = $1
          AND transaction_row."companyId" = $2
        LIMIT 1
        FOR UPDATE OF transaction_row
      `, company.currentSubscriptionId, company.id);
      const row = lockedRows[0];
      if (!row) continue;

      const state = getSubscriptionLifecycleState(row, effectiveNow);
      const expiredOrCancelled = state === "Expired" || state === "Cancelled";

      if ((state === "Grace" || expiredOrCancelled) && row.autoRenew && !row.cancelAtPeriodEnd) {
        const existingRenewal = await tx.$queryRawUnsafe(
          `SELECT "id"
           FROM "SuperAdminPurchaseTransaction"
           WHERE "renewedFromId" = $1
             AND LOWER("subscriptionStatus") IN ('renewal due', 'pending', 'active')
           LIMIT 1`,
          row.id
        );

        if (!existingRenewal.length) {
          const renewalId = randomUUID();
          const renewalNo = `TXN-${effectiveNow.getTime().toString(36).toUpperCase()}-${randomUUID().slice(0, 8).toUpperCase()}`;
          const created = await tx.$executeRawUnsafe(`
            INSERT INTO "SuperAdminPurchaseTransaction" (
              "id", "transactionNo", "companyId", "packageId", "companyName", "packageName",
              "billingCycle", "autoRenew", "subscriptionStatus", "maxUsersSnapshot", "maxStoresSnapshot",
              "featuresSnapshot", "renewedFromId", "paymentMethod", "amount", "currency", "status",
              "purchaseDate", "expiryDate", "note", "updatedById"
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Renewal Due',$9,$10,$11,$12,$13,$14,$15,'Pending',$16,NULL,$17,$18)
            ON CONFLICT DO NOTHING
          `,
            renewalId,
            renewalNo,
            row.companyId,
            row.packageId,
            row.companyName,
            row.packageName,
            row.billingCycle,
            true,
            Math.max(1, Number(row.maxUsersSnapshot || 1)),
            Math.max(1, Number(row.maxStoresSnapshot || 1)),
            row.featuresSnapshot || null,
            row.id,
            row.paymentMethod || "Card",
            Number(row.amount || 0),
            normalizeCurrency(row.currency),
            effectiveNow,
            `Automatic renewal payment is due for ${row.transactionNo}`,
            updatedById
          );
          result.renewalDueCreated += Number(created || 0);
        }
      }

      if (state === "Active") {
        if (String(row.subscriptionStatus || "").toLowerCase() !== "active") {
          await tx.$executeRawUnsafe(
            `UPDATE "SuperAdminPurchaseTransaction"
             SET "subscriptionStatus" = 'Active', "updatedAt" = CURRENT_TIMESTAMP
             WHERE "id" = $1`,
            row.id
          );
        }
        result.active += 1;
        continue;
      }

      if (state === "Grace") {
        await tx.$executeRawUnsafe(
          `UPDATE "SuperAdminPurchaseTransaction"
           SET "subscriptionStatus" = 'Grace', "updatedAt" = CURRENT_TIMESTAMP
           WHERE "id" = $1`,
          row.id
        );
        result.grace += 1;
        continue;
      }

      if (expiredOrCancelled) {
        const finalStatus = state === "Cancelled" ? "Cancelled" : "Expired";
        await tx.$executeRawUnsafe(
          `UPDATE "SuperAdminPurchaseTransaction"
           SET "subscriptionStatus" = $1, "updatedAt" = CURRENT_TIMESTAMP
           WHERE "id" = $2`,
          finalStatus,
          row.id
        );
        const cleared = await tx.company.updateMany({
          where: { id: row.companyId, currentSubscriptionId: row.id },
          data: { currentSubscriptionId: null },
        });
        if (Number(cleared.count || 0) > 0) {
          const revoked = await revokeCompanySessions(tx, row.companyId);
          result.sessionsRevoked += Number(revoked.count || 0);
        }
        if (state === "Cancelled") result.cancelled += 1;
        else result.expired += 1;
      }
    }

    return result;
  }, { timeout: 30_000 });
};

module.exports = {
  getSubscriptionLifecycleState,
  reconcileSubscriptionLifecycle,
};
