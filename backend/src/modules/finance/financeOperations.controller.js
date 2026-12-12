const operations = require("./financeOperations.service");
const { hasPermission } = require("../../middleware/permission.middleware");

const send = (res, data, message = "Success", status = 200) =>
  res.status(status).json({ success: true, message, data });

const getOperationsOptions = async (req, res, next) => {
  try {
    send(res, await operations.getFinanceOperationsOptions({ companyId: req.user.companyId, can: key => hasPermission(req.user, key) }), "Finance operation options fetched");
  } catch (error) { next(error); }
};

const getCashRegisters = async (req, res, next) => {
  try {
    send(res, await operations.listCashRegisters({ ...req.query, companyId: req.user.companyId }), "Cash registers fetched");
  } catch (error) { next(error); }
};

const createCashRegister = async (req, res, next) => {
  try {
    const cashRegister = await operations.createCashRegister({ companyId: req.user.companyId, userId: req.user.id, payload: req.body });
    send(res, { cashRegister }, "Cash register created", 201);
  } catch (error) { next(error); }
};

const updateCashRegister = async (req, res, next) => {
  try {
    const cashRegister = await operations.updateCashRegister({ companyId: req.user.companyId, id: req.params.id, payload: req.body });
    send(res, { cashRegister }, "Cash register updated");
  } catch (error) { next(error); }
};

const getCashSessions = async (req, res, next) => {
  try {
    send(res, await operations.listCashSessions({ ...req.query, companyId: req.user.companyId }), "Cash sessions fetched");
  } catch (error) { next(error); }
};

const openCashSession = async (req, res, next) => {
  try {
    const result = await operations.openCashSession({ companyId: req.user.companyId, userId: req.user.id, payload: req.body });
    send(res, result, result.duplicate ? "Cash session already opened" : "Cash session opened", result.duplicate ? 200 : 201);
  } catch (error) { next(error); }
};

const addCashMovement = async (req, res, next) => {
  try {
    const result = await operations.addCashMovement({ companyId: req.user.companyId, userId: req.user.id, sessionId: req.params.id, payload: req.body });
    send(res, result, result.duplicate ? "Cash movement already recorded" : "Cash movement recorded", result.duplicate ? 200 : 201);
  } catch (error) { next(error); }
};

const previewCashSession = async (req, res, next) => {
  try {
    send(res, await operations.getSessionPreview({ companyId: req.user.companyId, sessionId: req.query.cashSessionId }), "Daily closing preview fetched");
  } catch (error) { next(error); }
};

const closeCashSession = async (req, res, next) => {
  try {
    const result = await operations.closeCashSession({ companyId: req.user.companyId, userId: req.user.id, sessionId: req.params.id, payload: req.body });
    send(res, result, result.duplicate ? "Daily closing already completed" : "Daily closing completed", result.duplicate ? 200 : 201);
  } catch (error) { next(error); }
};

const getDailyClosings = async (req, res, next) => {
  try {
    send(res, await operations.listDailyClosings({ ...req.query, companyId: req.user.companyId }), "Daily closings fetched");
  } catch (error) { next(error); }
};

const createDailyClosing = async (req, res, next) => {
  try {
    const result = await operations.closeCashSession({ companyId: req.user.companyId, userId: req.user.id, sessionId: req.body.cashSessionId, payload: req.body });
    send(res, result, result.duplicate ? "Daily closing already completed" : "Daily closing completed", result.duplicate ? 200 : 201);
  } catch (error) { next(error); }
};


const getBankTransactions = async (req, res, next) => {
  try {
    send(res, await operations.listBankTransactions({ ...req.query, companyId: req.user.companyId }), "Bank transactions fetched");
  } catch (error) { next(error); }
};

const getJournalEntries = async (req, res, next) => {
  try {
    send(res, await operations.listJournalEntries({ ...req.query, companyId: req.user.companyId }), "Journal entries fetched");
  } catch (error) { next(error); }
};

const createJournalEntry = async (req, res, next) => {
  try {
    const result = await operations.createJournalEntry({ companyId: req.user.companyId, userId: req.user.id, payload: req.body });
    send(res, result, result.duplicate ? "Journal entry already exists" : "Journal entry created", result.duplicate ? 200 : 201);
  } catch (error) { next(error); }
};

const postJournalEntry = async (req, res, next) => {
  try {
    const result = await operations.postJournalEntry({ companyId: req.user.companyId, userId: req.user.id, id: req.params.id });
    send(res, result, result.duplicate ? "Journal entry already posted" : "Journal entry posted");
  } catch (error) { next(error); }
};

const voidJournalEntry = async (req, res, next) => {
  try {
    const result = await operations.voidJournalEntry({ companyId: req.user.companyId, userId: req.user.id, id: req.params.id, payload: req.body });
    send(res, result, result.duplicate ? "Journal entry already voided" : "Journal entry voided");
  } catch (error) { next(error); }
};

module.exports = {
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
};
