import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { appToast } from "@/components/ui/AppToast";
import { useCurrency } from "@/context/CurrencyContext";
import { can } from "@/utils/permissions";
import { getProducts } from "@/services/productService";
import {
  getSaleReturnContext,
  processSaleReturnExchange,
} from "@/services/salesService";

const makeRequestId = () =>
  globalThis.crypto?.randomUUID?.() ||
  `return-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const PAYMENT_METHODS = ["CASH", "CARD", "BANK", "BKASH", "NAGAD", "ROCKET"];

export default function ReturnExchangeModal({ open, onOpenChange, sale, onCompleted }) {
  const { formatMoney } = useCurrency();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [context, setContext] = useState(null);
  const [products, setProducts] = useState([]);
  const [returnQuantities, setReturnQuantities] = useState({});
  const [exchangeRows, setExchangeRows] = useState([]);
  const [reason, setReason] = useState("");
  const [refundMethod, setRefundMethod] = useState("CASH");
  const [additionalPaymentMethod, setAdditionalPaymentMethod] = useState("CASH");
  const [additionalPaymentAmount, setAdditionalPaymentAmount] = useState("0");
  const [requestId, setRequestId] = useState(makeRequestId());

  useEffect(() => {
    if (!open || !sale?.id || !can("sales.view") || !can("sales.return")) return;
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        const [returnContext, productData] = await Promise.all([
          getSaleReturnContext(sale.id),
          can("products.view") ? getProducts({ page: 1, limit: 500, status: true }) : Promise.resolve({ products: [] }),
        ]);
        if (cancelled) return;
        setContext(returnContext);
        setProducts((productData.products || []).filter((product) => Number(product.quantity || 0) > 0));
        setReturnQuantities({});
        setExchangeRows([]);
        setReason("");
        setAdditionalPaymentAmount("0");
        setRequestId(makeRequestId());
      } catch (error) {
        appToast.error(error?.response?.data?.message || "Failed to load return details");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [open, sale?.id]);

  const selectedReturns = useMemo(
    () =>
      (context?.items || [])
        .map((item) => ({
          saleItemId: item.id,
          quantity: Number(returnQuantities[item.id] || 0),
          unitPrice: Number(item.price || 0),
        }))
        .filter((item) => item.quantity > 0),
    [context?.items, returnQuantities]
  );

  const selectedExchanges = useMemo(
    () =>
      exchangeRows
        .map((row) => ({
          productId: row.productId,
          quantity: Number(row.quantity || 0),
        }))
        .filter((row) => row.productId && row.quantity > 0),
    [exchangeRows]
  );

  const estimate = useMemo(() => {
    const returned = selectedReturns.reduce(
      (sum, row) => sum + row.quantity * row.unitPrice,
      0
    );
    const exchanged = selectedExchanges.reduce((sum, row) => {
      const product = products.find((item) => item.id === row.productId);
      return sum + row.quantity * Number(product?.price || 0);
    }, 0);
    return { returned, exchanged, difference: exchanged - returned };
  }, [selectedReturns, selectedExchanges, products]);

  const addExchangeRow = () => {
    const firstAvailable = products.find(
      (product) => !exchangeRows.some((row) => row.productId === product.id)
    );
    setExchangeRows((rows) => [
      ...rows,
      { productId: firstAvailable?.id || "", quantity: 1 },
    ]);
  };

  const submit = async () => {
    if (!can("sales.view") || !can("sales.return")) return;
    if (selectedExchanges.length && !can("products.view")) {
      appToast.error("Product view permission is required to select exchange products");
      return;
    }
    if (!selectedReturns.length) {
      appToast.error("Select at least one returned quantity");
      return;
    }
    if (reason.trim().length < 3) {
      appToast.error("Return reason must contain at least 3 characters");
      return;
    }

    try {
      setSubmitting(true);
      const result = await processSaleReturnExchange(sale.id, {
        requestId,
        reason: reason.trim(),
        returnItems: selectedReturns.map(({ saleItemId, quantity }) => ({
          saleItemId,
          quantity,
        })),
        exchangeItems: selectedExchanges,
        refundMethod,
        additionalPaymentMethod,
        additionalPaymentAmount: Number(additionalPaymentAmount || 0),
      });
      appToast.info(
        result.duplicate
          ? "This request was already processed safely"
          : "Return and exchange completed successfully"
      );
      onOpenChange(false);
      await onCompleted?.(result.sale);
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Return/exchange failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Partial Return & Product Exchange</DialogTitle>
          <DialogDescription>
            Invoice {sale?.invoiceNo}. Prices, tax, discount, refund and stock are recalculated by the server.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex min-h-48 items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading sale items…
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-4">
              <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Current Total</p><p className="font-semibold">{formatMoney(context?.financials?.currentGrandTotal || 0)}</p></div>
              <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Paid</p><p className="font-semibold">{formatMoney(context?.financials?.paidAmount || 0)}</p></div>
              <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Due</p><p className="font-semibold">{formatMoney(context?.financials?.dueAmount || 0)}</p></div>
              <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Previous Operations</p><p className="font-semibold">{context?.history?.length || 0}</p></div>
            </div>

            <section className="space-y-2">
              <h3 className="font-semibold">Products to return</h3>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="bg-muted"><tr><th className="p-2 text-left">Product</th><th className="p-2 text-left">Batch</th><th className="p-2 text-right">Sold</th><th className="p-2 text-right">Already returned</th><th className="p-2 text-right">Return now</th></tr></thead>
                  <tbody>
                    {(context?.items || []).map((item) => (
                      <tr key={item.id} className="border-t">
                        <td className="p-2">{item.product?.name || item.productId}</td>
                        <td className="p-2">{item.batchNo || item.productBatch?.batchNo || "—"}</td>
                        <td className="p-2 text-right">{item.quantity}</td>
                        <td className="p-2 text-right">{item.returnedQuantity || 0}</td>
                        <td className="p-2 text-right">
                          <Input
                            className="ml-auto w-24"
                            type="number"
                            min="0"
                            max={item.returnableQuantity}
                            disabled={item.returnableQuantity <= 0}
                            value={returnQuantities[item.id] || ""}
                            onChange={(event) => {
                              const value = Math.min(
                                Math.max(Number(event.target.value || 0), 0),
                                Number(item.returnableQuantity || 0)
                              );
                              setReturnQuantities((current) => ({ ...current, [item.id]: value || "" }));
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Exchange products</h3>
                <Button type="button" variant="outline" size="sm" onClick={addExchangeRow} disabled={!can("products.view") || !products.length}>
                  <Plus className="mr-1 h-4 w-4" /> Add Product
                </Button>
              </div>
              {!can("products.view") && <p className="text-sm text-muted-foreground">Product view permission is required to select exchange products. Returns remain available.</p>}
              {exchangeRows.length === 0 ? (
                <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No exchange product selected. This operation will be a return only.</p>
              ) : (
                <div className="space-y-2">
                  {exchangeRows.map((row, index) => {
                    const selectedProduct = products.find((product) => product.id === row.productId);
                    return (
                      <div key={`${row.productId}-${index}`} className="grid gap-2 rounded-md border p-3 md:grid-cols-[1fr_120px_150px_40px]">
                        <select
                          className="h-10 rounded-md border bg-background px-3 text-sm"
                          value={row.productId}
                          onChange={(event) => setExchangeRows((rows) => rows.map((item, rowIndex) => rowIndex === index ? { ...item, productId: event.target.value } : item))}
                        >
                          <option value="">Select product</option>
                          {products.map((product) => <option key={product.id} value={product.id}>{product.name} — stock {product.quantity}</option>)}
                        </select>
                        <Input
                          type="number"
                          min="1"
                          max={selectedProduct?.quantity || 1}
                          value={row.quantity}
                          onChange={(event) => setExchangeRows((rows) => rows.map((item, rowIndex) => rowIndex === index ? { ...item, quantity: Math.max(Number(event.target.value || 1), 1) } : item))}
                        />
                        <div className="flex items-center justify-end text-sm font-medium">{formatMoney(Number(selectedProduct?.price || 0) * Number(row.quantity || 0))}</div>
                        <Button type="button" variant="ghost" size="icon" onClick={() => setExchangeRows((rows) => rows.filter((_, rowIndex) => rowIndex !== index))}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="return-reason">Reason</Label>
                <Textarea id="return-reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Why are these products being returned?" maxLength={500} />
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div><Label>Refund method</Label><select className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={refundMethod} onChange={(event) => setRefundMethod(event.target.value)}>{PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}</select></div>
                  <div><Label>Additional payment method</Label><select className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={additionalPaymentMethod} onChange={(event) => setAdditionalPaymentMethod(event.target.value)}>{PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}</select></div>
                </div>
                <div><Label htmlFor="additional-payment">Additional payment received</Label><Input id="additional-payment" type="number" min="0" step="0.01" value={additionalPaymentAmount} onChange={(event) => setAdditionalPaymentAmount(event.target.value)} /></div>
              </div>
            </div>

            <div className="grid gap-3 rounded-md bg-muted p-4 md:grid-cols-3">
              <div><p className="text-xs text-muted-foreground">Estimated returned subtotal</p><p className="font-semibold">{formatMoney(estimate.returned)}</p></div>
              <div><p className="text-xs text-muted-foreground">Estimated exchange subtotal</p><p className="font-semibold">{formatMoney(estimate.exchanged)}</p></div>
              <div><p className="text-xs text-muted-foreground">Estimated difference</p><p className="font-semibold">{formatMoney(estimate.difference)}</p></div>
              <p className="md:col-span-3 text-xs text-muted-foreground">The final amount is authoritative only after the server allocates discount, tax, shipping, gift-card refund and FIFO stock.</p>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>Cancel</Button>
          <Button type="button" onClick={submit} disabled={loading || submitting}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Complete Atomic Operation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
