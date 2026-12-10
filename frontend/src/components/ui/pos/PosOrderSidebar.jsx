import React from "react";
import { useCurrency } from "@/context/CurrencyContext";
import { Minus, Plus, Printer, Trash2, UserPlus2, WalletCards } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import PosPromotionPanel from "@/components/ui/pos/PosPromotionPanel";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function PosOrderSidebar({
  orderId = "#0",
  customers = [],
  stores = [],
  warehouses = [],
  customerId,
  setCustomerId,
  storeId,
  setStoreId,
  warehouseId,
  setWarehouseId,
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
  cartArray = [],
  productCount = 0,
  subTotal = 0,
  tax = 0,
  discount = 0,
  shipping = 0,
  grandTotal = 0,
  giftCardApplied = 0,
  remainingPayable = 0,
  availableDiscounts = [],
  appliedPromotion,
  applyingPromotion = false,
  applyPromotions,
  clearPromotions,
  saving = false,
  canCreateOrders = false,
  incrementQty,
  decrementQty,
  removeItem,
  clearCart,
  submitOrder,
  compact = false,
}) {
  const { formatMoney } = useCurrency();

  return (
    <aside className="w-full min-w-0 rounded-md border bg-white p-3 sm:p-4 shadow-sm dark:bg-slate-800">
      <div className="mb-4 flex items-center justify-between rounded-md bg-slate-100 p-3 dark:bg-slate-700">
        <div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            Order List
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-300">
            Id : {orderId}
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={clearCart}
          disabled={cartArray.length === 0 || saving}
          className="text-red-500"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
          Customer Information
        </h3>

        <div className="flex gap-2">
          <Select value={customerId} onValueChange={setCustomerId}>
            <SelectTrigger className="h-9 min-w-0 flex-1">
              <SelectValue placeholder="Walk In Customer" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="walk-in">Walk In Customer</SelectItem>
              {customers.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button className="h-9 w-9 bg-orange-600 p-0 hover:bg-teal-600">
            <UserPlus2 className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <Select value={storeId} onValueChange={setStoreId}>
            <SelectTrigger className="h-9 max-w-full min-w-0">
              <SelectValue placeholder="Select Store" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stores</SelectItem>
              {stores.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={warehouseId} onValueChange={setWarehouseId}>
            <SelectTrigger className="h-9 max-w-full min-w-0">
              <SelectValue placeholder="Select Warehouse" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Warehouses</SelectItem>
              {warehouses.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            Order Details
          </h3>
          <span className="rounded bg-slate-100 px-2 py-1 text-xs dark:bg-slate-700">
            Items: {productCount}
          </span>
        </div>

        <div
          className={`rounded-md bg-slate-100 p-2 dark:bg-slate-700 ${
            compact ? "min-h-[230px]" : "min-h-[320px]"
          }`}
        >
          {cartArray.length === 0 ? (
            <div className="flex h-[220px] items-center justify-center text-sm font-semibold text-slate-500">
              No Products Selected
            </div>
          ) : (
            <div className="space-y-2">
              {cartArray.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md bg-white p-2 text-xs dark:bg-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">
                        {item.name}
                      </p>
                      <p className="text-slate-500">Stock: {item.quantity}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {formatMoney(item.price)}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => decrementQty(item.id)}
                        className="flex h-6 w-6 items-center justify-center rounded-full border"
                      >
                        <Minus className="h-3 w-3" />
                      </button>

                      <span className="w-6 text-center">{item.qty}</span>

                      <button
                        type="button"
                        onClick={() => incrementQty(item.id)}
                        className="flex h-6 w-6 items-center justify-center rounded-full border"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <span className="font-bold">
                      {formatMoney(Number(item.price || 0) * Number(item.qty || 0))}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {customFieldSettings.enableCustomFields &&
      customFieldSettings.invoiceCustomField ? (
        <div className="mt-4">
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

      <div className="mt-4 overflow-hidden rounded-md border text-sm">
        <div className="flex justify-between bg-slate-100 p-2 dark:bg-slate-700">
          <span>Sub Total</span>
          <span>{formatMoney(subTotal)}</span>
        </div>
        <div className="flex justify-between p-2">
          <span>Shipping</span>
          <span>{formatMoney(shipping)}</span>
        </div>
        <div className="flex justify-between bg-slate-100 p-2 dark:bg-slate-700">
          <span>
            {taxSettings.taxName || "Tax"}
            {taxSettings.enableTax
              ? ` (${Number(taxSettings.defaultTaxRate || 0)}%${
                  taxSettings.taxInclusive ? ", included" : ""
                })`
              : " (disabled)"}
          </span>
          <span>{formatMoney(tax)}</span>
        </div>
        <div className="flex justify-between p-2">
          <span>Discount</span>
          <span>{formatMoney(discount)}</span>
        </div>
        <div className="flex justify-between bg-slate-900 p-3 font-bold text-white">
          <span>Total</span>
          <span>{formatMoney(grandTotal)}</span>
        </div>
        {giftCardApplied > 0 ? (
          <>
            <div className="flex justify-between bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-300">
              <span>Gift Card</span>
              <span>- {formatMoney(giftCardApplied)}</span>
            </div>
            <div className="flex justify-between p-2 font-bold">
              <span>Remaining</span>
              <span>{formatMoney(remainingPayable)}</span>
            </div>
          </>
        ) : null}
      </div>

      <div className="mt-4">
        <Select value={paymentMethod} onValueChange={setPaymentMethod}>
          <SelectTrigger className="h-10 max-w-full min-w-0">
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
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {posSettings.allowHoldBill ? (
          <Button
            type="button"
            variant="outline"
            disabled={!canCreateOrders || saving || cartArray.length === 0}
            onClick={() => submitOrder("HOLD")}
          >
            Hold
          </Button>
        ) : null}

        <Button
          type="button"
          variant="outline"
          className={posSettings.allowHoldBill ? "" : "col-span-2"}
          disabled={!canCreateOrders || saving || cartArray.length === 0}
          onClick={() => submitOrder("DRAFT")}
        >
          Draft
        </Button>

        <Button
          type="button"
          className="col-span-2 bg-orange-600 text-white hover:bg-teal-600"
          disabled={!canCreateOrders || saving || cartArray.length === 0}
          onClick={() => submitOrder("COMPLETED")}
        >
          <WalletCards className="mr-2 h-4 w-4" />
          {saving ? "Processing..." : "Pay Now"}
        </Button>

        {mobileSettings.mobileReceipt ? (
          <Button
            type="button"
            variant="outline"
            className="col-span-2"
            disabled={!canCreateOrders || saving || cartArray.length === 0}
            onClick={() => submitOrder("COMPLETED", { printFormat: "receipt" })}
          >
            <Printer className="mr-2 h-4 w-4" />
            {saving ? "Processing..." : "Pay & Print Receipt"}
          </Button>
        ) : null}
      </div>
    </aside>
  );
}
