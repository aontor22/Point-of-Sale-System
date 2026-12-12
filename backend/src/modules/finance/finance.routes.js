const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission, anyPermission } = require("../../middleware/permission.middleware");
const {
  getFinanceOptions,
  getBankChoiceOptions,
  getExpenseOptions,
  getIncomeOptions,
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
  getIncomes,
  createIncome,
  updateIncome,
  deleteIncome,
  getBankAccounts,
  createBankAccount,
  updateBankAccount,
  deleteBankAccount,
  getMoneyTransfers,
  createMoneyTransfer,
  updateMoneyTransfer,
  deleteMoneyTransfer,
  getBalanceSheet,
  getTrialBalance,
  getCashFlow,
  getAccountStatement,
} = require("./finance.controller");


const {
  getOperationsOptions,
  getCashRegisters,
  createCashRegister,
  updateCashRegister,
  getCashSessions,
  openCashSession,
  addCashMovement,
  previewCashSession,
  closeCashSession,
  getDailyClosings,
  createDailyClosing,
  getBankTransactions,
  getJournalEntries,
  createJournalEntry,
  postJournalEntry,
  voidJournalEntry,
} = require("./financeOperations.controller");


const {
  getAccounts,
  createAccount,
  updateAccount,
  getFiscalPeriods,
  createFiscalPeriod,
  closeFiscalPeriod,
  reopenFiscalPeriod,
  lockFiscalPeriod,
  syncAccounting,
  getStatements,
  getGeneralLedger,
} = require("./accounting.controller");

const {
  getTaxCodes,
  createTaxCode,
  updateTaxCode,
  getTaxSummary,
  createTaxAdjustment,
  syncTaxAccounting,
  getBankReconciliations,
  createBankReconciliation,
  autoMatchBankReconciliation,
  matchBankStatementLine,
  completeBankReconciliation,
  getPeriodClosePreview,
  getReconciliationMatchOptions,
} = require("./compliance.controller");

const { getFixedAssets, createFixedAsset, depreciateAsset, disposeAsset, getBudgets, createBudget, updateBudget, approveBudget, getBudgetVariance, getPayrollAccounting, accruePayroll, payPayroll } = require("./planning.controller");

const { requireExpenseExport, requireIncomeExport, requireBankExport, requireTransferExport, requireBalanceSheetExport, requireTrialBalanceExport, requireCashFlowExport, requireAccountStatementExport } = require("./finance-transaction-access.middleware");
const requireAdvancedFinanceCompany = (req, res, next) => {
  if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
    return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
  }
  return next();
};
const router = express.Router();

router.get("/fixed-assets", auth, requireAdvancedFinanceCompany, permission("finance.fixed-assets.view"), getFixedAssets);
router.post("/fixed-assets", auth, requireAdvancedFinanceCompany, permission("finance.fixed-assets.create"), createFixedAsset);
router.post("/fixed-assets/:id/depreciate", auth, requireAdvancedFinanceCompany, permission("finance.fixed-assets.depreciate"), depreciateAsset);
router.post("/fixed-assets/:id/dispose", auth, requireAdvancedFinanceCompany, permission("finance.fixed-assets.dispose"), disposeAsset);
router.get("/budgets", auth, requireAdvancedFinanceCompany, permission("finance.budgets.view"), getBudgets);
router.post("/budgets", auth, requireAdvancedFinanceCompany, permission("finance.budgets.create"), createBudget);
router.put("/budgets/:id", auth, requireAdvancedFinanceCompany, permission("finance.budgets.update"), updateBudget);
router.post("/budgets/:id/approve", auth, requireAdvancedFinanceCompany, permission("finance.budgets.approve"), approveBudget);
router.get("/budget-variance", auth, requireAdvancedFinanceCompany, permission("finance.budgets.view"), getBudgetVariance);
router.get("/payroll-accounting", auth, requireAdvancedFinanceCompany, permission("finance.payroll-accounting.view"), getPayrollAccounting);
router.post("/payroll-accounting/:id/accrue", auth, requireAdvancedFinanceCompany, permission("finance.payroll-accounting.accrue"), accruePayroll);
router.post("/payroll-accounting/:id/pay", auth, requireAdvancedFinanceCompany, permission("finance.payroll-accounting.pay"), payPayroll);

router.get("/tax-codes", auth, requireAdvancedFinanceCompany, permission("finance.tax-codes.view"), getTaxCodes);
router.post("/tax-codes", auth, requireAdvancedFinanceCompany, permission("finance.tax-codes.create"), createTaxCode);
router.put("/tax-codes/:id", auth, requireAdvancedFinanceCompany, permission("finance.tax-codes.update"), updateTaxCode);
router.get("/tax-summary", auth, requireAdvancedFinanceCompany, permission("finance.tax-summary.view"), getTaxSummary);
router.post("/tax-adjustments", auth, requireAdvancedFinanceCompany, permission("finance.tax-adjustments.create"), createTaxAdjustment);
router.post("/tax-accounting/sync", auth, requireAdvancedFinanceCompany, permission("finance.tax-accounting.sync"), syncTaxAccounting);

