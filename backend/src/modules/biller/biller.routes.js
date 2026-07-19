const express = require("express");
const multer = require("multer");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const {
    getBillers,
    getBillerById,
    createBiller,
    updateBiller,
    deleteBiller,
} = require("./biller.controller");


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

router.get("/", auth, permission("billers.view"), getBillers);
router.get("/:id", auth, permission("billers.view"), getBillerById);
router.post("/", auth, permission("billers.create"), peopleImageUpload.single("image"), createBiller);
router.put("/:id", auth, permission("billers.update"), peopleImageUpload.single("image"), updateBiller);
router.delete("/:id", auth, permission("billers.delete"), deleteBiller);

module.exports = router;
