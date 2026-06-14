import React from "react";
import {
  CreditCard,
  Minus,
  MoreVertical,
  Pause,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const formatMoney = (value) => `৳ ${Number(value || 0).toLocaleString()}`;

export default function Pos2CheckoutPanel({
  cartArray = [],
  productCount = 0,
  subTotal = 0,
  tax = 0,
  discount = 0,
  grandTotal = 0,
  paymentMethod,
  setPaymentMethod,
  saving = false,
  incrementQty,
  decrementQty,
  removeItem,
  clearCart,
  submitOrder,
}) {
  return (
    <aside className="sticky top-0 w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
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
          <span>Tax (VAT 7.5%)</span>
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
            <SelectItem value="CASH">Cash</SelectItem>
            <SelectItem value="CARD">Card</SelectItem>
            <SelectItem value="BKASH">bKash</SelectItem>
            <SelectItem value="NAGAD">Nagad</SelectItem>
            <SelectItem value="BANK">Bank</SelectItem>
            <SelectItem value="MULTIPLE">Multiple</SelectItem>
          </SelectContent>
        </Select>

        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-900/60">
            <p className="text-xs text-slate-500">Paid</p>
            <p className="font-semibold">৳ 0.00</p>
          </div>
          <div className="rounded-lg bg-red-50 p-2 text-red-600 dark:bg-red-950/20">
            <p className="text-xs">Due</p>
            <p className="font-semibold">{formatMoney(grandTotal)}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <Button
          type="button"
          className="h-11 w-full bg-blue-600 font-semibold text-white hover:bg-blue-700"
          disabled={saving || cartArray.length === 0}
          onClick={() => submitOrder("COMPLETED")}
        >
          <CreditCard className="mr-2 h-4 w-4" />
          {saving ? "Processing..." : "Pay Now"}
        </Button>

        <div className="grid grid-cols-3 gap-2">
          <Button
            type="button"
            variant="outline"
            className="border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100"
            disabled={saving || cartArray.length === 0}
            onClick={() => submitOrder("HOLD")}
          >
            <Pause className="mr-1 h-4 w-4" />
            Hold
          </Button>
          <Button
            type="button"
            variant="outline"
            className="border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100"
            disabled={saving || cartArray.length === 0}
            onClick={() => alert("Split Bill UI will be connected next.")}
          >
            <Scissors className="mr-1 h-4 w-4" />
            Split
          </Button>
          <Button
            type="button"
            variant="outline"
            className="border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
            disabled={saving || cartArray.length === 0}
            onClick={() => submitOrder("RETURNED")}
          >
            <RotateCcw className="mr-1 h-4 w-4" />
            Return
          </Button>
        </div>
      </div>
    </aside>
  );
}
