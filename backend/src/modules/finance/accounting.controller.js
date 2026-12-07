const accounting = require("./accounting.service");
const { hasPermission } = require("../../middleware/permission.middleware");
const compliance = require("./compliance.service");
const send = (res, data, message = "Success", status = 200) => res.status(status).json({ success: true, message, data });
const syncBatchSize = value => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 250;
  return Math.min(Math.max(Math.trunc(parsed), 1), 250);
};

const getAccounts = async (req, res, next) => { try { send(res, await accounting.listAccounts({ ...req.query, companyId: req.user.companyId }), "Chart of accounts fetched"); } catch (e) { next(e); } };
const createAccount = async (req, res, next) => { try { send(res, { account: await accounting.createAccount({ companyId: req.user.companyId, userId: req.user.id, payload: req.body }) }, "Account created", 201); } catch (e) { next(e); } };
const updateAccount = async (req, res, next) => { try { send(res, { account: await accounting.updateAccount({ companyId: req.user.companyId, id: req.params.id, payload: req.body }) }, "Account updated"); } catch (e) { next(e); } };
const getFiscalPeriods = async (req, res, next) => { try { send(res, await accounting.listFiscalPeriods({ companyId: req.user.companyId }), "Fiscal periods fetched"); } catch (e) { next(e); } };
const createFiscalPeriod = async (req, res, next) => { try { send(res, { fiscalPeriod: await accounting.createFiscalPeriod({ companyId: req.user.companyId, userId: req.user.id, payload: req.body }) }, "Fiscal period created", 201); } catch (e) { next(e); } };
const closeFiscalPeriod = async (req, res, next) => {
  try {
    await accounting.syncAccountingUntilCaughtUp({ companyId: req.user.companyId, userId: req.user.id, limit: 250 });
    send(res, await compliance.closeFiscalPeriod({ companyId: req.user.companyId, userId: req.user.id, id: req.params.id }), "Fiscal period closed with retained earnings transfer");
  } catch (e) { next(e); }
};
const reopenFiscalPeriod = async (req, res, next) => { try { send(res, await compliance.reopenFiscalPeriod({ companyId: req.user.companyId, userId: req.user.id, id: req.params.id }), "Fiscal period reopened and closing entries voided"); } catch (e) { next(e); } };
const lockFiscalPeriod = async (req, res, next) => { try { send(res, { fiscalPeriod: await accounting.changeFiscalPeriodStatus({ companyId: req.user.companyId, userId: req.user.id, id: req.params.id, action: "lock" }) }, "Fiscal period locked"); } catch (e) { next(e); } };
const syncAccounting = async (req, res, next) => {
  try {
    send(res, await accounting.syncAccountingUntilCaughtUp({
      companyId: req.user.companyId,
      userId: req.user.id,
      limit: syncBatchSize(req.body?.limit),
    }), "Accounting sources synchronized");
  } catch (e) { next(e); }
};
const getStatements = async (req, res, next) => {
  try {
    const statements = await accounting.getFinancialStatements({ ...req.query, companyId: req.user.companyId, userId: req.user.id, autoSync: false });
    const scopes = { balanceSheet: "finance.balance-sheet.view", trialBalance: "finance.trial-balance.view", cashFlow: "finance.cash-flow.view", profitLoss: "finance.profit-loss.view" };
    const visible = Object.fromEntries(Object.entries(scopes).filter(([, key]) => hasPermission(req.user, key)).map(([name]) => [name, statements[name]]));
    send(res, visible, "Financial statements fetched");
  } catch (e) { next(e); }
};
const getGeneralLedger = async (req, res, next) => { try { send(res, await accounting.getGeneralLedger({ ...req.query, companyId: req.user.companyId }), "General ledger fetched"); } catch (e) { next(e); } };

module.exports = { getAccounts, createAccount, updateAccount, getFiscalPeriods, createFiscalPeriod, closeFiscalPeriod, reopenFiscalPeriod, lockFiscalPeriod, syncAccounting, getStatements, getGeneralLedger };
