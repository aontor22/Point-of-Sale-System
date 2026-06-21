const express = require("express");

const {
  getCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  getGiftCards,
  createGiftCard,
  updateGiftCard,
  deleteGiftCard,
  getDiscounts,
  createDiscount,
  updateDiscount,
  deleteDiscount,
} = require("./promo.controller");

const { auth } = require("../../middleware/auth.middleware");

const router = express.Router();

router.get("/coupons", auth, getCoupons);
router.post("/coupons", auth, createCoupon);
router.put("/coupons/:id", auth, updateCoupon);
router.delete("/coupons/:id", auth, deleteCoupon);

router.get("/gift-cards", auth, getGiftCards);
router.post("/gift-cards", auth, createGiftCard);
router.put("/gift-cards/:id", auth, updateGiftCard);
router.delete("/gift-cards/:id", auth, deleteGiftCard);

router.get("/discounts", auth, getDiscounts);
router.post("/discounts", auth, createDiscount);
router.put("/discounts/:id", auth, updateDiscount);
router.delete("/discounts/:id", auth, deleteDiscount);

module.exports = router;
