const prisma = require("../../config/prisma");
const compliance = require("./compliance.service");
const send = (res, data, message = "Success", status = 200) => res.status(status).json({ success: true, message, data });

const getTaxCodes = async (req, res, next) => { try { send(res, await compliance.listTaxCodes({ companyId: req.user.companyId, active: req.query.active }), "Tax codes fetched"); } catch (e) { next(e); } };
const createTaxCode = async (req, res, next) => { try { send(res, { taxCode: await compliance.createTaxCode({ companyId: req.user.companyId, userId: req.user.id, payload: req.body }) }, "Tax code created", 201); } catch (e) { next(e); } };
const updateTaxCode = async (req, res, next) => { try { send(res, { taxCode: await compliance.updateTaxCode({ companyId: req.user.companyId, id: req.params.id, payload: req.body }) }, "Tax code updated"); } catch (e) { next(e); } };
const getTaxSummary = async (req, res, next) => { try { send(res, await compliance.getTaxSummary({ ...req.query, companyId: req.user.companyId, userId: req.user.id }), "Tax summary fetched"); } catch (e) { next(e); } };
const createTaxAdjustment = async (req, res, next) => { try { send(res, await compliance.createTaxAdjustment({ companyId: req.user.companyId, userId: req.user.id, payload: req.body }), "Tax adjustment posted", 201); } catch (e) { next(e); } };
const syncTaxAccounting = async (req, res, next) => { try { send(res, await compliance.syncTaxAccounting({ companyId: req.user.companyId, userId: req.user.id, fiscalPeriodId: req.body.fiscalPeriodId }), "Tax accounting synchronized"); } catch (e) { next(e); } };

const getBankReconciliations = async (req, res, next) => { try { send(res, await compliance.listBankReconciliations({ ...req.query, companyId: req.user.companyId }), "Bank reconciliations fetched"); } catch (e) { next(e); } };
const createBankReconciliation = async (req, res, next) => { try { send(res, await compliance.createBankReconciliation({ companyId: req.user.companyId, userId: req.user.id, payload: req.body }), "Bank reconciliation created", 201); } catch (e) { next(e); } };
const autoMatchBankReconciliation = async (req, res, next) => { try { send(res, await compliance.autoMatchBankReconciliation({ companyId: req.user.companyId, id: req.params.id }), "Statement lines auto-matched"); } catch (e) { next(e); } };
const matchBankStatementLine = async (req, res, next) => { try { send(res, { line: await compliance.matchBankStatementLine({ companyId: req.user.companyId, reconciliationId: req.params.id, lineId: req.params.lineId, payload: req.body }) }, "Statement line updated"); } catch (e) { next(e); } };
const completeBankReconciliation = async (req, res, next) => { try { send(res, await compliance.completeBankReconciliation({ companyId: req.user.companyId, userId: req.user.id, id: req.params.id }), "Bank reconciliation completed"); } catch (e) { next(e); } };
const getPeriodClosePreview = async (req, res, next) => { try { send(res, await compliance.getPeriodClosePreview({ companyId: req.user.companyId, id: req.params.id }), "Period close preview generated"); } catch (e) { next(e); } };

const getReconciliationMatchOptions = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const line = await prisma.bankStatementLine.findFirst({
      where: { id: req.params.lineId, companyId, bankReconciliationId: req.params.id, bankReconciliation: { is: { companyId, status: "DRAFT" } } },
      select: { amount: true, bankReconciliation: { select: { bankAccountId: true, statementStartDate: true, statementEndDate: true } } },
    });
    if (!line) return res.status(404).json({ success: false, message: "Eligible statement line not found" });
    const reconciliation = line.bankReconciliation;
    const end = new Date(reconciliation.statementEndDate);
    end.setUTCHours(23, 59, 59, 999);
    const transactions = await prisma.bankTransaction.findMany({
      where: { companyId, bankAccountId: reconciliation.bankAccountId, impact: line.amount, transactionAt: { gte: reconciliation.statementStartDate, lte: end }, statementLines: { none: { companyId, id: { not: req.params.lineId }, bankReconciliation: { is: { status: { in: ["DRAFT", "COMPLETED"] } } } } } },
      select: { id: true, transactionAt: true, type: true, impact: true }, orderBy: [{ transactionAt: "desc" }, { id: "asc" }], take: 500,
    });
    return res.json({ success: true, data: { transactions } });
  } catch (error) { next(error); }
};

module.exports = {
  getReconciliationMatchOptions,
  getTaxCodes, createTaxCode, updateTaxCode, getTaxSummary, createTaxAdjustment, syncTaxAccounting,
  getBankReconciliations, createBankReconciliation, autoMatchBankReconciliation, matchBankStatementLine,
  completeBankReconciliation, getPeriodClosePreview,
};
