import React from "react";
import PromoTablePage, { StatusBadge, formatDate, formatMoney } from "./PromoTablePage";
import {
  createCoupon,
  deleteCoupon,
  getCoupons,
  updateCoupon,
} from "@/services/promoService";

const fields = [
  { name: "code", label: "Coupon Code", required: true, placeholder: "SUMMER25" },
  { name: "name", label: "Coupon Name", required: true, placeholder: "Summer Campaign" },
  {
    name: "discountType",
    label: "Discount Type",
    type: "select",
    required: true,
    options: [
      { label: "Percentage", value: "PERCENTAGE" },
      { label: "Fixed", value: "FIXED" },
    ],
  },
  { name: "discountValue", label: "Discount Value", type: "number", required: true },
  { name: "minimumPurchase", label: "Minimum Purchase", type: "number" },
  { name: "maxDiscount", label: "Maximum Discount", type: "number" },
  { name: "startDate", label: "Start Date", type: "date" },
  { name: "expiryDate", label: "Expiry Date", type: "date" },
  { name: "usageLimit", label: "Usage Limit", type: "number" },
  { name: "usedCount", label: "Used Count", type: "number" },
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
  title: "Coupons",
  singular: "Coupon",
  dataKey: "coupons",
  searchPlaceholder: "Search coupon code or name",
  service: {
    get: getCoupons,
    create: createCoupon,
    update: updateCoupon,
    delete: deleteCoupon,
  },
  initialData: {
    discountType: "PERCENTAGE",
    status: true,
    usageLimit: 0,
    usedCount: 0,
  },
  formFields: fields,
  columns: [
    { key: "code", label: "Code", sort: true },
    { key: "name", label: "Coupon Name" },
    {
      key: "discountType",
      label: "Type",
      render: (value) => (value === "FIXED" ? "Fixed" : "Percentage"),
    },
    {
      key: "discountValue",
      label: "Value",
      render: (value, row, money = formatMoney) =>
        row.discountType === "FIXED" ? money(value) : `${Number(value || 0)}%`,
    },
    { key: "minimumPurchase", label: "Min Purchase", render: (value, _row, money = formatMoney) => money(value) },
    { key: "usageLimit", label: "Limit" },
    { key: "usedCount", label: "Used" },
    { key: "expiryDate", label: "Expiry", render: formatDate },
    { key: "status", label: "Status", render: (value) => <StatusBadge active={value} /> },
  ],
  viewFields: [
    { key: "code", label: "Code" },
    { key: "name", label: "Coupon Name" },
    { key: "discountType", label: "Discount Type" },
    { key: "discountValue", label: "Discount Value" },
    { key: "minimumPurchase", label: "Minimum Purchase", render: (value, _row, money = formatMoney) => money(value) },
    { key: "maxDiscount", label: "Maximum Discount", render: (value, _row, money = formatMoney) => money(value) },
    { key: "startDate", label: "Start Date", render: formatDate },
    { key: "expiryDate", label: "Expiry Date", render: formatDate },
    { key: "usageLimit", label: "Usage Limit" },
    { key: "usedCount", label: "Used Count" },
    { key: "status", label: "Status", render: (value) => (value ? "Active" : "Inactive") },
  ],
  normalizePayload: (data) => ({
    code: data.code,
    name: data.name,
    discountType: data.discountType || "PERCENTAGE",
    discountValue: Number(data.discountValue || 0),
    minimumPurchase: Number(data.minimumPurchase || 0),
    maxDiscount: Number(data.maxDiscount || 0),
    startDate: data.startDate || null,
    expiryDate: data.expiryDate || null,
    usageLimit: Number(data.usageLimit || 0),
    usedCount: Number(data.usedCount || 0),
    status: data.status === true || data.status === "true",
  }),
  getTitle: (item) => item.code || item.name || "Coupon",
};

export default function Coupons() {
  return <PromoTablePage config={config} />;
}
