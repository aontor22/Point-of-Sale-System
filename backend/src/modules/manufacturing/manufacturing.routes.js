"use strict";

const express = require("express");
const controller = require("./manufacturing.controller");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/options", auth, permission("manufacturing.view"), controller.getManufacturingOptions);

router.get("/boms", auth, permission("manufacturing.view"), controller.getBoms);
router.post("/boms", auth, permission("manufacturing.bom.manage"), controller.createBom);
router.post("/boms/:id/activate", auth, permission("manufacturing.bom.manage"), controller.activateBom);
router.post("/boms/:id/archive", auth, permission("manufacturing.bom.manage"), controller.archiveBom);
router.get("/boms/:id", auth, permission("manufacturing.view"), controller.getBom);
router.put("/boms/:id", auth, permission("manufacturing.bom.manage"), controller.updateBom);
router.delete("/boms/:id", auth, permission("manufacturing.bom.manage"), controller.deleteBom);

router.get("/orders", auth, permission("manufacturing.view"), controller.getManufacturingOrders);
router.post("/orders", auth, permission("manufacturing.order.manage"), controller.createManufacturingOrder);
router.get("/orders/:id/export", auth, permission("manufacturing.view"), controller.exportManufacturingOrder);
router.post("/orders/:id/release", auth, permission("manufacturing.order.manage"), controller.releaseManufacturingOrder);
router.post("/orders/:id/replan-materials", auth, permission("manufacturing.order.manage"), controller.replanManufacturingMaterials);
router.post("/orders/:id/complete", auth, permission("manufacturing.complete"), controller.completeManufacturingOrder);
router.post("/orders/:id/completions/:completionId/reverse", auth, permission("manufacturing.reverse"), controller.reverseManufacturingCompletion);
router.post("/orders/:id/cancel", auth, permission("manufacturing.order.manage"), controller.cancelManufacturingOrder);
router.get("/orders/:id", auth, permission("manufacturing.view"), controller.getManufacturingOrder);
router.delete("/orders/:id", auth, permission("manufacturing.order.manage"), controller.deleteManufacturingOrder);

module.exports = router;
