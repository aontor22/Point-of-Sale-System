import React, { useEffect, useMemo, useState } from "react";
import {
  CreditCard,
  Minus,
  MoreVertical,
  Pause,
  Plus,
  Printer,
  Scissors,
  Trash2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCurrency } from "@/context/CurrencyContext";
import PosPromotionPanel from "@/components/ui/pos/PosPromotionPanel";

const makeSplitRow = (method = "CASH", amount = "") => ({
  id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  method,
  amount,
  referenceNo: "",
});

export default function Pos2CheckoutPanel({
  cartArray = [],
  productCount = 0,
  subTotal = 0,
  tax = 0,
  discount = 0,
  grandTotal = 0,
  giftCardApplied = 0,
  remainingPayable = 0,
  availableDiscounts = [],
  appliedPromotion,
  applyingPromotion = false,
  applyPromotions,
  clearPromotions,
  paymentMethod,
  setPaymentMethod,
  paymentMethods = [{ value: "CASH", label: "Cash" }],
  posSettings = {
    allowHoldBill: true,
    allowDiscountAtPos: true,
  },
  taxSettings = {
    enableTax: true,
    defaultTaxRate: 5,
    taxName: "VAT",
    taxInclusive: false,
  },
  mobileSettings = { mobileReceipt: true },
  customFieldSettings = {
    enableCustomFields: false,
    invoiceCustomField: "",
  },
  invoiceCustomFieldValue = "",
  setInvoiceCustomFieldValue,
  saving = false,
  canCreateOrders = false,
  incrementQty,
  decrementQty,
  removeItem,
  clearCart,
  submitOrder,
}) {
  const { formatMoney } = useCurrency();
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitRows, setSplitRows] = useState([makeSplitRow("CASH", "")]);
  const splitPaymentMethods = useMemo(
    () => paymentMethods.filter((item) => item.value !== "MULTIPLE"),
    [paymentMethods]
  );

  const splitPaidTotal = useMemo(
    () => splitRows.reduce((sum, row) => sum + Number(row.amount || 0), 0),
    [splitRows]
  );
  const splitRemaining = Number((Number(remainingPayable || 0) - splitPaidTotal).toFixed(2));
  const canSubmitSplit =
    cartArray.length > 0 &&
    Number(remainingPayable || 0) > 0 &&
    Math.abs(splitRemaining) < 0.01 &&
    splitRows.every((row) => row.method && Number(row.amount || 0) > 0);

  useEffect(() => {
    if (!splitOpen) return;

    const total = Number(remainingPayable || 0).toFixed(2);
    setSplitRows([
      makeSplitRow(
        paymentMethod && paymentMethod !== "MULTIPLE"
          ? paymentMethod
          : splitPaymentMethods[0]?.value || "CASH",
        total
      ),
    ]);
  }, [remainingPayable, paymentMethod, splitOpen, splitPaymentMethods]);

  const updateSplitRow = (id, key, value) => {
    setSplitRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [key]: value } : row))
    );
  };

  const addSplitRow = () => {
    setSplitRows((prev) => [
      ...prev,
      makeSplitRow(splitPaymentMethods[0]?.value || "CASH", ""),
    ]);
  };

  const removeSplitRow = (id) => {
    setSplitRows((prev) => (prev.length > 1 ? prev.filter((row) => row.id !== id) : prev));
  };

  const submitSplitBill = () => {
    if (!canCreateOrders || !canSubmitSplit) return;

    submitOrder("COMPLETED", {
      paymentMethod: "MULTIPLE",
      paidAmount: splitPaidTotal,
      splitPayments: splitRows.map((row) => ({
        paymentMethod: row.method,
        amount: Number(row.amount || 0),
        referenceNo: row.referenceNo?.trim() || undefined,
      })),
    });
    setSplitOpen(false);
  };

  return (
    <aside className="sticky top-0 w-full min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center justify-between border-b pb-3 dark:border-slate-700">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Current Cart
          </h3>
          <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">
            {productCount} Items
          </Badge>
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={clearCart}
            disabled={cartArray.length === 0 || saving}
          >
            <Trash2 className="h-4 w-4 text-red-500" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="mt-4 max-h-[390px] space-y-3 overflow-y-auto pr-1">
        {cartArray.length === 0 ? (
          <div className="flex h-[260px] flex-col items-center justify-center rounded-xl border border-dashed bg-slate-50 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/40">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <CreditCard className="h-6 w-6" />
            </div>
            No product selected yet
            <span className="mt-1 text-xs">Click product card to add item</span>
          </div>
        ) : (
          cartArray.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex gap-3">
                <img
                  src={item.imageSrc}
                  alt={item.name}
                  className="h-14 w-14 rounded-lg border object-cover"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500">{formatMoney(item.price)}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-red-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 rounded-lg border bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => decrementQty(item.id)}
                        className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-white dark:hover:bg-slate-700"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-7 text-center text-sm font-semibold">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => incrementQty(item.id)}
                        className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-white dark:hover:bg-slate-700"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {formatMoney(Number(item.price || 0) * Number(item.qty || 0))}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {customFieldSettings.enableCustomFields &&
      customFieldSettings.invoiceCustomField ? (
        <div className="mt-4 rounded-xl border p-3 dark:border-slate-700">
          <label className="mb-1.5 block text-xs font-semibold text-slate-500">
            {customFieldSettings.invoiceCustomField}
          </label>
          <Input
            value={invoiceCustomFieldValue}
            maxLength={1000}
            onChange={(event) =>
              setInvoiceCustomFieldValue?.(event.target.value)
            }
            placeholder={`Enter ${customFieldSettings.invoiceCustomField}`}
          />
        </div>
      ) : null}

      {posSettings.allowDiscountAtPos ? (
        <PosPromotionPanel
          discounts={availableDiscounts}
          cartEmpty={cartArray.length === 0}
          applying={applyingPromotion}
          appliedPromotion={appliedPromotion}
          applyPromotions={applyPromotions}
          clearPromotions={clearPromotions}
        />
      ) : null}

      <div className="mt-4 space-y-2 rounded-xl border bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-900/40">
        <div className="flex justify-between text-slate-600 dark:text-slate-300">
          <span>Subtotal</span>
          <span className="font-semibold text-slate-900 dark:text-white">
            {formatMoney(subTotal)}
          </span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-300">
          <span>Discount</span>
          <span className="font-semibold text-slate-900 dark:text-white">
            - {formatMoney(discount)}
          </span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-300">
          <span>
            {taxSettings.taxName || "Tax"}
            {taxSettings.enableTax
              ? ` (${Number(taxSettings.defaultTaxRate || 0)}%${
                  taxSettings.taxInclusive ? ", included" : ""
                })`
              : " (disabled)"}
          </span>
          <span className="font-semibold text-slate-900 dark:text-white">
            {formatMoney(tax)}
          </span>
        </div>

        <div className="border-t pt-3 dark:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-base font-bold text-slate-900 dark:text-white">
              Grand Total
            </span>
            <span className="text-xl font-bold text-blue-600">
              {formatMoney(grandTotal)}
            </span>
          </div>
        </div>
        {giftCardApplied > 0 ? (
          <>
            <div className="flex justify-between border-t pt-2 text-emerald-700 dark:border-slate-700 dark:text-emerald-300">
              <span>Gift Card</span>
              <span className="font-semibold">- {formatMoney(giftCardApplied)}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900 dark:text-white">
              <span>Remaining to Pay</span>
              <span>{formatMoney(remainingPayable)}</span>
            </div>
          </>
        ) : null}
      </div>

      <div className="mt-4 rounded-xl border p-3 dark:border-slate-700">
        <p className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
          Payment Summary
        </p>

        <Select value={paymentMethod} onValueChange={setPaymentMethod}>
          <SelectTrigger className="h-10">
            <SelectValue placeholder="Payment Method" />
          </SelectTrigger>
          <SelectContent>
            {paymentMethods.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-900/60">
            <p className="text-xs text-slate-500">Paid</p>
            <p className="font-semibold">{formatMoney(giftCardApplied)}</p>
          </div>
          <div className="rounded-lg bg-red-50 p-2 text-red-600 dark:bg-red-950/20">
            <p className="text-xs">Due</p>
            <p className="font-semibold">{formatMoney(remainingPayable)}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            type="button"
            className={`h-11 bg-blue-600 font-semibold text-white hover:bg-blue-700 ${
              mobileSettings.mobileReceipt ? "" : "sm:col-span-2"
            }`}
            disabled={!canCreateOrders || saving || cartArray.length === 0}
            onClick={() => submitOrder("COMPLETED")}
          >
            <CreditCard className="mr-2 h-4 w-4" />
            {saving ? "Processing..." : "Pay Now"}
          </Button>

          {mobileSettings.mobileReceipt ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 font-semibold"
              disabled={!canCreateOrders || saving || cartArray.length === 0}
              onClick={() => submitOrder("COMPLETED", { printFormat: "receipt" })}
            >
              <Printer className="mr-2 h-4 w-4" />
              {saving ? "Processing..." : "Pay & Print"}
            </Button>
          ) : null}
        </div>

        <div className={`grid gap-2 ${posSettings.allowHoldBill ? "grid-cols-2" : "grid-cols-1"}`}>
          {posSettings.allowHoldBill ? (
            <Button
              type="button"
              variant="outline"
              className="border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100"
              disabled={!canCreateOrders || saving || cartArray.length === 0}
              onClick={() => submitOrder("HOLD")}
            >
              <Pause className="mr-1 h-4 w-4" />
              Hold
            </Button>
          ) : null}
          {paymentMethods.some((item) => item.value === "MULTIPLE") ? (
            <Button
              type="button"
              variant="outline"
              className="border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100"
              disabled={!canCreateOrders || saving || cartArray.length === 0}
              onClick={() => setSplitOpen(true)}
            >
              <Scissors className="mr-1 h-4 w-4" />
              Split
            </Button>
          ) : null}
        </div>
      </div>

      <Dialog open={canCreateOrders && splitOpen} onOpenChange={(open) => setSplitOpen(canCreateOrders && open)}>
        <DialogContent className="max-w-2xl dark:border-slate-700 dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle>Split Bill</DialogTitle>
            <DialogDescription>
              Split the grand total into multiple payment methods.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 rounded-xl border bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800/70">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Grand Total</p>
                <p className="font-bold text-slate-900 dark:text-white">{formatMoney(remainingPayable)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Split Paid</p>
                <p className="font-bold text-emerald-600">{formatMoney(splitPaidTotal)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Remaining</p>
                <p className={`font-bold ${Math.abs(splitRemaining) < 0.01 ? "text-emerald-600" : "text-red-600"}`}>
                  {formatMoney(Math.max(splitRemaining, 0))}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {splitRows.map((row, index) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 gap-3 rounded-xl border p-3 dark:border-slate-700 md:grid-cols-[170px_1fr_1fr_36px]"
                >
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Method {index + 1}
                    </label>
                    <Select
                      value={row.method}
                      onValueChange={(value) => updateSplitRow(row.id, "method", value)}
                    >
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Method" />
                      </SelectTrigger>
                      <SelectContent>
                        {splitPaymentMethods.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Amount
                    </label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      className="h-10"
                      value={row.amount}
                      onChange={(event) => updateSplitRow(row.id, "amount", event.target.value)}
                      placeholder="0.00"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Reference / Note
                    </label>
                    <Input
                      className="h-10"
                      value={row.referenceNo}
                      onChange={(event) => updateSplitRow(row.id, "referenceNo", event.target.value)}
                      placeholder="Optional"
                    />
                  </div>

                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 text-red-500 hover:bg-red-50 hover:text-red-600"
                      disabled={splitRows.length === 1}
                      onClick={() => removeSplitRow(row.id)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full border-dashed"
              onClick={addSplitRow}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Payment Split
            </Button>

            {!canSubmitSplit && cartArray.length > 0 ? (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
                Split amounts must match the remaining payable amount before completing the bill.
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSplitOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-blue-600 text-white hover:bg-blue-700"
              disabled={!canCreateOrders || saving || !canSubmitSplit}
              onClick={submitSplitBill}
            >
              {saving ? "Processing..." : "Complete Split Bill"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  );
}
