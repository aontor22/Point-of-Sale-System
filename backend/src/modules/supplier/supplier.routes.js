const express = require("express");
const multer = require("multer");
const {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} = require("./supplier.controller");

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

router.get("/", auth, permission("suppliers.view"), getSuppliers);
router.get("/:id", auth, permission("suppliers.view"), getSupplierById);
router.post("/", auth, permission("suppliers.create"), peopleImageUpload.single("image"), createSupplier);
router.put("/:id", auth, permission("suppliers.update"), peopleImageUpload.single("image"), updateSupplier);
router.delete("/:id", auth, permission("suppliers.delete"), deleteSupplier);

module.exports = router;
