const express = require("express");
const multer = require("multer");
const {
  getBrands,
  getBrandById,
  createBrand,
  updateBrand,
  deleteBrand,
} = require("./brand.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const brandLogoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 100,
    parts: 101,
    fieldSize: 256 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith("image/")) {
      cb(new Error("Only image files are allowed for brand logo"));
      return;
    }

    cb(null, true);
  },
});

const brandLogoFields = brandLogoUpload.fields([
  { name: "logoFile", maxCount: 1 },
  { name: "brandLogo", maxCount: 1 },
  { name: "imageUpload", maxCount: 1 },
  { name: "imageFile", maxCount: 1 },
  { name: "image", maxCount: 1 },
]);

const router = express.Router();

router.get("/", auth, permission("brands.view"), getBrands);
router.get("/:id", auth, permission("brands.view"), getBrandById);
router.post("/", auth, permission("brands.create"), brandLogoFields, createBrand);
router.put("/:id", auth, permission("brands.update"), brandLogoFields, updateBrand);
router.delete("/:id", auth, permission("brands.delete"), deleteBrand);

module.exports = router;
