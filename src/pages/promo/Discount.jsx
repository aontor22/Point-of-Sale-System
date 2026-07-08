import React from "react";
import PromoTablePage, { StatusBadge, formatDate, formatMoney } from "./PromoTablePage";
import {
  createDiscount,
  deleteDiscount,
  getDiscounts,
  updateDiscount,
} from "@/services/promoService";

const fields = [
  { name: "name", label: "Discount Name", required: true, placeholder: "Festival Discount" },
  { name: "code", label: "Code", placeholder: "DISC10" },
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
  {
    name: "appliesTo",
    label: "Applies To",
    type: "select",
    options: [
      { label: "All Products", value: "ALL_PRODUCTS" },
      { label: "Category", value: "CATEGORY" },
      { label: "Product", value: "PRODUCT" },
    ],
  },
  { name: "startDate", label: "Start Date", type: "date" },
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
  title: "Discount",
  singular: "Discount",
  dataKey: "discounts",
  searchPlaceholder: "Search discount name or code",
  service: {
    get: getDiscounts,
    create: createDiscount,
    update: updateDiscount,
    delete: deleteDiscount,
  },
  initialData: {
    discountType: "PERCENTAGE",
    appliesTo: "ALL_PRODUCTS",
    status: true,
  },
  formFields: fields,
  columns: [
    { key: "name", label: "Discount Name", sort: true },
    { key: "code", label: "Code" },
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
    {
      key: "appliesTo",
      label: "Applies To",
      render: (value) => String(value || "ALL_PRODUCTS").replaceAll("_", " "),
    },
    { key: "expiryDate", label: "Expiry", render: formatDate },
    { key: "status", label: "Status", render: (value) => <StatusBadge active={value} /> },
  ],
  viewFields: [
    { key: "name", label: "Discount Name" },
    { key: "code", label: "Code" },
    { key: "discountType", label: "Discount Type" },
    { key: "discountValue", label: "Discount Value" },
    { key: "appliesTo", label: "Applies To" },
    { key: "startDate", label: "Start Date", render: formatDate },
    { key: "expiryDate", label: "Expiry Date", render: formatDate },
    { key: "status", label: "Status", render: (value) => (value ? "Active" : "Inactive") },
  ],
  normalizePayload: (data) => ({
    name: data.name,
    code: data.code || null,
    discountType: data.discountType || "PERCENTAGE",
    discountValue: Number(data.discountValue || 0),
    appliesTo: data.appliesTo || "ALL_PRODUCTS",
    startDate: data.startDate || null,
    expiryDate: data.expiryDate || null,
    status: data.status === true || data.status === "true",
  }),
  getTitle: (item) => item.name || item.code || "Discount",
};

export default function Discount() {
  return <PromoTablePage config={config} />;
}
