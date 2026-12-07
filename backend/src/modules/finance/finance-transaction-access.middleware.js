const { permission } = require("../../middleware/permission.middleware");

const requireExport = key => (req, res, next) => {
  if (req.query.export === undefined || req.query.export === "0") return next();
  if (req.query.export !== "1") return res.status(400).json({ success: false, message: "export must be 0 or 1" });
  return permission(key)(req, res, next);
};

module.exports = {
  requireExpenseExport: requireExport("finance.expenses.export"),
  requireIncomeExport: requireExport("finance.income.export"),
  requireBankExport: requireExport("finance.bank.export"),
  requireTransferExport: requireExport("finance.transfer.export"),
  requireBalanceSheetExport: requireExport("finance.balance-sheet.export"),
  requireTrialBalanceExport: requireExport("finance.trial-balance.export"),
  requireCashFlowExport: requireExport("finance.cash-flow.export"),
  requireAccountStatementExport: requireExport("finance.account-statement.export"),
};
