const {
  executeReturnExchange,
  getReturnContext,
} = require("./returnExchange.service");

const getSaleReturnContext = async (req, res, next) => {
  try {
    const data = await getReturnContext({
      companyId: req.user.companyId,
      saleId: req.params.id,
    });

    return res.status(200).json({
      success: true,
      message: "Sale return and exchange context fetched successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const processSaleReturnExchange = async (req, res, next) => {
  try {
    const result = await executeReturnExchange({
      companyId: req.user.companyId,
      userId: req.user.id,
      saleId: req.params.id,
      requestId: req.body?.requestId || req.get("Idempotency-Key"),
      reason: req.body?.reason,
      returnItems: req.body?.returnItems,
      exchangeItems: req.body?.exchangeItems,
      refundMethod: req.body?.refundMethod,
      additionalPaymentMethod: req.body?.additionalPaymentMethod,
      additionalPaymentAmount: req.body?.additionalPaymentAmount,
    });

    return res.status(result.duplicate ? 200 : 201).json({
      success: true,
      message: result.duplicate
        ? "Duplicate request safely returned the original result"
        : "Partial return and exchange completed successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSaleReturnContext,
  processSaleReturnExchange,
};
