import React from "react";
import PromoTablePage from "./PromoTablePage";
import { formatDate, formatMoney } from "./PromoTableUtils";
import StatusBadge from "./PromoStatusBadge";
import {
  createGiftCard,
  deleteGiftCard,
  getGiftCards,
  updateGiftCard,
} from "@/services/promoService";

const fields = [
  { name: "cardNo", label: "Gift Card No", required: true, placeholder: "GC-2026-001" },
  { name: "holderName", label: "Holder Name", required: true, placeholder: "Walk-in Customer" },
  { name: "initialBalance", label: "Initial Balance", type: "number", required: true },
  { name: "balance", label: "Current Balance", type: "number" },
  { name: "expiryDate", label: "Expiry Date", type: "date" },
  {
    name: "status",
    label: "Status",
    type: "select",
    options: [
      { label: "Active", value: "true" },
      { label: "Inactive", value: "false" },
    ],
  },
];

const config = {
  permissionScope: "promo.gift-cards",
  title: "Gift Card",
  singular: "Gift Card",
  dataKey: "giftCards",
  searchPlaceholder: "Search gift card no or holder name",
  service: {
    get: getGiftCards,
    create: createGiftCard,
    update: updateGiftCard,
    delete: deleteGiftCard,
  },
  initialData: {
    status: true,
    initialBalance: 0,
    balance: 0,
  },
  formFields: fields,
  columns: [
    { key: "cardNo", label: "Card No", sort: true },
    { key: "holderName", label: "Holder Name" },
    { key: "initialBalance", label: "Initial Balance", render: (value, _row, money = formatMoney) => money(value) },
    { key: "balance", label: "Balance", render: (value, _row, money = formatMoney) => money(value) },
    { key: "expiryDate", label: "Expiry", render: formatDate },
    { key: "status", label: "Status", render: (value) => <StatusBadge active={value} /> },
  ],
  viewFields: [
    { key: "cardNo", label: "Card No" },
    { key: "holderName", label: "Holder Name" },
    { key: "initialBalance", label: "Initial Balance", render: (value, _row, money = formatMoney) => money(value) },
    { key: "balance", label: "Current Balance", render: (value, _row, money = formatMoney) => money(value) },
    { key: "expiryDate", label: "Expiry Date", render: formatDate },
    { key: "status", label: "Status", render: (value) => (value ? "Active" : "Inactive") },
  ],
  normalizePayload: (data) => ({
    cardNo: data.cardNo,
    holderName: data.holderName,
    initialBalance: Number(data.initialBalance || 0),
    balance: data.id
      ? Number(data.balance ?? 0)
      : Number(data.initialBalance || 0),
    expiryDate: data.expiryDate || null,
    status: data.status === true || data.status === "true",
  }),
  getTitle: (item) => item.cardNo || item.holderName || "Gift Card",
};

export default function GiftCard() {
  return <PromoTablePage config={config} />;
}
