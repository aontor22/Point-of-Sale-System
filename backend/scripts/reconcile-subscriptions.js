require("dotenv").config();

const { randomUUID } = require("crypto");
const prisma = require("../src/config/prisma");
const { reconcileSubscriptionLifecycle } = require("../src/utils/subscriptionLifecycle");

const writeSystemActivity = async (summary) => {
  try {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "SuperAdminActivityLog"
       ("id", "module", "action", "title", "description", "status", "actorName", "actorRole", "ipAddress")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      randomUUID(),
      "Super Admin Subscription",
      "Scheduled Reconcile",
      "Subscription lifecycle reconciled automatically",
      `${summary.reviewed} current subscriptions reviewed; ${summary.expired} expired, ${summary.cancelled} cancelled and ${summary.renewalDueCreated} renewal records created`,
      "Success",
      "Subscription Scheduler",
      "System",
      null
    );
  } catch (error) {
    console.error("Subscription reconciliation succeeded, but activity logging failed:", error.message);
  }
};

const run = async () => {
  const summary = await reconcileSubscriptionLifecycle();
  await writeSystemActivity(summary);
  console.log(JSON.stringify({ success: true, summary }, null, 2));
};

run()
  .catch((error) => {
    console.error("Subscription reconciliation failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
