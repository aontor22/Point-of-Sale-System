"use strict";

const ExcelJS = require("exceljs");
const service = require("./manufacturing.service");
const { hasPermission } = require("../../middleware/permission.middleware");

const send = (res, data, message, status = 200) =>
  res.status(status).json({ success: true, message, data });

const getManufacturingOptions = async (req, res, next) => {
  try {
    const canViewBom = hasPermission(req.user, "manufacturing.bom.view");
    const canEditBom = canViewBom && (hasPermission(req.user, "manufacturing.bom.create") || hasPermission(req.user, "manufacturing.bom.update"));
    const canCreateOrder = hasPermission(req.user, "manufacturing.order.view") && hasPermission(req.user, "manufacturing.order.create");
    if (!canEditBom && !canCreateOrder) {
      return send(res, { products: [], boms: [], warehouses: [], stores: [] }, "Manufacturing options fetched");
    }
    const options = await service.getManufacturingOptions({ companyId: req.user.companyId });
    const boms = canCreateOrder ? options.boms.map(bom => canViewBom ? bom : ({
      id: bom.id, code: bom.code, version: bom.version, yieldQuantity: bom.yieldQuantity,
      finishedProduct: { name: bom.finishedProduct?.name }, componentCount: bom.items.length,
    })) : [];
    send(res, {
      products: canEditBom ? options.products : [],
      boms,
      warehouses: canCreateOrder ? options.warehouses : [],
      stores: canCreateOrder ? options.stores : [],
    }, "Manufacturing options fetched");
  } catch (error) {
    next(error);
  }
};

const getBoms = async (req, res, next) => {
  try {
    send(
      res,
      await service.listBoms({ companyId: req.user.companyId, query: req.query }),
      "Bills of material fetched"
    );
  } catch (error) {
    next(error);
  }
};

const getBom = async (req, res, next) => {
  try {
    send(
      res,
      await service.getBom({ companyId: req.user.companyId, id: req.params.id }),
      "Bill of material fetched"
    );
  } catch (error) {
    next(error);
  }
};

const createBom = async (req, res, next) => {
  try {
    send(
      res,
      await service.createBom({
        companyId: req.user.companyId,
        userId: req.user.id,
        payload: req.body,
      }),
      "Bill of material created",
      201
    );
  } catch (error) {
    next(error);
  }
};

const updateBom = async (req, res, next) => {
  try {
    send(
      res,
      await service.updateBom({
        companyId: req.user.companyId,
        userId: req.user.id,
        id: req.params.id,
        payload: req.body,
      }),
      "Bill of material updated"
    );
  } catch (error) {
    next(error);
  }
};

const activateBom = async (req, res, next) => {
  try {
    const result = await service.activateBom({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
    });
    send(
      res,
      result,
      result.duplicate ? "Bill of material is already active" : "Bill of material activated"
    );
  } catch (error) {
    next(error);
  }
};

const archiveBom = async (req, res, next) => {
  try {
    const result = await service.archiveBom({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
    });
    send(
      res,
      result,
      result.duplicate ? "Bill of material is already archived" : "Bill of material archived"
    );
  } catch (error) {
    next(error);
  }
};

const deleteBom = async (req, res, next) => {
  try {
    send(
      res,
      await service.deleteBom({
        companyId: req.user.companyId,
        userId: req.user.id,
        id: req.params.id,
      }),
      "Bill of material deleted"
    );
  } catch (error) {
    next(error);
  }
};

const getManufacturingOrders = async (req, res, next) => {
  try {
    send(
      res,
      await service.listOrders({ companyId: req.user.companyId, query: req.query }),
      "Manufacturing orders fetched"
    );
  } catch (error) {
    next(error);
  }
};

const getManufacturingOrder = async (req, res, next) => {
  try {
    send(
      res,
      await service.getOrder({ companyId: req.user.companyId, id: req.params.id }),
      "Manufacturing order fetched"
    );
  } catch (error) {
    next(error);
  }
};

