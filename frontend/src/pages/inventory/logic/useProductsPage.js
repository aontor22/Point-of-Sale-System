import { createProductExportGuard } from "@/utils/productExportAccess";
import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import { useEffect, useRef, useState } from "react";

import {
    getProducts,
    createProduct,
    updateProduct,
    deleteProduct,
    importProducts,
} from "@/services/productService";

import { getCategories } from "@/services/categoryService";
import { getBrands } from "@/services/brandService";
import { getUnits } from "@/services/unitService";
import { getSettingsPage } from "@/services/settingsService";

import { appToast } from "@/components/ui/AppToast";
import { hasPermission } from "@/utils/permissions";
import { useCurrency } from "@/context/CurrencyContext";
import {
    mergeRuntimeSettings,
    toSettingBoolean,
} from "@/utils/runtimeSettings";

export const PRODUCT_VIEW_FIELDS = [
    { key: "sku", label: "SKU" },
    { key: "name", label: "Product Name" },
    { key: "categoryName", label: "Category" },
    { key: "brandName", label: "Brand" },
    { key: "price", label: "Price" },
    { key: "unitShortName", label: "Unit" },
    { key: "qty", label: "Quantity" },
    {
        key: "user",
        label: "Created By",
        render: (val) => (val?.name ? `${val.name}${val.role ? ` (${val.role})` : ""}` : "-"),
    },
];

export const PRODUCT_FORM_FIELDS = [];