router.get("/bank-reconciliations/options", auth, requireAdvancedFinanceCompany, anyPermission(["finance.bank-reconciliations.view", "finance.bank-reconciliations.create"]), getBankChoiceOptions);
router.get("/bank-reconciliations/:id/lines/:lineId/options", auth, requireAdvancedFinanceCompany, permission("finance.bank-reconciliations.view"), permission("finance.bank-reconciliations.match"), getReconciliationMatchOptions);
router.get("/bank-reconciliations", auth, requireAdvancedFinanceCompany, permission("finance.bank-reconciliations.view"), getBankReconciliations);
router.post("/bank-reconciliations", auth, requireAdvancedFinanceCompany, permission("finance.bank-reconciliations.create"), createBankReconciliation);
router.post("/bank-reconciliations/:id/auto-match", auth, requireAdvancedFinanceCompany, permission("finance.bank-reconciliations.auto-match"), autoMatchBankReconciliation);
router.post("/bank-reconciliations/:id/lines/:lineId/match", auth, requireAdvancedFinanceCompany, permission("finance.bank-reconciliations.match"), matchBankStatementLine);
router.post("/bank-reconciliations/:id/complete", auth, requireAdvancedFinanceCompany, permission("finance.bank-reconciliations.complete"), completeBankReconciliation);
router.get("/fiscal-periods/:id/close-preview", auth, requireAdvancedFinanceCompany, permission("finance.fiscal-periods.view"), getPeriodClosePreview);

router.get("/accounts", auth, requireAdvancedFinanceCompany, permission("finance.accounts.view"), getAccounts);
router.post("/accounts", auth, requireAdvancedFinanceCompany, permission("finance.accounts.create"), createAccount);
router.put("/accounts/:id", auth, requireAdvancedFinanceCompany, permission("finance.accounts.update"), updateAccount);
router.get("/fiscal-periods", auth, requireAdvancedFinanceCompany, permission("finance.fiscal-periods.view"), getFiscalPeriods);
router.post("/fiscal-periods", auth, requireAdvancedFinanceCompany, permission("finance.fiscal-periods.create"), createFiscalPeriod);
router.post("/fiscal-periods/:id/close", auth, requireAdvancedFinanceCompany, permission("finance.fiscal-periods.close"), closeFiscalPeriod);
router.post("/fiscal-periods/:id/reopen", auth, requireAdvancedFinanceCompany, permission("finance.fiscal-periods.reopen"), reopenFiscalPeriod);
router.post("/fiscal-periods/:id/lock", auth, requireAdvancedFinanceCompany, permission("finance.fiscal-periods.lock"), lockFiscalPeriod);
router.post("/accounting/sync", auth, requireAdvancedFinanceCompany, permission("finance.accounting.sync"), syncAccounting);
router.get("/financial-statements", auth, requireAdvancedFinanceCompany, anyPermission(["finance.balance-sheet.view", "finance.trial-balance.view", "finance.cash-flow.view", "finance.profit-loss.view"]), getStatements);
router.get("/general-ledger", auth, requireAdvancedFinanceCompany, permission("finance.account-statement.view"), requireAccountStatementExport, getGeneralLedger);

router.get("/options", auth, requireAdvancedFinanceCompany, permission("finance.view"), getFinanceOptions);

router.get("/operations/options", auth, requireAdvancedFinanceCompany, anyPermission(["finance.view", "finance.cash-registers.create", "finance.cash-registers.update", "finance.cash-sessions.open", "finance.cash-sessions.movement", "finance.cash-sessions.close", "finance.cash-sessions.view", "finance.journal-entries.create", "finance.fixed-assets.create", "finance.fixed-assets.dispose", "finance.payroll-accounting.pay", "finance.budgets.create", "finance.budgets.update", "finance.tax-codes.create", "finance.tax-codes.update", "finance.tax-adjustments.create", "finance.tax-accounting.sync", "finance.account-statement.view"]), getOperationsOptions);

router.get("/cash-registers", auth, requireAdvancedFinanceCompany, permission("finance.cash-registers.view"), getCashRegisters);
router.post("/cash-registers", auth, requireAdvancedFinanceCompany, permission("finance.cash-registers.create"), createCashRegister);
router.put("/cash-registers/:id", auth, requireAdvancedFinanceCompany, permission("finance.cash-registers.update"), updateCashRegister);

