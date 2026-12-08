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
  getDiscountOptions,
  createDiscount,
  updateDiscount,
  deleteDiscount,
} = require("./promo.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission, anyPermission } = require("../../middleware/permission.middleware");

const { requirePromoTenant } = require("./promo-access");

const router = express.Router();

router.get("/coupons", auth, requirePromoTenant, permission("promo.coupons.view"), getCoupons);
router.post("/coupons", auth, requirePromoTenant, permission("promo.coupons.create"), createCoupon);
router.put("/coupons/:id", auth, requirePromoTenant, permission("promo.coupons.update"), updateCoupon);
router.delete("/coupons/:id", auth, requirePromoTenant, permission("promo.coupons.delete"), deleteCoupon);

router.get("/gift-cards", auth, requirePromoTenant, permission("promo.gift-cards.view"), getGiftCards);
router.post("/gift-cards", auth, requirePromoTenant, permission("promo.gift-cards.create"), createGiftCard);
router.put("/gift-cards/:id", auth, requirePromoTenant, permission("promo.gift-cards.update"), updateGiftCard);
router.delete("/gift-cards/:id", auth, requirePromoTenant, permission("promo.gift-cards.delete"), deleteGiftCard);

router.get("/discounts/options", auth, requirePromoTenant, anyPermission(["promo.discounts.create", "promo.discounts.update"]), getDiscountOptions);
router.get("/discounts", auth, requirePromoTenant, permission("promo.discounts.view"), getDiscounts);
router.post("/discounts", auth, requirePromoTenant, permission("promo.discounts.create"), createDiscount);
router.put("/discounts/:id", auth, requirePromoTenant, permission("promo.discounts.update"), updateDiscount);
router.delete("/discounts/:id", auth, requirePromoTenant, permission("promo.discounts.delete"), deleteDiscount);

module.exports = router;
