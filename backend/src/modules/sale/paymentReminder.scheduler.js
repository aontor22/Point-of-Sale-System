"use strict";

const prisma = require("../../config/prisma");
const { sendCompanyEmail, EMAIL_PATTERN } = require("../../utils/mailer");
const { createUserNotification } = require("../../utils/notification");
const {
  getSettingsBundle,
  toBoolean,
} = require("../../utils/settingsPolicy");

const selectReminderRecipientIds = (users = []) => {
  const activeUsers = users.filter(
    (user) => String(user?.status || "ACTIVE").toUpperCase() === "ACTIVE" && user?.id
  );
  const admins = activeUsers.filter(
    (user) => String(user.roleType || "").toUpperCase() === "ADMIN"
  );
  const selected = admins.length ? admins : activeUsers;
  return [...new Set(selected.map((user) => user.id))];
};

const getReminderRecipientIds = async (companyId) => {
  const users = await prisma.user.findMany({
    where: {
      companyId,
      status: "ACTIVE",
    },
    orderBy: [{ roleType: "asc" }, { createdAt: "asc" }],
    take: 100,
    select: { id: true, roleType: true, status: true },
  });

  return selectReminderRecipientIds(users);
};

const getReminderPolicy = async (companyId) => {
  const bundle = await getSettingsBundle({
    companyId,
    pages: [
      {
        name: "invoice",
        section: "financial",
        page: "invoice-payment",
        defaults: { autoPaymentReminder: true },
      },
      {
        name: "notifications",
        section: "general",
        page: "notifications",
        defaults: { saleAlert: true, adminAlertEmail: "" },
      },
      {
        name: "push",
        section: "app",
        page: "push-notifications",
        defaults: { enablePush: true, notifyPayments: true },
      },
    ],
  });

  return {
    enabled:
      toBoolean(bundle.invoice.autoPaymentReminder, true) &&
      toBoolean(bundle.notifications.saleAlert, true),
    inApp:
      toBoolean(bundle.push.enablePush, true) &&
      toBoolean(bundle.push.notifyPayments, true),
    adminAlertEmail: String(bundle.notifications.adminAlertEmail || "").trim(),
  };
};

const processCompanyPaymentReminders = async ({
  company,
  now = new Date(),
  maxSales = 100,
}) => {
  const policy = await getReminderPolicy(company.id);
  if (!policy.enabled) {
    return { companyId: company.id, overdue: 0, notified: 0, emailSent: false };
  }

  const sales = await prisma.sale.findMany({
    where: {
      companyId: company.id,
      status: { in: ["COMPLETED", "PARTIALLY_RETURNED"] },
      dueAmount: { gt: 0 },
      dueDate: { lt: now },
    },
    orderBy: { dueDate: "asc" },
    take: Math.min(Math.max(Number(maxSales) || 100, 1), 500),
    select: {
      id: true,
      invoiceNo: true,
      dueAmount: true,
      dueDate: true,
      customer: { select: { name: true, email: true } },
    },
  });

  let notified = 0;
  if (policy.inApp && sales.length) {
    const recipientIds = await getReminderRecipientIds(company.id);

    for (const sale of sales) {
      for (const userId of recipientIds) {
        const notification = await createUserNotification({
          companyId: company.id,
          userId,
          title: `Payment overdue: ${sale.invoiceNo}`,
          message: `${sale.customer?.name || "Customer"} owes ${Number(
            sale.dueAmount || 0
          ).toFixed(2)}. Due date: ${new Date(sale.dueDate).toISOString().slice(0, 10)}.`,
          type: "WARNING",
          category: "payments",
          link: "/sales/invoice",
          dedupeMinutes: 1_440,
        });
        if (notification) notified += 1;
      }
    }
  }

  let emailSent = false;
  if (sales.length && EMAIL_PATTERN.test(policy.adminAlertEmail)) {
    try {
      const lines = sales
        .slice(0, 25)
        .map(
          (sale) =>
            `${sale.invoiceNo}: ${Number(sale.dueAmount || 0).toFixed(2)}`
        )
        .join("\n");
      await sendCompanyEmail({
        companyId: company.id,
        to: policy.adminAlertEmail,
        subject: `${company.name} overdue invoice reminder`,
        text: `Overdue invoices (${sales.length})\n\n${lines}`,
      });
      emailSent = true;
    } catch (error) {
      console.error(`Payment reminder email failed for ${company.id}:`, error.message);
    }
  }

  return {
    companyId: company.id,
    overdue: sales.length,
    notified,
    emailSent,
  };
};

const runPaymentReminders = async ({
  companyId = "",
  maxCompanies = 25,
  now = new Date(),
} = {}) => {
  const companies = await prisma.company.findMany({
    where: {
      status: true,
      ...(companyId ? { id: companyId } : {}),
    },
    orderBy: { name: "asc" },
    take: Math.min(Math.max(Number(maxCompanies) || 25, 1), 100),
    select: { id: true, name: true },
  });

  const results = [];
  for (const company of companies) {
    results.push(await processCompanyPaymentReminders({ company, now }));
  }

  return {
    companies: results.length,
    overdue: results.reduce((sum, item) => sum + item.overdue, 0),
    notified: results.reduce((sum, item) => sum + item.notified, 0),
    emailsSent: results.filter((item) => item.emailSent).length,
    results,
  };
};

module.exports = {
  getReminderPolicy,
  getReminderRecipientIds,
  processCompanyPaymentReminders,
  runPaymentReminders,
  selectReminderRecipientIds,
};