router.get("/cash-sessions", auth, requireAdvancedFinanceCompany, permission("finance.cash-sessions.view"), getCashSessions);
router.post("/cash-sessions/open", auth, requireAdvancedFinanceCompany, permission("finance.cash-sessions.open"), openCashSession);
router.post("/cash-sessions/:id/movements", auth, requireAdvancedFinanceCompany, permission("finance.cash-sessions.movement"), addCashMovement);
router.post("/cash-sessions/:id/close", auth, requireAdvancedFinanceCompany, permission("finance.cash-sessions.close"), closeCashSession);

router.get("/daily-closings/preview", auth, requireAdvancedFinanceCompany, permission("finance.cash-sessions.view"), previewCashSession);
router.get("/daily-closings", auth, requireAdvancedFinanceCompany, permission("finance.daily-closings.view"), getDailyClosings);
router.post("/daily-closings", auth, requireAdvancedFinanceCompany, permission("finance.cash-sessions.close"), createDailyClosing);

router.get("/bank-transactions", auth, requireAdvancedFinanceCompany, permission("finance.bank-transactions.view"), getBankTransactions);

router.get("/journal-entries", auth, requireAdvancedFinanceCompany, permission("finance.journal-entries.view"), getJournalEntries);
router.post("/journal-entries", auth, requireAdvancedFinanceCompany, permission("finance.journal-entries.create"), createJournalEntry);
router.post("/journal-entries/:id/post", auth, requireAdvancedFinanceCompany, permission("finance.journal-entries.post"), postJournalEntry);
router.post("/journal-entries/:id/void", auth, requireAdvancedFinanceCompany, permission("finance.journal-entries.void"), voidJournalEntry);


router.get("/expenses/options", auth, requireAdvancedFinanceCompany, permission("finance.expenses.view"), getExpenseOptions);
router.get("/expenses", auth, requireAdvancedFinanceCompany, permission("finance.expenses.view"), requireExpenseExport, getExpenses);
router.post("/expenses", auth, requireAdvancedFinanceCompany, permission("finance.expenses.create"), createExpense);
router.put("/expenses/:id", auth, requireAdvancedFinanceCompany, permission("finance.expenses.update"), updateExpense);
router.delete("/expenses/:id", auth, requireAdvancedFinanceCompany, permission("finance.expenses.delete"), deleteExpense);

router.get("/income/options", auth, requireAdvancedFinanceCompany, permission("finance.income.view"), getIncomeOptions);
router.get("/income", auth, requireAdvancedFinanceCompany, permission("finance.income.view"), requireIncomeExport, getIncomes);
router.post("/income", auth, requireAdvancedFinanceCompany, permission("finance.income.create"), createIncome);
router.put("/income/:id", auth, requireAdvancedFinanceCompany, permission("finance.income.update"), updateIncome);
router.delete("/income/:id", auth, requireAdvancedFinanceCompany, permission("finance.income.delete"), deleteIncome);

router.get("/bank-accounts", auth, requireAdvancedFinanceCompany, permission("finance.bank.view"), requireBankExport, getBankAccounts);
router.post(
  "/bank-accounts",
  auth,
  permission("finance.bank.create"),
  createBankAccount
);
router.put(
  "/bank-accounts/:id",
  auth,
  permission("finance.bank.update"),
  updateBankAccount
);
router.delete(
  "/bank-accounts/:id",
  auth,
  permission("finance.bank.delete"),
  deleteBankAccount
);

router.get("/money-transfer/options", auth, requireAdvancedFinanceCompany, permission("finance.transfer.view"), getBankChoiceOptions);
router.get("/money-transfer", auth, requireAdvancedFinanceCompany, permission("finance.transfer.view"), requireTransferExport, getMoneyTransfers);
router.post(
  "/money-transfer",
  auth,
  permission("finance.transfer.create"),
  createMoneyTransfer
);
router.put(
  "/money-transfer/:id",
  auth,
  permission("finance.transfer.update"),
  updateMoneyTransfer
);
router.delete(
  "/money-transfer/:id",
  auth,
  permission("finance.transfer.delete"),
  deleteMoneyTransfer
);

router.get("/balance-sheet", auth, requireAdvancedFinanceCompany, permission("finance.balance-sheet.view"), requireBalanceSheetExport, getBalanceSheet);
router.get("/trial-balance", auth, requireAdvancedFinanceCompany, permission("finance.trial-balance.view"), requireTrialBalanceExport, getTrialBalance);
router.get("/cash-flow", auth, requireAdvancedFinanceCompany, permission("finance.cash-flow.view"), requireCashFlowExport, getCashFlow);
router.get("/account-statement", auth, requireAdvancedFinanceCompany, permission("finance.account-statement.view"), requireAccountStatementExport, getAccountStatement);

module.exports = router;
