const express = require("express");

const {
  getPosOptions,
  getPosProducts,
  createPosOrder,
} = require("./pos.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/options", auth, permission("pos.view"), getPosOptions);
router.get("/products", auth, permission("pos.view"), getPosProducts);
router.post("/orders", auth, permission("pos.create"), createPosOrder);

module.exports = router;
