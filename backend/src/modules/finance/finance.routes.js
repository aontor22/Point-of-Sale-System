const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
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

router.get("/options", auth, getFinanceOptions);

router.get("/expenses", auth, getExpenses);
router.post("/expenses", auth, createExpense);
router.put("/expenses/:id", auth, updateExpense);
router.delete("/expenses/:id", auth, deleteExpense);

router.get("/income", auth, getIncomes);
router.post("/income", auth, createIncome);
router.put("/income/:id", auth, updateIncome);
router.delete("/income/:id", auth, deleteIncome);

router.get("/bank-accounts", auth, getBankAccounts);
router.post("/bank-accounts", auth, createBankAccount);
router.put("/bank-accounts/:id", auth, updateBankAccount);
router.delete("/bank-accounts/:id", auth, deleteBankAccount);

router.get("/money-transfer", auth, getMoneyTransfers);
router.post("/money-transfer", auth, createMoneyTransfer);
router.put("/money-transfer/:id", auth, updateMoneyTransfer);
router.delete("/money-transfer/:id", auth, deleteMoneyTransfer);

router.get("/balance-sheet", auth, getBalanceSheet);
router.get("/trial-balance", auth, getTrialBalance);
router.get("/cash-flow", auth, getCashFlow);
router.get("/account-statement", auth, getAccountStatement);

module.exports = router;
