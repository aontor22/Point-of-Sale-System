"use strict";

const ExcelJS = require("exceljs");
const service = require("./landedCost.service");

const send = (res, data, message, status = 200) =>
  res.status(status).json({ success: true, message, data });

const getLandedCostOptions = async (req, res, next) => {
  try {
    send(
      res,
      await service.getLandedCostOptions({ companyId: req.user.companyId }),
      "Landed-cost options fetched"
    );
  } catch (error) {
    next(error);
  }
};

const getLandedCosts = async (req, res, next) => {
  try {
    send(
      res,
      await service.listLandedCosts({
        companyId: req.user.companyId,
        query: req.query,
      }),
      "Landed costs fetched"
    );
  } catch (error) {
    next(error);
  }
};

const getLandedCost = async (req, res, next) => {
  try {
    send(
      res,
      await service.getLandedCost({
        companyId: req.user.companyId,
        id: req.params.id,
      }),
      "Landed cost fetched"
    );
  } catch (error) {
    next(error);
  }
};

const createLandedCost = async (req, res, next) => {
  try {
    const result = await service.createLandedCost({
      companyId: req.user.companyId,
      userId: req.user.id,
      payload: {
        ...req.body,
        requestId:
          req.body?.requestId ||
          req.get?.("Idempotency-Key") ||
          req.headers?.["idempotency-key"],
      },
    });
    send(
      res,
      result,
      result.duplicate
        ? "Landed-cost create request already processed"
        : "Landed cost created",
      result.duplicate ? 200 : 201
    );
  } catch (error) {
    next(error);
  }
};

const updateLandedCost = async (req, res, next) => {
  try {
    send(
      res,
      await service.updateLandedCost({
        companyId: req.user.companyId,
        userId: req.user.id,
        id: req.params.id,
        payload: req.body,
      }),
      "Landed cost updated"
    );
  } catch (error) {
    next(error);
  }
};

const postLandedCost = async (req, res, next) => {
  try {
    const result = await service.postLandedCost({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
      payload: {
        ...req.body,
        requestId:
          req.body?.requestId ||
          req.get?.("Idempotency-Key") ||
          req.headers?.["idempotency-key"],
      },
    });
    send(
      res,
      result,
      result.duplicate
        ? "Landed cost is already posted"
        : "Landed cost posted to inventory and accounting"
    );
  } catch (error) {
    next(error);
  }
};

const cancelLandedCost = async (req, res, next) => {
  try {
    const result = await service.cancelLandedCost({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
      payload: req.body,
    });
    send(
      res,
      result,
      result.duplicate ? "Landed cost is already cancelled" : "Landed cost cancelled"
    );
  } catch (error) {
    next(error);
  }
};

const deleteLandedCost = async (req, res, next) => {
  try {
    send(
      res,
      await service.deleteLandedCost({
        companyId: req.user.companyId,
        userId: req.user.id,
        id: req.params.id,
      }),
      "Draft landed cost deleted"
    );
  } catch (error) {
    next(error);
  }
};

const exportLandedCost = async (req, res, next) => {
  try {
    const format = String(req.query.format || "xlsx").trim().toLowerCase();
    if (!["xlsx", "csv"].includes(format)) {
      return res.status(400).json({
        success: false,
        message: "Export format must be xlsx or csv",
      });
    }
    const { landedCost, rows } = await service.getLandedCostExportRows({
      companyId: req.user.companyId,
      id: req.params.id,
    });
    const fileBase = String(landedCost.referenceNo || "landed-cost")
      .replace(/[^A-Za-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Zensoft POS";
    workbook.created = new Date();
    const sheet = workbook.addWorksheet("Landed Cost");
    sheet.columns = [
      { header: "Reference", key: "referenceNo", width: 20 },
      { header: "Status", key: "status", width: 14 },
      { header: "Effective Date", key: "effectiveDate", width: 20 },
      { header: "Purchase", key: "purchaseReference", width: 20 },
      { header: "Supplier", key: "supplier", width: 24 },
      { header: "Charge Type", key: "chargeType", width: 16 },
      { header: "Method", key: "allocationMethod", width: 18 },
      { header: "Product", key: "product", width: 28 },
      { header: "SKU", key: "sku", width: 18 },
      { header: "Batch", key: "batchNo", width: 20 },
      { header: "Basis Qty", key: "basisQuantity", width: 12 },
      { header: "Basis Value", key: "basisValue", width: 15 },
      { header: "Allocated", key: "allocatedAmount", width: 15 },
      { header: "Unit Increment", key: "perUnitIncrement", width: 16 },
      { header: "Old Batch Cost", key: "previousBatchCost", width: 16 },
      { header: "New Batch Cost", key: "newBatchCost", width: 16 },
      { header: "Capitalized", key: "capitalizedAmount", width: 15 },
      { header: "Expense Recognized", key: "expenseRecognized", width: 18 },
      { header: "Rounding", key: "roundingDifference", width: 12 },
    ];
    sheet.addRows(rows);
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    sheet.autoFilter = { from: "A1", to: "S1" };

    if (format === "csv") {
      const csv = await workbook.csv.writeBuffer();
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${fileBase}.csv"`);
      return res.status(200).send(csv);
    }

    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${fileBase}.xlsx"`);
    return res.status(200).send(buffer);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLandedCostOptions,
  getLandedCosts,
  getLandedCost,
  createLandedCost,
  updateLandedCost,
  postLandedCost,
  cancelLandedCost,
  deleteLandedCost,
  exportLandedCost,
};