const createManufacturingOrder = async (req, res, next) => {
  try {
    const result = await service.createOrder({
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
        ? "Manufacturing order request already processed"
        : "Manufacturing order created",
      result.duplicate ? 200 : 201
    );
  } catch (error) {
    next(error);
  }
};

const releaseManufacturingOrder = async (req, res, next) => {
  try {
    const result = await service.releaseOrder({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
    });
    send(
      res,
      result,
      result.duplicate ? "Manufacturing order is already released" : "Manufacturing order released"
    );
  } catch (error) {
    next(error);
  }
};

const replanManufacturingMaterials = async (req, res, next) => {
  try {
    const result = await service.replanMaterials({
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
        ? "Manufacturing material replan request was already processed"
        : "Remaining manufacturing materials replanned"
    );
  } catch (error) {
    next(error);
  }
};

const completeManufacturingOrder = async (req, res, next) => {
  try {
    const result = await service.completeOrder({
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
        ? "Manufacturing completion request was already processed"
        : result.order?.status === "COMPLETED"
          ? "Manufacturing order completed and inventory posted"
          : "Partial manufacturing output and inventory posted"
    );
  } catch (error) {
    next(error);
  }
};

const reverseManufacturingCompletion = async (req, res, next) => {
  try {
    const result = await service.reverseCompletion({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
      completionId: req.params.completionId,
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
        ? "Manufacturing reversal request was already processed"
        : "Manufacturing production run reversed"
    );
  } catch (error) {
    next(error);
  }
};

const cancelManufacturingOrder = async (req, res, next) => {
  try {
    const result = await service.cancelOrder({
      companyId: req.user.companyId,
      userId: req.user.id,
      id: req.params.id,
      payload: req.body,
    });
    send(
      res,
      result,
      result.duplicate ? "Manufacturing order is already cancelled" : "Manufacturing order cancelled"
    );
  } catch (error) {
    next(error);
  }
};

const deleteManufacturingOrder = async (req, res, next) => {
  try {
    send(
      res,
      await service.deleteOrder({
        companyId: req.user.companyId,
        userId: req.user.id,
        id: req.params.id,
      }),
      "Manufacturing order deleted"
    );
  } catch (error) {
    next(error);
  }
};

const csvCell = (value) => {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

const exportManufacturingOrder = async (req, res, next) => {
  try {
    const format = String(req.query.format || "xlsx").toLowerCase();
    if (!["xlsx", "csv"].includes(format)) {
      const error = new Error("Export format must be xlsx or csv");
      error.statusCode = 400;
      throw error;
    }
    const { order, rows } = await service.getManufacturingExportRows({
      companyId: req.user.companyId,
      id: req.params.id,
    });
    const safeName = String(order.orderNo || "manufacturing-order").replace(/[^A-Za-z0-9_-]/g, "-");
    const columns = rows.length ? Object.keys(rows[0]) : ["orderNo", "status"];
    if (format === "csv") {
      const csv = [
        columns.map(csvCell).join(","),
        ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(",")),
      ].join("\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${safeName}.csv"`);
      return res.status(200).send(csv);
    }
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Manufacturing Materials");
    sheet.columns = columns.map((column) => ({
      header: column,
      key: column,
      width: Math.min(32, Math.max(14, column.length + 4)),
    }));
    rows.forEach((row) => sheet.addRow(row));
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}.xlsx"`);
    await workbook.xlsx.write(res);
    return res.end();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getManufacturingOptions,
  getBoms,
  getBom,
  createBom,
  updateBom,
  activateBom,
  archiveBom,
  deleteBom,
  getManufacturingOrders,
  getManufacturingOrder,
  createManufacturingOrder,
  releaseManufacturingOrder,
  replanManufacturingMaterials,
  completeManufacturingOrder,
  reverseManufacturingCompletion,
  cancelManufacturingOrder,
  deleteManufacturingOrder,
  exportManufacturingOrder,
};
