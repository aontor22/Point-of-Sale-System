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
} = require("./compliance.controller");

const { getFixedAssets, createFixedAsset, depreciateAsset, disposeAsset, getBudgets, createBudget, updateBudget, approveBudget, getBudgetVariance, getPayrollAccounting, accruePayroll, payPayroll } = require("./planning.controller");

const { requireExpenseExport, requireIncomeExport, requireBankExport, requireTransferExport, requireBalanceSheetExport, requireTrialBalanceExport, requireCashFlowExport, requireAccountStatementExport } = require("./finance-transaction-access.middleware");
const router = express.Router();

router.get("/fixed-assets", auth, permission("finance.view"), getFixedAssets);
router.post("/fixed-assets", auth, permission("finance.create"), createFixedAsset);
router.post("/fixed-assets/:id/depreciate", auth, permission("finance.update"), depreciateAsset);
router.post("/fixed-assets/:id/dispose", auth, permission("finance.update"), disposeAsset);
router.get("/budgets", auth, permission("finance.view"), getBudgets);
router.post("/budgets", auth, permission("finance.create"), createBudget);
router.put("/budgets/:id", auth, permission("finance.update"), updateBudget);
router.post("/budgets/:id/approve", auth, permission("finance.update"), approveBudget);
router.get("/budget-variance", auth, permission("finance.view"), getBudgetVariance);
router.get("/payroll-accounting", auth, permission("finance.view"), getPayrollAccounting);
router.post("/payroll-accounting/:id/accrue", auth, permission("finance.update"), accruePayroll);
router.post("/payroll-accounting/:id/pay", auth, permission("finance.update"), payPayroll);

router.get("/tax-codes", auth, permission("finance.view"), getTaxCodes);
router.post("/tax-codes", auth, permission("finance.create"), createTaxCode);
router.put("/tax-codes/:id", auth, permission("finance.update"), updateTaxCode);
router.get("/tax-summary", auth, permission("finance.view"), getTaxSummary);
router.post("/tax-adjustments", auth, permission("finance.create"), createTaxAdjustment);
router.post("/tax-accounting/sync", auth, permission("finance.update"), syncTaxAccounting);

router.get("/bank-reconciliations/options", auth, permission("finance.view"), getBankChoiceOptions);
router.get("/bank-reconciliations", auth, permission("finance.view"), getBankReconciliations);
router.post("/bank-reconciliations", auth, permission("finance.bank.manage"), createBankReconciliation);
router.post("/bank-reconciliations/:id/auto-match", auth, permission("finance.bank.manage"), autoMatchBankReconciliation);
router.post("/bank-reconciliations/:id/lines/:lineId/match", auth, permission("finance.bank.manage"), matchBankStatementLine);
router.post("/bank-reconciliations/:id/complete", auth, permission("finance.bank.manage"), completeBankReconciliation);
router.get("/fiscal-periods/:id/close-preview", auth, permission("finance.view"), getPeriodClosePreview);

router.get("/accounts", auth, permission("finance.view"), getAccounts);
router.post("/accounts", auth, permission("finance.create"), createAccount);
router.put("/accounts/:id", auth, permission("finance.update"), updateAccount);
router.get("/fiscal-periods", auth, permission("finance.view"), getFiscalPeriods);
router.post("/fiscal-periods", auth, permission("finance.create"), createFiscalPeriod);
router.post("/fiscal-periods/:id/close", auth, permission("finance.update"), closeFiscalPeriod);
router.post("/fiscal-periods/:id/reopen", auth, permission("finance.update"), reopenFiscalPeriod);
router.post("/fiscal-periods/:id/lock", auth, permission("finance.update"), lockFiscalPeriod);
router.post("/accounting/sync", auth, permission("finance.update"), syncAccounting);
router.get("/financial-statements", auth, anyPermission(["finance.balance-sheet.view", "finance.trial-balance.view", "finance.cash-flow.view", "finance.profit-loss.view"]), getStatements);
router.get("/general-ledger", auth, permission("finance.account-statement.view"), requireAccountStatementExport, getGeneralLedger);

router.get("/options", auth, permission("finance.view"), getFinanceOptions);

router.get("/operations/options", auth, permission("finance.view"), getOperationsOptions);

router.get("/cash-registers", auth, permission("finance.view"), getCashRegisters);
router.post("/cash-registers", auth, permission("finance.create"), createCashRegister);
router.put("/cash-registers/:id", auth, permission("finance.update"), updateCashRegister);

router.get("/cash-sessions", auth, permission("finance.view"), getCashSessions);
router.post("/cash-sessions/open", auth, permission("finance.create"), openCashSession);
router.post("/cash-sessions/:id/movements", auth, permission("finance.create"), addCashMovement);
router.post("/cash-sessions/:id/close", auth, permission("finance.update"), closeCashSession);

router.get("/daily-closings/preview", auth, permission("finance.view"), previewCashSession);
router.get("/daily-closings", auth, permission("finance.view"), getDailyClosings);
router.post("/daily-closings", auth, permission("finance.update"), createDailyClosing);

router.get("/bank-transactions", auth, permission("finance.view"), getBankTransactions);

router.get("/journal-entries", auth, permission("finance.view"), getJournalEntries);
router.post("/journal-entries", auth, permission("finance.create"), createJournalEntry);
router.post("/journal-entries/:id/post", auth, permission("finance.update"), postJournalEntry);
router.post("/journal-entries/:id/void", auth, permission("finance.update"), voidJournalEntry);


router.get("/expenses/options", auth, permission("finance.expenses.view"), getExpenseOptions);
router.get("/expenses", auth, permission("finance.expenses.view"), requireExpenseExport, getExpenses);
router.post("/expenses", auth, permission("finance.expenses.create"), createExpense);
router.put("/expenses/:id", auth, permission("finance.expenses.update"), updateExpense);
router.delete("/expenses/:id", auth, permission("finance.expenses.delete"), deleteExpense);

router.get("/income/options", auth, permission("finance.income.view"), getIncomeOptions);
router.get("/income", auth, permission("finance.income.view"), requireIncomeExport, getIncomes);
router.post("/income", auth, permission("finance.income.create"), createIncome);
router.put("/income/:id", auth, permission("finance.income.update"), updateIncome);
router.delete("/income/:id", auth, permission("finance.income.delete"), deleteIncome);

router.get("/bank-accounts", auth, permission("finance.bank.view"), requireBankExport, getBankAccounts);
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

router.get("/money-transfer/options", auth, permission("finance.transfer.view"), getBankChoiceOptions);
router.get("/money-transfer", auth, permission("finance.transfer.view"), requireTransferExport, getMoneyTransfers);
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

router.get("/balance-sheet", auth, permission("finance.balance-sheet.view"), requireBalanceSheetExport, getBalanceSheet);
router.get("/trial-balance", auth, permission("finance.trial-balance.view"), requireTrialBalanceExport, getTrialBalance);
router.get("/cash-flow", auth, permission("finance.cash-flow.view"), requireCashFlowExport, getCashFlow);
router.get("/account-statement", auth, permission("finance.account-statement.view"), requireAccountStatementExport, getAccountStatement);

module.exports = router;
