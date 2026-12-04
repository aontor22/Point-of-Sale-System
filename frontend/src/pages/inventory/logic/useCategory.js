import { hasPermission } from "@/utils/permissions";
import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import React, { useEffect, useState } from "react";

import { useEntityModals } from "@/hooks/useEntityModals";


import {
    getCategories,
    createCategory,
    updateCategory,
    deleteCategory,
} from "@/services/categoryService";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

import { appToast } from "@/components/ui/AppToast";

export const CATEGORY_VIEW_FIELDS = [
    { key: "category", label: "Category" },
    { key: "categorySlug", label: "Category Slug" },
    { key: "manufacturedDate", label: "Created On" },
    { key: "status", label: "Status" },
];

const generateCategorySlug = (value = "") => {
    return String(value)
        .toLowerCase()
        .trim()
        .replace(/&/g, "and")
        .replace(/['"]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
};

const StatusSelectInput = (value, setValue) => {
    const selectedValue =
        value === false ||
        value === "false" ||
        value === "Inactive"
            ? "Inactive"
            : "Active";

    return React.createElement(
        Select,
        {
            value: selectedValue,
            onValueChange: setValue,
        },
        React.createElement(
            SelectTrigger,
            { className: "dark:bg-slate-900" },
            React.createElement(SelectValue, {
                placeholder: "Select status",
            })
        ),
        React.createElement(
            SelectContent,
            null,
            React.createElement(
                SelectItem,
                { value: "Active" },
                "Active"
            ),
            React.createElement(
                SelectItem,
                { value: "Inactive" },
                "Inactive"
            )
        )
    );
};

export const CATEGORY_FORM_FIELDS = [
    {
        name: "category",
        label: "Category",
        type: "text",
        required: true,
        onChangeValue: (value, prev) => ({
            ...prev,
            category: value,
            categorySlug: generateCategorySlug(value),
        }),
    },
    {
        name: "categorySlug",
        label: "Category Slug",
        type: "text",
        required: true,
    },
    {
        name: "manufacturedDate",
        label: "Created On",
        type: "date",
    },
    {
        name: "status",
        label: "Status",
        renderInput: StatusSelectInput,
    },
];

export function useCategory() {
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [category, setCategory] = useState("all");
    const [store, setStore] = useState("all");
    const [warehouse, setWarehouse] = useState("all");
    const [loading, setLoading] = useState(false);

    const [dateRange, setDateRange] = useState([null, null]);
    const [startDate, endDate] = dateRange;

    const [rows, setRows] = useState([]);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [refreshVersion, setRefreshVersion] = useState(0);
    const [pagination, setPagination] = useState(null);

    const [selectedSkus, setSelectedSkus] = useState([]);
    const [deletingId, setDeletingId] = useState(null);
    const [addOpen, setAddOpen] = useState(false);

    const mapApiCategoryToUi = (item) => {
        return {
            ...item,
            sku: item.id,
            category: item.name || "",
            categorySlug: item.slug || "",
            manufacturedDate: item.createdAt
                ? new Date(item.createdAt).toISOString().slice(0, 10)
                : "",
            status: item.status ? "Active" : "Inactive",
        };
    };

    const normalizeCategoryPayload = (data) => {
        return {
            name: data.category?.trim(),
            slug: generateCategorySlug(data.category) || data.categorySlug?.trim(),
            status:
                data.status === true ||
                data.status === "true" ||
                data.status === "Active",
        };
    };

    const fetchCategories = async ({
        pageNumber = page,
        limitNumber = rowsPerPage,
        searchText = search,
        statusValue = category,
    } = {}) => {
        try {
            setLoading(true);

            const params = {
                page: pageNumber,
                limit: limitNumber,
            };

            if (searchText.trim()) {
                params.search = searchText.trim();
            }

            if (statusValue === "Active") {
                params.status = "true";
            }

            if (statusValue === "Inactive") {
                params.status = "false";
            }

            const data = await getCategories(params);

            const apiRows = data.categories || [];
            setRows(apiRows.map(mapApiCategoryToUi));
            setPagination(data.pagination || null);
        } catch (error) {
            console.error("Failed to fetch categories:", error);
            appToast.error(error.response?.data?.message || "Failed to fetch categories");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search.trim());
            setPage(1);
        }, 500);

        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        fetchCategories({ searchText: debouncedSearch });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, rowsPerPage, category, debouncedSearch, refreshVersion]);

    const filtered = rows;

    const totalPages = pagination?.totalPages || 1;
    const currentPage = pagination?.page || page;

    const paginatedRows = filtered;

    const allSelectedOnPage =
        paginatedRows.length > 0 &&
        paginatedRows.every((r) => selectedSkus.includes(r.sku));

    const someSelectedOnPage =
        paginatedRows.some((r) => selectedSkus.includes(r.sku)) &&
        !allSelectedOnPage;

    const {
        selectedItem: selectedCategory,
        viewOpen,
        setViewOpen,
        editOpen,
        setEditOpen,
        openView,
        openEdit,
    } = useEntityModals();

    const viewFields = CATEGORY_VIEW_FIELDS;
    const formFields = CATEGORY_FORM_FIELDS;

    const handleAddSave = async (newCategory) => {
        if (!hasPermission("categories.create")) { appToast.error("Permission denied"); return; }
        if (!newCategory.category?.trim()) {
            appToast.warning("Category name is required");
            return;
        }

        const generatedSlug = generateCategorySlug(newCategory.category);

        if (!generatedSlug) {
            appToast.warning("Category slug is required");
            return;
        }

        try {
            if (!hasPermission("categories.create")) { appToast.error("Permission denied"); return; }
            await createCategory(normalizeCategoryPayload(newCategory));

            setPage(1);
            setRefreshVersion((version) => version + 1);

            appToast.success("Category created successfully");
        } catch (error) {
            console.error("Failed to create category:", error);
            appToast.error(error.response?.data?.message || "Failed to create category");
        }
    };

    const handleEditSave = async (updated) => {
        if (!hasPermission("categories.update")) { appToast.error("Permission denied"); return; }
        if (!updated?.sku) return;

        if (!updated.category?.trim()) {
            appToast.warning("Category name is required");
            return;
        }

        const generatedSlug = generateCategorySlug(updated.category);

        if (!generatedSlug) {
            appToast.warning("Category slug is required");
            return;
        }

        try {
            if (!hasPermission("categories.update")) { appToast.error("Permission denied"); return; }
            await updateCategory(updated.sku, normalizeCategoryPayload(updated));
            setRefreshVersion((version) => version + 1);

            appToast.info("Category updated successfully");
        } catch (error) {
            console.error("Failed to update category:", error);
            appToast.error(error.response?.data?.message || "Failed to update category");
        }
    };

    const handleDelete = async (rowId, labelForConfirm = "") => {
        if (!hasPermission("categories.delete")) { appToast.error("Permission denied"); return; }
        const ok = window.confirm(
            labelForConfirm
                ? `Are you sure you want to delete "${labelForConfirm}"?`
                : "Are you sure you want to delete this item?"
        );

        if (!ok) return;

        try {
            setDeletingId(rowId);

            if (!hasPermission("categories.delete")) { appToast.error("Permission denied"); return; }
            await deleteCategory(rowId);
            setRefreshVersion((version) => version + 1);

            appToast.error("Category deleted successfully");
        } catch (err) {
            console.error("Delete failed:", err);
            appToast.error(err.response?.data?.message || "Failed to delete category");
        } finally {
            setDeletingId(null);
        }
    };

    const makePageList = () => {
        const pages = [];

        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i += 1) pages.push(i);
        } else {
            pages.push(1);

            let start = Math.max(2, currentPage - 1);
            let end = Math.min(totalPages - 1, currentPage + 1);

            if (start > 2) pages.push("ellipsis-start");

            for (let i = start; i <= end; i += 1) pages.push(i);

            if (end < totalPages - 1) pages.push("ellipsis-end");

            pages.push(totalPages);
        }

        return pages;
    };

    const pageItems = makePageList();

    const fullFilteredRows = filtered;

    const handleExportPdf = async () => {
        const { jsPDF, autoTable } = await loadPdfLibraries();
        const doc = new jsPDF();

        const tableColumn = ["Category", "Category Slug", "Created On", "Status"];
        const tableRows = [];

        fullFilteredRows.forEach((item) => {
            tableRows.push([
                item.category,
                item.categorySlug,
                item.manufacturedDate,
                item.status,
            ]);
        });

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 20,
        });

        doc.text(
            `Categories Export (${fullFilteredRows.length} items)`,
            14,
            15
        );

        doc.save("categories.pdf");
    };

    const handleExportXls = async () => {
        const data = fullFilteredRows.map((item) => ({
            Category: item.category,
            CategorySlug: item.categorySlug,
            CreatedOn: item.manufacturedDate,
            Status: item.status,
        }));

        const XLSX = await loadSpreadsheetLibrary();
        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, "Categories");
        XLSX.writeFile(workbook, "categories.xlsx");
    };

    const handleExportCurrentCsv = async () => {
        const data = paginatedRows.map((item) => ({
            Category: item.category,
            CategorySlug: item.categorySlug,
            CreatedOn: item.manufacturedDate,
            Status: item.status,
        }));

        const XLSX = await loadSpreadsheetLibrary();
        const worksheet = XLSX.utils.json_to_sheet(data);
        const csv = XLSX.utils.sheet_to_csv(worksheet);

        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", `categories_page_${currentPage}.csv`);

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    };

    const handleExportCurrentPdf = async () => {
        const { jsPDF, autoTable } = await loadPdfLibraries();
        const doc = new jsPDF();

        const tableColumn = ["Category", "Category Slug", "Created On", "Status"];
        const tableRows = [];

        paginatedRows.forEach((item) => {
            tableRows.push([
                item.category,
                item.categorySlug,
                item.manufacturedDate,
                item.status,
            ]);
        });

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 20,
        });

        doc.text(
            `Categories Export - Page ${currentPage} (${paginatedRows.length} items)`,
            14,
            15
        );

        doc.save(`categories_page_${currentPage}.pdf`);
    };

    const handleExportCurrentXls = async () => {
        const data = paginatedRows.map((item) => ({
            Category: item.category,
            CategorySlug: item.categorySlug,
            CreatedOn: item.manufacturedDate,
            Status: item.status,
        }));

        const XLSX = await loadSpreadsheetLibrary();
        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, "CategoriesPage");
        XLSX.writeFile(workbook, `categories_page_${currentPage}.xlsx`);
    };

    const handleRefresh = () => {
        setSearch("");
        setCategory("all");
        setStore("all");
        setWarehouse("all");
        setPage(1);
        setSelectedSkus([]);
        setRefreshVersion((version) => version + 1);
    };

    return {
        search,
        setSearch,
        category,
        setCategory,
        store,
        setStore,
        warehouse,
        setWarehouse,
        loading,
        filtered,
        rowsPerPage,
        setRowsPerPage,
        page,
        setPage,
        totalPages,
        currentPage,
        paginatedRows,
        pageItems,
        selectedSkus,
        setSelectedSkus,
        allSelectedOnPage,
        someSelectedOnPage,
        selectedCategory,
        viewOpen,
        setViewOpen,
        editOpen,
        setEditOpen,
        addOpen,
        setAddOpen,
        openView,
        openEdit,
        viewFields,
        formFields,
        handleEditSave,
        handleAddSave,
        handleDelete,
        deletingId,
        handleExportPdf,
        handleExportXls,
        handleExportCurrentCsv,
        handleExportCurrentPdf,
        handleExportCurrentXls,
        handleRefresh,
        startDate,
        endDate,
        setDateRange,
    };
}
