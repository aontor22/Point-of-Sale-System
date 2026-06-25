const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const {
  getFinanceOptions,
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

const router = express.Router();

router.get("/options", auth, permission("finance.view"), getFinanceOptions);

router.get("/expenses", auth, permission("finance.view"), getExpenses);
router.post("/expenses", auth, permission("finance.create"), createExpense);
router.put("/expenses/:id", auth, permission("finance.update"), updateExpense);
router.delete("/expenses/:id", auth, permission("finance.delete"), deleteExpense);

router.get("/income", auth, permission("finance.view"), getIncomes);
router.post("/income", auth, permission("finance.create"), createIncome);
router.put("/income/:id", auth, permission("finance.update"), updateIncome);
router.delete("/income/:id", auth, permission("finance.delete"), deleteIncome);

router.get("/bank-accounts", auth, permission("finance.view"), getBankAccounts);
router.post(
  "/bank-accounts",
  auth,
  permission("finance.bank.manage"),
  createBankAccount
);
router.put(
  "/bank-accounts/:id",
  auth,
  permission("finance.bank.manage"),
  updateBankAccount
);
router.delete(
  "/bank-accounts/:id",
  auth,
  permission("finance.bank.manage"),
  deleteBankAccount
);

router.get("/money-transfer", auth, permission("finance.view"), getMoneyTransfers);
router.post(
  "/money-transfer",
  auth,
  permission("finance.transfer.manage"),
  createMoneyTransfer
);
router.put(
  "/money-transfer/:id",
  auth,
  permission("finance.transfer.manage"),
  updateMoneyTransfer
);
router.delete(
  "/money-transfer/:id",
  auth,
  permission("finance.transfer.manage"),
  deleteMoneyTransfer
);

router.get("/balance-sheet", auth, permission("finance.view"), getBalanceSheet);
router.get("/trial-balance", auth, permission("finance.view"), getTrialBalance);
router.get("/cash-flow", auth, permission("finance.view"), getCashFlow);
router.get("/account-statement", auth, permission("finance.view"), getAccountStatement);

module.exports = router;