export function useProductsPage() {
    const { formatMoney } = useCurrency();
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("all");
    const [brand, setBrand] = useState("all");

    const [categories, setCategories] = useState([]);
    const [brands, setBrands] = useState([]);
    const [units, setUnits] = useState([]);
    const [customFieldSettings, setCustomFieldSettings] = useState({
        enableCustomFields: false,
        productCustomField: "",
    });

    const [loading, setLoading] = useState(false);
    const [rows, setRows] = useState([]);

    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
    const [refreshKey, setRefreshKey] = useState(0);
    const requestIdRef = useRef(0);

    const [selectedSkus, setSelectedSkus] = useState([]);

    const [selectedProduct, setSelectedProduct] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);

    const [deletingId, setDeletingId] = useState(null);

    const [dateRange, setDateRange] = useState([null, null]);
    const [startDate, endDate] = dateRange;

    const fileInputRef = useRef(null);

    const getId = (item) => item?._id || item?.id || item?.sku || item?.SKU;

    const getName = (item) => {
        if (!item) return "";
        if (typeof item === "string") return item;

        return (
            item.name ||
            item.title ||
            item.unitName ||
            item.shortName ||
            item.short_name ||
            item.symbol ||
            ""
        );
    };

    const getShortName = (item) => {
        if (!item) return "";
        if (typeof item === "string") return item;

        return (
            item.shortName ||
            item.short_name ||
            item.symbol ||
            item.code ||
            item.name ||
            item.unitName ||
            ""
        );
    };

    const getOptionValue = (item) => item?._id || item?.id;

    const normalizeRelationId = (value) => {
        if (!value) return "";
        if (typeof value === "object") return value._id || value.id || "";
        return value;
    };

    const normalizeRelationName = (value) => {
        if (!value) return "";
        if (typeof value === "object") {
            return value.name || value.title || value.unitName || "";
        }
        return value;
    };

    const normalizeUnitShortName = (value) => {
        if (!value) return "";
        if (typeof value === "object") return getShortName(value);
        return value;
    };


    const getApiOrigin = () => {
        const apiBase = import.meta.env.VITE_API_URL || "";

        try {
            return new URL(apiBase, window.location.origin).origin;
        } catch {
            return "";
        }
    };

    const normalizeImageUrl = (value) => {
        if (!value || typeof value !== "string") return "";

        const imagePath = value.trim();
        if (!imagePath) return "";

        if (/^(https?:|data:|blob:)/i.test(imagePath)) return imagePath;

        const apiOrigin = getApiOrigin();

        if (imagePath.startsWith("/uploads/")) {
            return apiOrigin ? `${apiOrigin}${imagePath}` : imagePath;
        }

        if (imagePath.startsWith("uploads/")) {
            return apiOrigin ? `${apiOrigin}/${imagePath}` : `/${imagePath}`;
        }

        if (imagePath.startsWith("/")) {
            return apiOrigin ? `${apiOrigin}${imagePath}` : imagePath;
        }

        return "";
    };

    const getRoleLabel = (user = {}) => {
        const roleName =
            user.roleName ||
            user.role_name ||
            user.role?.name ||
            user.roleType ||
            user.role_type ||
            "";

        return roleName ? String(roleName).replaceAll("_", " ") : "";
    };

    const normalizeUser = (item) => {
        const user =
            item.updatedBy ||
            item.updated_by ||
            item.lastUpdatedBy ||
            item.user ||
            item.createdBy ||
            item.created_by ||
            item.admin ||
            item.createdUser ||
            null;

        if (typeof user === "object" && user) {
            return {
                ...user,
                name:
                    user.name ||
                    user.fullName ||
                    user.username ||
                    user.email ||
                    "Unknown",
                role: getRoleLabel(user),
                avatar: user.avatar || user.image || user.photo || "",
            };
        }

        if (typeof user === "string" && user.trim()) {
            return {
                name: user,
                role: "",
                avatar: "",
            };
        }

        return {
            name:
                item.updatedByName ||
                item.updated_by_name ||
                item.createdByName ||
                item.created_by_name ||
                item.created_by_username ||
                "Unknown",
            role: item.updatedByRole || item.createdByRole || "",
            avatar: "",
        };
    };

    const normalizeProduct = (item) => {
        const categoryValue = item.category || item.category_id || item.categoryId;
        const brandValue = item.brand || item.brand_id || item.brandId;
        const unitValue = item.unit || item.unit_id || item.unitId;
        const customFieldLabel = customFieldSettings.productCustomField;

        return {
            id: item.id || item._id || item.sku || item.SKU,
            _id: item._id,

            sku: item.sku || item.SKU || "",
            SKU: item.SKU || item.sku || "",

            name: item.name || item.productName || item.product_name || "",

            category: normalizeRelationId(categoryValue),
            categoryName: normalizeRelationName(categoryValue),

            brand: normalizeRelationId(brandValue),
            brandName: normalizeRelationName(brandValue),

            unit: normalizeRelationId(unitValue),
            unitName: normalizeRelationName(unitValue),
            unitShortName: normalizeUnitShortName(unitValue),

            price:
                item.price ||
                item.sellingPrice ||
                item.salesPrice ||
                item.purchasePrice ||
                item.salePrice ||
                0,

            qty: item.qty || item.quantity || item.stock || 0,
            customFields: item.customFields || {},
            productCustomFieldValue:
                customFieldLabel && item.customFields
                    ? item.customFields[customFieldLabel] ?? ""
                    : "",

            image: normalizeImageUrl(item.image || item.imageUrl || item.photo || ""),
            user: normalizeUser(item),
            createdAt: item.createdAt,
        };
    };

    const formFields = [
        { name: "name", label: "Product Name", type: "text", required: true },
        { name: "sku", label: "SKU", type: "text", required: true },

        {
            name: "category",
            label: "Category",
            type: "select",
            required: true,
            options: categories
                .filter((item) => getOptionValue(item))
                .map((item) => ({
                    label: getName(item),
                    value: getOptionValue(item),
                })),
        },

        {
            name: "brand",
            label: "Brand",
            type: "select",
            options: brands
                .filter((item) => getOptionValue(item))
                .map((item) => ({
                    label: getName(item),
                    value: getOptionValue(item),
                })),
        },

        { name: "price", label: "Price", type: "number", required: true },

        {
            name: "unit",
            label: "Unit",
            type: "select",
            options: units
                .filter((item) => getOptionValue(item))
                .map((item) => ({
                    label: `${getName(item)}${getShortName(item) && getShortName(item) !== getName(item) ? ` (${getShortName(item)})` : ""}`,
                    value: getOptionValue(item),
                })),
        },

        { name: "qty", label: "Quantity", type: "number" },
        ...(customFieldSettings.enableCustomFields &&
        customFieldSettings.productCustomField
            ? [
                  {
                      name: "productCustomFieldValue",
                      label: customFieldSettings.productCustomField,
                      type: "text",
                      maxLength: 1000,
                  },
              ]
            : []),

        {
            name: "image",
            label: "Product Image",
            type: "file",
            accept: "image/*",
        },
    ];

    const viewFields = [
        ...PRODUCT_VIEW_FIELDS,
        ...(customFieldSettings.enableCustomFields &&
        customFieldSettings.productCustomField
            ? [
                  {
                      key: "productCustomFieldValue",
                      label: customFieldSettings.productCustomField,
                  },
              ]
            : []),
    ];

    const getProductQuery = ({ targetPage = page, targetLimit = rowsPerPage } = {}) => ({
        page: targetPage,
        limit: targetLimit,
        ...(search.trim() && { search: search.trim() }),
        ...(category !== "all" && { categoryId: category }),
        ...(brand !== "all" && { brandId: brand }),
    });

    const fetchProducts = async ({ targetPage = page, targetLimit = rowsPerPage } = {}) => {
        const requestId = ++requestIdRef.current;

        try {
            setLoading(true);
            const data = await getProducts(
                getProductQuery({ targetPage, targetLimit })
            );
            if (requestId !== requestIdRef.current) return;

            const productList = Array.isArray(data)
                ? data
                : data.products || data.data || [];
            const nextPagination = data?.pagination || {
                total: productList.length,
                page: targetPage,
                limit: targetLimit,
                totalPages: Math.max(1, Math.ceil(productList.length / targetLimit)),
            };

            setRows(productList.map(normalizeProduct));
            setPagination({
                total: Number(nextPagination.total || 0),
                totalPages: Math.max(1, Number(nextPagination.totalPages || 1)),
            });

            const serverPage = Math.min(
                Math.max(1, Number(nextPagination.page || targetPage)),
                Math.max(1, Number(nextPagination.totalPages || 1))
            );
            if (serverPage !== page) setPage(serverPage);
        } catch (err) {
            if (requestId !== requestIdRef.current) return;
            console.log("Product load error:", err.response?.data || err);
            setRows([]);
            setPagination({ total: 0, totalPages: 1 });
            appToast.error(err.response?.data?.message || "Failed to load products.");
        } finally {
            if (requestId === requestIdRef.current) setLoading(false);
        }
    };

    const fetchAllFilteredProducts = async (allowed) => {
        if (!allowed()) return null;
        const pageSize = 100;
        const first = await getProducts({ ...getProductQuery({ targetPage: 1, targetLimit: pageSize }), export: "1" });
        if (!allowed()) return null;
        const firstRows = Array.isArray(first) ? first : first?.products || first?.data || [];
        const totalPages = Math.max(1, Number(first?.pagination?.totalPages || 1));
        const allRows = [...firstRows];
        const concurrency = 4;

        for (let startPage = 2; startPage <= totalPages; startPage += concurrency) {
            if (!allowed()) return null;
            const pages = Array.from(
                { length: Math.min(concurrency, totalPages - startPage + 1) },
                (_, index) => startPage + index
            );
            const results = await Promise.all(
                pages.map((targetPage) =>
                    getProducts({ ...getProductQuery({ targetPage, targetLimit: pageSize }), export: "1" })
                )
            );
            results.forEach((result) => {
                const pageRows = Array.isArray(result)
                    ? result
                    : result?.products || result?.data || [];
                allRows.push(...pageRows);
            });
        }

        return allowed() ? allRows.map(normalizeProduct) : null;
    };

    const fetchDropdownData = async () => {
        try {
            const [categoryData, brandData, unitData, customFieldResponse] = await Promise.all([
                getCategories({ limit: 1000 }),
                getBrands({ limit: 1000 }),
                getUnits({ limit: 1000 }),
                getSettingsPage("other", "custom-fields").catch(() => null),
            ]);

            const categoryList = Array.isArray(categoryData)
                ? categoryData
                : categoryData.categories || categoryData.data || [];

            const brandList = Array.isArray(brandData)
                ? brandData
                : brandData.brands || brandData.data || [];

            const unitList = Array.isArray(unitData)
                ? unitData
                : unitData.units || unitData.data || [];

            setCategories(categoryList);
            setBrands(brandList);
            setUnits(unitList);
            const customFields = mergeRuntimeSettings(
                customFieldResponse?.settings || {},
                {
                    enableCustomFields: false,
                    productCustomField: "",
                }
            );
            setCustomFieldSettings({
                enableCustomFields: toSettingBoolean(
                    customFields.enableCustomFields,
                    false
                ),
                productCustomField: String(
                    customFields.productCustomField || ""
                ).trim(),
            });
        } catch (err) {
            console.log("Dropdown load error:", err.response?.data || err);
        }
    };

    useEffect(() => {
        fetchDropdownData();
        // Catalog/settings hydration should run once on page mount.
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchProducts();
        }, 250);

        return () => clearTimeout(timer);
        // Server-side filters/pagination drive the current product page.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, category, brand, page, rowsPerPage, refreshKey]);


    useEffect(() => {
        setPage(1);
    }, [search, category, brand, rowsPerPage]);
    useEffect(() => {
        const label = customFieldSettings.productCustomField;
        setRows((currentRows) =>
            currentRows.map((row) => ({
                ...row,
                productCustomFieldValue:
                    label && row.customFields
                        ? row.customFields[label] ?? ""
                        : "",
            }))
        );
    }, [customFieldSettings.productCustomField]);

    const makeProductPayload = (data) => {
        const nameValue = data.name?.trim() || "";
        const skuValue = data.sku || data.SKU || "";
        const categoryValue = data.category || "";
        const brandValue = data.brand || "";
        const unitValue = data.unit || "";
        const priceValue = Number(data.price || data.sellingPrice || 0);
        const qtyValue = Number(data.qty || data.quantity || data.stock || 0);
        const customFieldLabel = customFieldSettings.productCustomField;
        const customFields =
            customFieldSettings.enableCustomFields && customFieldLabel
                ? data.productCustomFieldValue?.trim()
                    ? {
                          [customFieldLabel]:
                              data.productCustomFieldValue.trim(),
                      }
                    : null
                : undefined;

        const hasImageFile = data.image instanceof File;

        if (hasImageFile) {
            const formData = new FormData();

            formData.append("name", nameValue);
            formData.append("productName", nameValue);
            formData.append("product_name", nameValue);

            formData.append("SKU", skuValue);
            formData.append("sku", skuValue);

            formData.append("category", categoryValue);
            formData.append("category_id", categoryValue);
            formData.append("categoryId", categoryValue);

            formData.append("brand", brandValue);
            formData.append("brand_id", brandValue);
            formData.append("brandId", brandValue);

            formData.append("unit", unitValue);
            formData.append("unit_id", unitValue);
            formData.append("unitId", unitValue);

            formData.append("price", String(priceValue));
            formData.append("sellingPrice", String(priceValue));
            formData.append("salesPrice", String(priceValue));
            formData.append("purchasePrice", String(priceValue));
            formData.append("salePrice", String(priceValue));

            formData.append("qty", String(qtyValue));
            formData.append("quantity", String(qtyValue));
            formData.append("stock", String(qtyValue));

            formData.append("image", data.image);
            if (customFields !== undefined) {
                formData.append("customFields", JSON.stringify(customFields));
            }

            return formData;
        }

        return {
            name: nameValue,
            productName: nameValue,
            product_name: nameValue,

            SKU: skuValue,
            sku: skuValue,

            category: categoryValue,
            category_id: categoryValue,
            categoryId: categoryValue,

            brand: brandValue,
            brand_id: brandValue,
            brandId: brandValue,

            unit: unitValue,
            unit_id: unitValue,
            unitId: unitValue,

            price: priceValue,
            sellingPrice: priceValue,
            salesPrice: priceValue,
            purchasePrice: priceValue,
            salePrice: priceValue,

            qty: qtyValue,
            quantity: qtyValue,
            stock: qtyValue,
            ...(customFields !== undefined && { customFields }),
        };
    };

    const handleEditSave = async (updated) => {
        if (!hasPermission("products.update")) {
            appToast.error("You do not have permission to update products.");
            return;
        }

        try {
            const id = getId(updated);
            const payload = makeProductPayload(updated);

            await updateProduct(id, payload);
            setRefreshKey((value) => value + 1);

            setEditOpen(false);
            setSelectedProduct(null);

            appToast.info("Product updated successfully");
        } catch (err) {
            console.log("Update product error:", err.response?.data || err);
            appToast.error(err.response?.data?.message || "Failed to update product.");
        }
    };

    const handleAddSave = async (data) => {
        if (!hasPermission("products.create")) {
            appToast.error("You do not have permission to create products.");
            return;
        }

        try {
            const payload = makeProductPayload(data);

            await createProduct(payload);
            setPage(1);
            setRefreshKey((value) => value + 1);
            setAddOpen(false);

            appToast.success("Product added successfully");
        } catch (err) {
            console.log("Create product error:", err.response?.data || err);
            appToast.error(err.response?.data?.message || "Failed to add product.");
        }
    };

    const handleDelete = async (rowId, labelForConfirm = "") => {
        if (!hasPermission("products.delete")) {
            appToast.error("You do not have permission to delete products.");
            return;
        }

        const ok = window.confirm(
            labelForConfirm
                ? `Are you sure you want to delete "${labelForConfirm}"?`
                : "Are you sure you want to delete this item?"
        );

        if (!ok) return;

        try {
            setDeletingId(rowId);

            await deleteProduct(rowId);

            setSelectedSkus((prev) => prev.filter((sku) => sku !== rowId));
            setRefreshKey((value) => value + 1);

            appToast.error("Product deleted successfully");
        } catch (err) {
            console.log("Delete product error:", err.response?.data || err);
            appToast.error(err.response?.data?.message || "Failed to delete product.");
        } finally {
            setDeletingId(null);
        }
    };

    const totalPages = pagination.totalPages;
    const currentPage = Math.min(page, totalPages);
    const paginatedRows = rows;

    const allSelectedOnPage =
        paginatedRows.length > 0 &&
        paginatedRows.every((r) => selectedSkus.includes(r.sku));

    const someSelectedOnPage =
        paginatedRows.some((r) => selectedSkus.includes(r.sku)) &&
        !allSelectedOnPage;

    const handleToggleAllOnPage = (checked) => {
        if (checked) {
            const pageSkus = paginatedRows.map((r) => r.sku);
            setSelectedSkus((prev) =>
                Array.from(new Set([...prev, ...pageSkus]))
            );
        } else {
            const pageSet = new Set(paginatedRows.map((r) => r.sku));
            setSelectedSkus((prev) =>
                prev.filter((sku) => !pageSet.has(sku))
            );
        }
    };

    const handleToggleRow = (sku, checked) => {
        setSelectedSkus((prev) => {
            if (checked) {
                if (prev.includes(sku)) return prev;
                return [...prev, sku];
            }

            return prev.filter((item) => item !== sku);
        });
    };

    const makePageList = () => {
        const pages = [];

        if (totalPages <= 5) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
        } else if (currentPage <= 3) {
            pages.push(1, 2, 3, "ellipsis-end", totalPages);
        } else if (currentPage >= totalPages - 2) {
            pages.push(1, "ellipsis-start", totalPages - 2, totalPages - 1, totalPages);
        } else {
            pages.push(
                1,
                "ellipsis-start",
                currentPage - 1,
                currentPage,
                currentPage + 1,
                "ellipsis-end",
                totalPages
            );
        }

        return pages;
    };

    const pageItems = makePageList();

    const handleImportButtonClick = () => {
        if (!hasPermission("products.import")) {
            appToast.error("You do not have permission to import products.");
            return;
        }

        fileInputRef.current?.click();
    };

    const handleFileChange = async (e) => {
        if (!hasPermission("products.import")) {
            appToast.error("You do not have permission to import products.");
            e.target.value = "";
            return;
        }

        const files = Array.from(e.target.files || []);

        if (!files.length) return;

        const allowedExt = /\.(csv|xls|xlsx)$/i;
        const invalid = files.some((file) => !allowedExt.test(file.name));

        if (invalid) {
            appToast.warning("Only CSV, XLS and XLSX files are allowed.");
            e.target.value = "";
            return;
        }

        let imported = 0;
        let failed = 0;
        try {
            // The existing API accepts one spreadsheet per request using field "file".
            // Keep the list's multi-file selection, but submit sequentially.
            for (const file of files) {
                if (!hasPermission("products.import")) {
                    appToast.error("You do not have permission to import products.");
                    return;
                }
                const formData = new FormData();
                formData.append("file", file);
                const response = await importProducts(formData);
                imported += Number(response.data?.imported || 0);
                failed += Number(response.data?.failed || 0);
            }
            if (failed > 0) {
                appToast.warning(`Imported ${imported} row(s), ${failed} row(s) failed. Use Bulk Upload to preview errors.`);
            } else {
                appToast.success("Products imported successfully.");
            }
        } catch (err) {
            console.log("Import product error:", err.response?.data || err);
            appToast.error(err.response?.data?.message || "Failed to import products.");
        } finally {
            if (imported > 0) {
                setPage(1);
                setRefreshKey((value) => value + 1);
            }
            e.target.value = "";
        }
    };

    const exportRows = (data) =>
        data.map((item) => ({
            SKU: item.sku,
            Name: item.name,
            Category: item.categoryName,
            Brand: item.brandName,
            Price: formatMoney(item.price),
            Unit: item.unitShortName || item.unitName || item.unit,
            Qty: item.qty,
        }));

    const handleExportPdf = async () => {
        const allowed = createProductExportGuard("products.view");
        if (!allowed()) return;
        const fullFilteredRows = await fetchAllFilteredProducts(allowed);
        if (!fullFilteredRows || !allowed()) return;
        const { jsPDF, autoTable } = await loadPdfLibraries();
        if (!allowed()) return;
        const doc = new jsPDF();

        autoTable(doc, {
            head: [["SKU", "Name", "Category", "Brand", "Price", "Unit", "Qty"]],
            body: fullFilteredRows.map((item) => [
                item.sku,
                item.name,
                item.categoryName,
                item.brandName,
                formatMoney(item.price),
                item.unitShortName || item.unitName || item.unit,
                item.qty,
            ]),
            startY: 20,
        });

        doc.text(`Products Export (${fullFilteredRows.length} items)`, 14, 15);
        doc.save("products.pdf");
    };

    const handleExportXls = async () => {
        const allowed = createProductExportGuard("products.view");
        if (!allowed()) return;
        const fullFilteredRows = await fetchAllFilteredProducts(allowed);
        if (!fullFilteredRows || !allowed()) return;
        const XLSX = await loadSpreadsheetLibrary();
        if (!allowed()) return;
        const worksheet = XLSX.utils.json_to_sheet(exportRows(fullFilteredRows));
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, "Products");
        XLSX.writeFile(workbook, "products.xlsx");
    };

    const handleExportCurrentCsv = async () => {
        const allowed = createProductExportGuard("products.view");
        if (!allowed()) return;
        const XLSX = await loadSpreadsheetLibrary();
        if (!allowed()) return;
        const worksheet = XLSX.utils.json_to_sheet(exportRows(paginatedRows));
        const csv = XLSX.utils.sheet_to_csv(worksheet);

        const blob = new Blob([csv], {
            type: "text/csv;charset=utf-8;",
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.setAttribute("download", `products_page_${currentPage}.csv`);

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    };

    const handleExportCurrentPdf = async () => {
        const allowed = createProductExportGuard("products.view");
        if (!allowed()) return;
        const { jsPDF, autoTable } = await loadPdfLibraries();
        if (!allowed()) return;
        const doc = new jsPDF();

        autoTable(doc, {
            head: [["SKU", "Name", "Category", "Brand", "Price", "Unit", "Qty"]],
            body: paginatedRows.map((item) => [
                item.sku,
                item.name,
                item.categoryName,
                item.brandName,
                formatMoney(item.price),
                item.unitShortName || item.unitName || item.unit,
                item.qty,
            ]),
            startY: 20,
        });

        doc.text(
            `Products Export - Page ${currentPage} (${paginatedRows.length} items)`,
            14,
            15
        );

        doc.save(`products_page_${currentPage}.pdf`);
    };

    const handleExportCurrentXls = async () => {
        const allowed = createProductExportGuard("products.view");
        if (!allowed()) return;
        const XLSX = await loadSpreadsheetLibrary();
        if (!allowed()) return;
        const worksheet = XLSX.utils.json_to_sheet(exportRows(paginatedRows));
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, "Products_Page");
        XLSX.writeFile(workbook, `products_page_${currentPage}.xlsx`);
    };

    const handleResetFilters = () => {
        setSearch("");
        setCategory("all");
        setBrand("all");
        setPage(1);
    };

    const handleRefresh = () => {
        handleResetFilters();
        setRefreshKey((value) => value + 1);
        fetchDropdownData();
    };

    return {
        search,
        setSearch,
        category,
        setCategory,
        brand,
        setBrand,
        categories,
        brands,
        units,
        loading,

        rowsPerPage,
        setRowsPerPage,
        page,
        setPage,
        totalPages,
        currentPage,
        paginatedRows,
        pageItems,

        selectedSkus,
        allSelectedOnPage,
        someSelectedOnPage,
        handleToggleAllOnPage,
        handleToggleRow,

        selectedProduct,
        setSelectedProduct,
        viewOpen,
        setViewOpen,
        editOpen,
        setEditOpen,
        addOpen,
        setAddOpen,

        deletingId,
        handleDelete,

        viewFields,
        formFields,
        handleEditSave,
        handleAddSave,

        fileInputRef,
        handleImportButtonClick,
        handleFileChange,
        handleExportPdf,
        handleExportXls,
        handleExportCurrentCsv,
        handleExportCurrentPdf,
        handleExportCurrentXls,
        handleResetFilters,
        handleRefresh,

        startDate,
        endDate,
        setDateRange,
    };
}
