"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  calculateDiscountAmount,
  loadAuthoritativeSaleItems,
  resolvePromotionPricing,
} = require("../../src/modules/pos/pos.promotions");

const backendRoot = path.resolve(__dirname, "../..");
const projectRoot = path.resolve(backendRoot, "..");
const readBackend = (relativePath) => fs.readFileSync(path.join(backendRoot, relativePath), "utf8");
const readProject = (relativePath) => fs.readFileSync(path.join(projectRoot, relativePath), "utf8");

test("POS percentage and fixed promotions are capped to eligible totals", () => {
  assert.equal(calculateDiscountAmount({
    discountType: "PERCENTAGE",
    discountValue: 25,
    eligibleSubtotal: 200,
  }), 50);
  assert.equal(calculateDiscountAmount({
    discountType: "PERCENTAGE",
    discountValue: 50,
    eligibleSubtotal: 200,
    maxDiscount: 40,
  }), 40);
  assert.equal(calculateDiscountAmount({
    discountType: "FIXED",
    discountValue: 500,
    eligibleSubtotal: 200,
  }), 200);
});

test("POS checkout ignores client prices and aggregates duplicate stock requests", async () => {
  const db = {
    product: {
      findMany: async () => [{
        id: "product-1",
        name: "Server Product",
        companyId: "company-1",
        price: 125,
        quantity: 3,
        status: true,
      }],
    },
  };

  const result = await loadAuthoritativeSaleItems(db, {
    companyId: "company-1",
    items: [
      { productId: "product-1", quantity: 1, price: 1 },
      { productId: "product-1", quantity: 2, price: 0 },
    ],
  });

  assert.equal(result.subtotal, 375);
  assert.deepEqual(result.saleItems.map((item) => item.price), [125, 125]);

  await assert.rejects(
    loadAuthoritativeSaleItems(db, {
      companyId: "company-1",
      items: [
        { productId: "product-1", quantity: 2 },
        { productId: "product-1", quantity: 2 },
      ],
    }),
    /only 3 stock available/
  );
});

test("coupon and gift-card preview uses company-scoped records and server totals", async () => {
  const now = new Date("2026-07-21T12:00:00.000Z");
  const db = {
    coupon: {
      findFirst: async ({ where }) => {
        assert.equal(where.companyId, "company-1");
        assert.equal(where.code, "SAVE10");
        return {
          id: "coupon-1",
          code: "SAVE10",
          name: "Save Ten",
          status: true,
          discountType: "PERCENTAGE",
          discountValue: 10,
          minimumPurchase: 500,
          maxDiscount: 0,
          usageLimit: 100,
          usedCount: 1,
          startDate: new Date("2026-01-01T00:00:00.000Z"),
          expiryDate: new Date("2026-12-31T00:00:00.000Z"),
        };
      },
    },
    discount: { findFirst: async () => null },
    giftCard: {
      findFirst: async ({ where }) => {
        assert.equal(where.companyId, "company-1");
        assert.equal(where.cardNo, "GC-1");
        return {
          id: "gift-1",
          cardNo: "GC-1",
          holderName: "Test Holder",
          balance: 500,
          status: true,
          expiryDate: new Date("2026-12-31T00:00:00.000Z"),
        };
      },
    },
  };

  const result = await resolvePromotionPricing(db, {
    companyId: "company-1",
    saleItems: [{ productId: "product-1", quantity: 1, price: 1000, subtotal: 1000 }],
    productMap: new Map([["product-1", { id: "product-1", categoryId: "category-1" }]]),
    couponCode: "save10",
    giftCardNo: "gc-1",
    taxSettings: {
      enableTax: true,
      defaultTaxRate: 5,
      taxInclusive: false,
      taxName: "VAT",
    },
    now,
  });

  assert.equal(result.subtotal, 1000);
  assert.equal(result.discount, 100);
  assert.equal(result.tax, 50);
  assert.equal(result.grandTotal, 950);
  assert.equal(result.giftCardAmount, 500);
  assert.equal(result.remainingPayable, 450);
});

test("POS promotion checkout is connected in the backend and updated atomically", () => {
  const schema = readBackend("prisma/schema.prisma");
  const migration = readBackend(
    "prisma/migrations/20260721120000_connect_operational_relations_and_pos_promotions/migration.sql"
  );
  const controller = readBackend("src/modules/pos/pos.controller.js");

  assert.match(schema, /coupon\s+Coupon\?\s+@relation\(fields: \[couponId\]/);
  assert.match(schema, /giftCard\s+GiftCard\?\s+@relation\(fields: \[giftCardId\]/);
  assert.match(migration, /Coupon_companyId_fkey/);
  assert.match(migration, /GiftCard_companyId_fkey/);
  assert.match(migration, /Discount_companyId_fkey/);
  assert.match(controller, /tx\.coupon\.updateMany\(/);
  assert.match(controller, /tx\.giftCard\.updateMany\(/);
  assert.doesNotMatch(controller, /item\.price\s*\?\?/);
});

const frontendPromotionFilesExist = [
  "frontend/src/pages/sales/logic/usePosRegister.js",
  "frontend/src/components/ui/pos/PosPromotionPanel.jsx",
].every((relativePath) => fs.existsSync(path.join(projectRoot, relativePath)));

test(
  "POS promotion frontend is connected when frontend files are present",
  { skip: !frontendPromotionFilesExist },
  () => {
    const register = readProject("frontend/src/pages/sales/logic/usePosRegister.js");
    const panel = readProject("frontend/src/components/ui/pos/PosPromotionPanel.jsx");

    assert.doesNotMatch(register, /cartArray\.length\s*>=\s*3\s*\?\s*500/);
    assert.match(register, /previewPosPromotions\(request\)/);
    assert.match(panel, /Coupon code/);
    assert.match(panel, /Gift card number/);
  }
);
