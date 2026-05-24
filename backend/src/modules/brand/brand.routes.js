const express = require("express");
const {
  getBrands,
  getBrandById,
  createBrand,
  updateBrand,
  deleteBrand,
} = require("./brand.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("brands.view"), getBrands);
router.get("/:id", auth, permission("brands.view"), getBrandById);
router.post("/", auth, permission("brands.create"), createBrand);
router.put("/:id", auth, permission("brands.update"), updateBrand);
router.delete("/:id", auth, permission("brands.delete"), deleteBrand);

module.exports = router;