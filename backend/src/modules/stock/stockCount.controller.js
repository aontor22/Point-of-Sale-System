"use strict";

const ExcelJS = require("exceljs");
const service = require("./stockCount.service");

const send = (res, data, message, status = 200) =>
  res.status(status).json({ success: true, message, data });

const getStockCountOptions = async (req, res, next) => {
  try {
    send(
      res,
      await service.getStockCountOptions({ companyId: req.user.companyId }),
      "Physical stock count options fetched"
    );
  } catch (error) {
    next(error);
  }
};

const getStockCounts = async (req, res, next) => {
  try {
    send(
      res,
      await service.listStockCounts({
        companyId: req.user.companyId,
        query: req.query,
      }),
      "Physical stock counts fetched"
    );
  } catch (error) {
    next(error);
  }
};

const getStockCount = async (req, res, next) => {
  try {
    send(
      res,
      await service.getStockCount({
        companyId: req.user.companyId,
        id: req.params.id,
        query: req.query,
      }),
      "Physical stock count fetched"
    );
  } catch (error) {
    next(error);
  }
};

const createStockCount = async (req, res, next) => {
  try {
    const result = await service.createStockCount({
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
        ? "Physical stock count request already processed"
        : "Physical stock count created",
      result.duplicate ? 200 : 201
    );
  } catch (error) {
    next(error);
  }
};

const startStockCount = async (req, res, next) => {
  try {
    const result = await service.startStockCount({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
    });
    send(
      res,
      result,
      result.duplicate ? "Stock count is already in progress" : "Stock count started"
    );
  } catch (error) {
    next(error);
  }
};

const addStockCountItem = async (req, res, next) => {
  try {
    send(
      res,
      {
        item: await service.addStockCountItem({
          companyId: req.user.companyId,
          userId: req.user.id,
          id: req.params.id,
          payload: req.body,
        }),
      },
      "Unexpected stock count item added",
      201
    );
  } catch (error) {
    next(error);
  }
};

const updateStockCountItem = async (req, res, next) => {
  try {
    send(
      res,
      {
        item: await service.updateStockCountItem({
          companyId: req.user.companyId,
          userId: req.user.id,
          id: req.params.id,
          itemId: req.params.itemId,
          payload: req.body,
        }),
      },
      "Stock count item updated"
    );
  } catch (error) {
    next(error);
  }
};

const scanStockCountItem = async (req, res, next) => {
  try {
    const result = await service.scanStockCountItem({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
      payload: req.body,
    });

    if (result.ambiguous) {
      return res.status(409).json({
        success: false,
        message: "The scanned code matches multiple batches. Select the exact batch",
        data: { candidates: result.candidates },
      });
    }
    if (result.notFound) {
      return res.status(404).json({
        success: false,
        message: result.products?.length
          ? "The product was found but is not part of this snapshot. Add it as an unexpected item"
          : "No product or batch matched the scanned code",
        data: { products: result.products || [] },
      });
    }

    return send(res, result, "Scanned item counted");
  } catch (error) {
    next(error);
  }
};

const submitStockCount = async (req, res, next) => {
  try {
    const result = await service.submitStockCount({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
    });
    send(
      res,
      result,
      result.duplicate ? "Stock count is already submitted" : "Stock count submitted"
    );
  } catch (error) {
    next(error);
  }
};

const approveStockCount = async (req, res, next) => {
  try {
    const result = await service.approveStockCount({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
      payload: req.body,
    });
    send(
      res,
      result,
      result.duplicate ? "Stock count is already approved" : "Stock count approved"
    );
  } catch (error) {
    next(error);
  }
};

const reopenStockCount = async (req, res, next) => {
  try {
    send(
      res,
      await service.reopenStockCount({
        companyId: req.user.companyId,
        userId: req.user.id,
        id: req.params.id,
        payload: req.body,
      }),
      "Stock count returned for correction"
    );
  } catch (error) {
    next(error);
  }
};

const cancelStockCount = async (req, res, next) => {
  try {
    const result = await service.cancelStockCount({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
      payload: req.body,
    });
    send(
      res,
      result,
      result.duplicate ? "Stock count is already cancelled" : "Stock count cancelled"
    );
  } catch (error) {
    next(error);
  }
};

const postStockCount = async (req, res, next) => {
  try {
    const result = await service.postStockCount({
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
        ? "Physical stock count was already posted"
        : "Physical stock count posted and inventory reconciled"
    );
  } catch (error) {
    next(error);
  }
};

const escapeCsv = (value) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

const exportStockCount = async (req, res, next) => {
  try {
    const format = String(req.query.format || "xlsx").trim().toLowerCase();
    if (!new Set(["xlsx", "csv"]).has(format)) {
      return res.status(400).json({
        success: false,
        message: "Export format must be xlsx or csv",
      });
    }

    const data = await service.getStockCount({
      companyId: req.user.companyId,
      id: req.params.id,
      query: {},
      allItems: true,
    });
    const { stockCount, items, summary } = data;
    const rows = items.map((item) => ({
      Product: item.product?.name || "",
      SKU: item.product?.sku || "",
      ItemCode: item.product?.itemCode || "",
      BatchNo: item.batchNo,
      SystemQuantity: item.systemQuantity,
      CountedQuantity: item.countedQuantity ?? "",
      VarianceQuantity: item.varianceQuantity,
      UnitCost: item.unitCost,
      VarianceValue: item.varianceValue,
      Reason: item.reason || "",
      Note: item.note || "",
      CountedBy: item.countedBy?.fullName || item.countedBy?.email || "",
      CountedAt: item.countedAt ? new Date(item.countedAt).toISOString() : "",
    }));
    const safeCountNo = String(stockCount.countNo || "stock-count").replace(
      /[^A-Za-z0-9_-]+/g,
      "-"
    );

    if (format === "csv") {
      const headers = Object.keys(rows[0] || {
        Product: "",
        SKU: "",
        BatchNo: "",
        SystemQuantity: "",
        CountedQuantity: "",
        VarianceQuantity: "",
        Reason: "",
      });
      const csv = [
        headers.map(escapeCsv).join(","),
        ...rows.map((row) => headers.map((header) => escapeCsv(row[header])).join(",")),
      ].join("\r\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${safeCountNo}.csv"`
      );
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).send(`\uFEFF${csv}`);
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Zensoft POS";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Count Sheet");
    sheet.columns = [
      { header: "Product", key: "Product", width: 28 },
      { header: "SKU", key: "SKU", width: 18 },
      { header: "Item Code", key: "ItemCode", width: 18 },
      { header: "Batch No", key: "BatchNo", width: 24 },
      { header: "System Qty", key: "SystemQuantity", width: 14 },
      { header: "Counted Qty", key: "CountedQuantity", width: 14 },
      { header: "Variance", key: "VarianceQuantity", width: 12 },
      { header: "Unit Cost", key: "UnitCost", width: 14 },
      { header: "Variance Value", key: "VarianceValue", width: 16 },
      { header: "Reason", key: "Reason", width: 32 },
      { header: "Note", key: "Note", width: 32 },
      { header: "Counted By", key: "CountedBy", width: 22 },
      { header: "Counted At", key: "CountedAt", width: 24 },
    ];
    sheet.addRows(rows);
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    sheet.autoFilter = { from: "A1", to: "M1" };

    const summarySheet = workbook.addWorksheet("Summary");
    summarySheet.columns = [
      { header: "Field", key: "field", width: 28 },
      { header: "Value", key: "value", width: 28 },
    ];
    summarySheet.addRows([
      { field: "Count No", value: stockCount.countNo },
      { field: "Status", value: stockCount.status },
      { field: "Location", value: stockCount.location?.name || "" },
      { field: "Snapshot At", value: new Date(stockCount.snapshotAt).toISOString() },
      { field: "Total Items", value: summary.totalItems },
      { field: "Counted Items", value: summary.countedItems },
      { field: "Uncounted Items", value: summary.uncountedItems },
      { field: "System Quantity", value: summary.systemQuantity },
      { field: "Counted Quantity", value: summary.countedQuantity },
      { field: "Variance Quantity", value: summary.varianceQuantity },
      { field: "Variance Value", value: summary.varianceValue },
    ]);
    summarySheet.getRow(1).font = { bold: true };

    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeCountNo}.xlsx"`
    );
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(Buffer.from(buffer));
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStockCountOptions,
  getStockCounts,
  getStockCount,
  createStockCount,
  startStockCount,
  addStockCountItem,
  updateStockCountItem,
  scanStockCountItem,
  submitStockCount,
  approveStockCount,
  reopenStockCount,
  cancelStockCount,
  postStockCount,
  exportStockCount,
};
