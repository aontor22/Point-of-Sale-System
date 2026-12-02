import React, { useState } from "react";
import { Gift, TicketPercent } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCurrency } from "@/context/CurrencyContext";

const discountLabel = (item) => {
  const value = Number(item.discountValue || 0);
  const amount = item.discountType === "PERCENTAGE" ? `${value}%` : value;
  const target = item.appliesTo === "CATEGORY"
    ? item.category?.name || "Category"
    : item.appliesTo === "PRODUCT"
      ? item.product?.name || "Product"
      : "All Products";
  return `${item.name} (${amount} · ${target})`;
};

export default function PosPromotionPanel({
  discounts = [],
  cartEmpty = false,
  applying = false,
  appliedPromotion,
  applyPromotions,
  clearPromotions,
}) {
  const { formatMoney } = useCurrency();
  const [couponCode, setCouponCode] = useState("");
  const [discountId, setDiscountId] = useState("none");
  const [giftCardNo, setGiftCardNo] = useState("");
  const [giftCardAmount, setGiftCardAmount] = useState("");

  const markDirty = () => {
    if (appliedPromotion) clearPromotions();
  };

  const handleClear = () => {
    setCouponCode("");
    setDiscountId("none");
    setGiftCardNo("");
    setGiftCardAmount("");
    clearPromotions();
  };

  const handleApply = () => {
    applyPromotions({ couponCode, discountId, giftCardNo, giftCardAmount });
  };

  const pricing = appliedPromotion?.pricing;

  return (
    <div className="mt-4 rounded-md border border-dashed border-orange-300 bg-orange-50/50 p-3 dark:border-orange-900 dark:bg-orange-950/10">
      <div className="mb-3 flex items-center gap-2">
        <TicketPercent className="h-4 w-4 text-orange-600" />
        <p className="text-sm font-bold text-slate-900 dark:text-white">Promotions</p>
      </div>

      <div className="space-y-2">
        <Input
          value={couponCode}
          disabled={cartEmpty || applying}
          onChange={(event) => {
            setCouponCode(event.target.value.toUpperCase());
            if (event.target.value) setDiscountId("none");
            markDirty();
          }}
          placeholder="Coupon code"
          className="h-9 bg-white dark:bg-slate-900"
        />

        <Select
          value={discountId}
          disabled={cartEmpty || applying}
          onValueChange={(value) => {
            setDiscountId(value);
            if (value !== "none") setCouponCode("");
            markDirty();
          }}
        >
          <SelectTrigger className="h-9 bg-white dark:bg-slate-900">
            <SelectValue placeholder="Configured discount" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No configured discount</SelectItem>
            {discounts.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {discountLabel(item)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="grid grid-cols-[1fr_110px] gap-2">
          <div className="relative">
            <Gift className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={giftCardNo}
              disabled={cartEmpty || applying}
              onChange={(event) => {
                setGiftCardNo(event.target.value.toUpperCase());
                markDirty();
              }}
              placeholder="Gift card number"
              className="h-9 bg-white pl-9 dark:bg-slate-900"
            />
          </div>
          <Input
            type="number"
            min="0"
            step="0.01"
            value={giftCardAmount}
            disabled={cartEmpty || applying}
            onChange={(event) => {
              setGiftCardAmount(event.target.value);
              markDirty();
            }}
            placeholder="Auto amount"
            className="h-9 bg-white dark:bg-slate-900"
          />
        </div>
      </div>

      {pricing ? (
        <div className="mt-3 rounded bg-emerald-50 p-2 text-xs text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
          <p className="font-semibold">
            {pricing.promotionLabel ? `Applied: ${pricing.promotionLabel}` : "Gift card validated"}
          </p>
          {Number(pricing.giftCardAmount || 0) > 0 ? (
            <p className="mt-1">Gift card payment: {formatMoney(pricing.giftCardAmount)}</p>
          ) : null}
          <p className="mt-1">Remaining to pay: {formatMoney(pricing.remainingPayable)}</p>
        </div>
      ) : null}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          type="button"
          size="sm"
          className="bg-orange-600 text-white hover:bg-orange-700"
          disabled={cartEmpty || applying}
          onClick={handleApply}
        >
          {applying ? "Checking..." : "Apply"}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={applying} onClick={handleClear}>
          Clear
        </Button>
      </div>
    </div>
  );
}
