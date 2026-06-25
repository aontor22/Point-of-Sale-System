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
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/coupons", auth, permission("promo.view"), getCoupons);
router.post("/coupons", auth, permission("promo.create"), createCoupon);
router.put("/coupons/:id", auth, permission("promo.update"), updateCoupon);
router.delete("/coupons/:id", auth, permission("promo.delete"), deleteCoupon);

router.get("/gift-cards", auth, permission("promo.view"), getGiftCards);
router.post("/gift-cards", auth, permission("promo.create"), createGiftCard);
router.put("/gift-cards/:id", auth, permission("promo.update"), updateGiftCard);
router.delete("/gift-cards/:id", auth, permission("promo.delete"), deleteGiftCard);

router.get("/discounts", auth, permission("promo.view"), getDiscounts);
router.post("/discounts", auth, permission("promo.create"), createDiscount);
router.put("/discounts/:id", auth, permission("promo.update"), updateDiscount);
router.delete("/discounts/:id", auth, permission("promo.delete"), deleteDiscount);

module.exports = router;
