import React from "react";
import PromoTablePage from "./PromoTablePage";
import { formatDate, formatMoney } from "./PromoTableUtils";
import StatusBadge from "./PromoStatusBadge";
import {
  createDiscount,
  deleteDiscount,
  getDiscounts,
  updateDiscount,
} from "@/services/promoService";
import { getCategories } from "@/services/categoryService";
import { getProducts } from "@/services/productService";

const makeFields = ({ categories = [], products = [] } = {}) => [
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
    onChangeValue: (value, previous) => ({
      ...previous,
      appliesTo: value,
      categoryId: value === "CATEGORY" ? previous.categoryId || "" : "",
      productId: value === "PRODUCT" ? previous.productId || "" : "",
    }),
  },
  {
    name: "categoryId",
    label: "Target Category",
    type: "select",
    required: true,
    showWhen: (data) => data.appliesTo === "CATEGORY",
    options: categories.map((item) => ({ label: item.name, value: item.id })),
  },
  {
    name: "productId",
    label: "Target Product",
    type: "select",
    required: true,
    showWhen: (data) => data.appliesTo === "PRODUCT",
    options: products.map((item) => ({ label: item.name, value: item.id })),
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
  loadFormOptions: async () => {
    const [categoryData, productData] = await Promise.all([
      getCategories({ page: 1, limit: 100, status: true }),
      getProducts({ page: 1, limit: 100, status: true }),
    ]);

    return {
      categories: categoryData.categories || categoryData.items || [],
      products: productData.products || productData.items || [],
    };
  },
  initialData: {
    discountType: "PERCENTAGE",
    appliesTo: "ALL_PRODUCTS",
    status: true,
  },
  formFields: makeFields,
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
      render: (value, row) => {
        if (value === "CATEGORY") return `Category: ${row.category?.name || "-"}`;
        if (value === "PRODUCT") return `Product: ${row.product?.name || "-"}`;
        return "All Products";
      },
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
    { key: "category", label: "Target Category", render: (value) => value?.name || "-" },
    { key: "product", label: "Target Product", render: (value) => value?.name || "-" },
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
    categoryId: data.appliesTo === "CATEGORY" ? data.categoryId || null : null,
    productId: data.appliesTo === "PRODUCT" ? data.productId || null : null,
    startDate: data.startDate || null,
    expiryDate: data.expiryDate || null,
    status: data.status === true || data.status === "true",
  }),
  getTitle: (item) => item.name || item.code || "Discount",
};

export default function Discount() {
  return <PromoTablePage config={config} />;
}
