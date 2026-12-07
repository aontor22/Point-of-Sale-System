const { hasPermission } = require("../../middleware/permission.middleware");
const {
  getLedgerOptionsData,
  getPartiesData,
  getStatementData,
  createSettlement,
} = require("./ledger.service");

const getLedgerOptions = async (req, res, next) => {
  try {
    const data = await getLedgerOptionsData(req.user.companyId, {
      customers: hasPermission(req.user, "ledgers.customer.view"),
      suppliers: hasPermission(req.user, "ledgers.supplier.view"),
    });
    return res.status(200).json({ success: true, message: "Ledger options fetched successfully", data });
  } catch (error) {
    next(error);
  }
};

const getLedgerParties = async (req, res, next) => {
  try {
    const data = await getPartiesData({ ...req.query, companyId: req.user.companyId });
    return res.status(200).json({ success: true, message: "Party ledger balances fetched successfully", data });
  } catch (error) {
    next(error);
  }
};

const getPartyStatement = async (req, res, next) => {
  try {
    const data = await getStatementData({ ...req.query, companyId: req.user.companyId });
    return res.status(200).json({ success: true, message: "Party statement fetched successfully", data });
  } catch (error) {
    next(error);
  }
};

const postPartySettlement = async (req, res, next) => {
  try {
    const result = await createSettlement({
      companyId: req.user.companyId,
      userId: req.user.id,
      payload: req.body || {},
    });
    return res.status(result.duplicate ? 200 : 201).json({
      success: true,
      message: result.duplicate ? "Settlement already processed" : "Settlement processed successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLedgerOptions,
  getLedgerParties,
  getPartyStatement,
  postPartySettlement,
};
