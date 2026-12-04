const express = require("express");
const multer = require("multer");

const subCategoryImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 100, parts: 101, fieldSize: 256 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith("image/")) {
      cb(new Error("Only image files are allowed for sub category image"));
      return;
    }

    cb(null, true);
  },
});
const {
  getSubCategories,
  getSubCategoryOptions,
  getSubCategoryById,
  createSubCategory,
  updateSubCategory,
  deleteSubCategory,
} = require("./subCategory.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("subCategories.view"), getSubCategories);
router.get("/options", auth, permission("subCategories.view"), getSubCategoryOptions);
router.get("/:id", auth, permission("subCategories.view"), getSubCategoryById);
router.post("/", auth, permission("subCategories.create"), subCategoryImageUpload.single("image"), createSubCategory);
router.put("/:id", auth, permission("subCategories.update"), subCategoryImageUpload.single("image"), updateSubCategory);
router.delete("/:id", auth, permission("subCategories.delete"), deleteSubCategory);

module.exports = router;
