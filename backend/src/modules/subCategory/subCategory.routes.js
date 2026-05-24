const express = require("express");
const {
  getSubCategories,
  getSubCategoryById,
  createSubCategory,
  updateSubCategory,
  deleteSubCategory,
} = require("./subCategory.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("subCategories.view"), getSubCategories);
router.get("/:id", auth, permission("subCategories.view"), getSubCategoryById);
router.post("/", auth, permission("subCategories.create"), createSubCategory);
router.put("/:id", auth, permission("subCategories.update"), updateSubCategory);
router.delete("/:id", auth, permission("subCategories.delete"), deleteSubCategory);

module.exports = router;