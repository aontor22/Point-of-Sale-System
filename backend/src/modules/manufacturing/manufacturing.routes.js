"use strict";

const express = require("express");
const controller = require("./manufacturing.controller");
const { auth } = require("../../middleware/auth.middleware");
const { permission, anyPermission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/options", auth, anyPermission(["manufacturing.bom.view", "manufacturing.order.view"]), controller.getManufacturingOptions);

router.get("/boms", auth, permission("manufacturing.bom.view"), controller.getBoms);
router.post("/boms", auth, permission("manufacturing.bom.create"), controller.createBom);
router.post("/boms/:id/activate", auth, permission("manufacturing.bom.activate"), controller.activateBom);
router.post("/boms/:id/archive", auth, permission("manufacturing.bom.archive"), controller.archiveBom);
router.get("/boms/:id", auth, permission("manufacturing.bom.view"), controller.getBom);
router.put("/boms/:id", auth, permission("manufacturing.bom.update"), controller.updateBom);
router.delete("/boms/:id", auth, permission("manufacturing.bom.delete"), controller.deleteBom);

router.get("/orders", auth, permission("manufacturing.order.view"), controller.getManufacturingOrders);
router.post("/orders", auth, permission("manufacturing.order.create"), controller.createManufacturingOrder);
router.get("/orders/:id/export", auth, permission("manufacturing.order.view"), permission("manufacturing.order.export"), controller.exportManufacturingOrder);
router.post("/orders/:id/release", auth, permission("manufacturing.order.release"), controller.releaseManufacturingOrder);
router.post("/orders/:id/replan-materials", auth, permission("manufacturing.order.replan"), controller.replanManufacturingMaterials);
router.post("/orders/:id/complete", auth, permission("manufacturing.complete"), controller.completeManufacturingOrder);
router.post("/orders/:id/completions/:completionId/reverse", auth, permission("manufacturing.reverse"), controller.reverseManufacturingCompletion);
router.post("/orders/:id/cancel", auth, permission("manufacturing.order.cancel"), controller.cancelManufacturingOrder);
router.get("/orders/:id", auth, permission("manufacturing.order.view"), controller.getManufacturingOrder);
router.delete("/orders/:id", auth, permission("manufacturing.order.delete"), controller.deleteManufacturingOrder);

module.exports = router;
