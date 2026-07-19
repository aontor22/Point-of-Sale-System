const express = require("express");
const multer = require("multer");
const {
  getWarehouses,
  getWarehouseById,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse,
} = require("./warehouse.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");


const peopleImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 100, parts: 101, fieldSize: 256 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith("image/")) {
      cb(new Error("Only image files are allowed"));
      return;
    }

    cb(null, true);
  },
});

const router = express.Router();

router.get("/", auth, permission("warehouses.view"), getWarehouses);
router.get("/:id", auth, permission("warehouses.view"), getWarehouseById);
router.post("/", auth, permission("warehouses.create"), peopleImageUpload.single("image"), createWarehouse);
router.put("/:id", auth, permission("warehouses.update"), peopleImageUpload.single("image"), updateWarehouse);
router.delete("/:id", auth, permission("warehouses.delete"), deleteWarehouse);

module.exports = router;
