const express = require("express");
const {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
} = require("./category.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("categories.view"), getCategories);
router.get("/:id", auth, permission("categories.view"), getCategoryById);
router.post("/", auth, permission("categories.create"), createCategory);
router.put("/:id", auth, permission("categories.update"), updateCategory);
router.delete("/:id", auth, permission("categories.delete"), deleteCategory);

module.exports = router;