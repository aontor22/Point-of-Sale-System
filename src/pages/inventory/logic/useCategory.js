import { useEffect, useState } from "react";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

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

export const CATEGORY_VIEW_FIELDS = [
    { key: "name", label: "Category" },
    { key: "slug", label: "Category Slug" },
    {
        key: "createdAt",
        label: "Created On",
        render: (value) => (value ? new Date(value).toLocaleDateString() : "-"),
    },
    {
        key: "status",
        label: "Status",
        render: (value) => (value ? "Active" : "Inactive"),
    },
];

export const CATEGORY_FORM_FIELDS = [
    {
        name: "name",
        label: "Category",
        type: "text",
        required: true,
    },
    {
        name: "slug",
        label: "Category Slug",
        type: "text",
        required: true,
    },
    {
        name: "status",
        label: "Status",
        renderInput: (value, setValue) => (
            <Select
                value={String(value ?? true)}
                onValueChange={(newValue) => setValue(newValue === "true")}
            >
                <SelectTrigger className="dark:bg-slate-900">
                    <SelectValue placeholder="Select status" />
                </SelectTrigger>

                <SelectContent>
                    <SelectItem value="true">Active</SelectItem>
                    <SelectItem value="false">Inactive</SelectItem>
                </SelectContent>
            </Select>
        ),
    },
];

export function useCategory() {
    const [categories, setCategories] = useState([]);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("all");
    const [loading, setLoading] = useState(false);

    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState(null);

    const [selectedIds, setSelectedIds] = useState([]);

    const [selectedCategory, setSelectedCategory] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);

    const [deletingId, setDeletingId] = useState(null);

    const [dateRange, setDateRange] = useState([null, null]);
    const [startDate, endDate] = dateRange;

    const viewFields = CATEGORY_VIEW_FIELDS;
    const formFields = CATEGORY_FORM_FIELDS;

    const normalizeCategoryPayload = (data) => {
        return {
            name: data.name?.trim(),
            slug: data.slug?.trim(),
            status: Boolean(data.status),
        };
    };

    const fetchCategories = async ({
        pageNumber = page,
        limitNumber = rowsPerPage,
        searchText = search,
        statusValue = status,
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

            setCategories(data.categories || []);
            setPagination(data.pagination || null);
        } catch (error) {
            console.error("Failed to fetch categories:", error);
            alert(error.response?.data?.message || "Failed to fetch categories");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategories();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, rowsPerPage, status]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setPage(1);
            fetchCategories({
                pageNumber: 1,
                searchText: search,
            });
        }, 500);

        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search]);

    const totalPages = pagination?.totalPages || 1;
    const currentPage = pagination?.page || page;

    const makePageList = () => {
        const pages = [];

        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i += 1) pages.push(i);
        } else {
            pages.push(1);

            const start = Math.max(2, currentPage - 1);
            const end = Math.min(totalPages - 1, currentPage + 1);

            if (start > 2) pages.push("ellipsis-start");

            for (let i = start; i <= end; i += 1) pages.push(i);

            if (end < totalPages - 1) pages.push("ellipsis-end");

            pages.push(totalPages);
        }

        return pages;
    };

    const pageItems = makePageList();

    const currentPageIds = categories.map((r) => r.id);

    const allSelectedOnPage =
        currentPageIds.length > 0 &&
        currentPageIds.every((id) => selectedIds.includes(id));

    const someSelectedOnPage =
        currentPageIds.some((id) => selectedIds.includes(id)) &&
        !allSelectedOnPage;

    const handleToggleAllOnPage = (checked) => {
        if (checked) {
            setSelectedIds((prev) =>
                Array.from(new Set([...prev, ...currentPageIds]))
            );
        } else {
            const pageSet = new Set(currentPageIds);
            setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
        }
    };

    const handleToggleRow = (id, checked) => {
        setSelectedIds((prev) => {
            if (checked) {
                if (prev.includes(id)) return prev;
                return [...prev, id];
            }

            return prev.filter((item) => item !== id);
        });
    };

    const handleAddSave = async (formData) => {
        if (!formData.name?.trim()) {
            alert("Category name is required");
            return;
        }

        if (!formData.slug?.trim()) {
            alert("Category slug is required");
            return;
        }

        try {
            await createCategory(normalizeCategoryPayload(formData));
            setPage(1);
            await fetchCategories({ pageNumber: 1 });
            alert("Category created successfully");
        } catch (error) {
            console.error("Failed to create category:", error);
            alert(error.response?.data?.message || "Failed to create category");
        }
    };

    const handleEditSave = async (formData) => {
        if (!selectedCategory?.id) return;

        if (!formData.name?.trim()) {
            alert("Category name is required");
            return;
        }

        if (!formData.slug?.trim()) {
            alert("Category slug is required");
            return;
        }

        try {
            await updateCategory(
                selectedCategory.id,
                normalizeCategoryPayload(formData)
            );

            await fetchCategories();
            alert("Category updated successfully");
        } catch (error) {
            console.error("Failed to update category:", error);
            alert(error.response?.data?.message || "Failed to update category");
        }
    };

    const handleDelete = async (id, name) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${name}"?`
        );

        if (!confirmed) return;

        try {
            setDeletingId(id);
            await deleteCategory(id);
            await fetchCategories();
            alert("Category deleted successfully");
        } catch (error) {
            console.error("Failed to delete category:", error);
            alert(error.response?.data?.message || "Failed to delete category");
        } finally {
            setDeletingId(null);
        }
    };

    const exportRows = categories;

    const handleExportPdf = () => {
        const doc = new jsPDF();

        const tableColumn = ["Category", "Category Slug", "Created On", "Status"];
        const tableRows = [];

        exportRows.forEach((item) => {
            tableRows.push([
                item.name || "-",
                item.slug || "-",
                item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "-",
                item.status ? "Active" : "Inactive",
            ]);
        });

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 20,
        });

        doc.text(`Categories Export (${exportRows.length} items)`, 14, 15);
        doc.save("categories.pdf");
    };

    const handleExportXls = () => {
        const data = exportRows.map((item) => ({
            Category: item.name || "-",
            CategorySlug: item.slug || "-",
            CreatedOn: item.createdAt
                ? new Date(item.createdAt).toLocaleDateString()
                : "-",
            Status: item.status ? "Active" : "Inactive",
        }));

        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, "Categories");
        XLSX.writeFile(workbook, "categories.xlsx");
    };

    const handleExportCurrentCsv = () => {
        const data = exportRows.map((item) => ({
            Category: item.name || "-",
            CategorySlug: item.slug || "-",
            CreatedOn: item.createdAt
                ? new Date(item.createdAt).toLocaleDateString()
                : "-",
            Status: item.status ? "Active" : "Inactive",
        }));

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

    const handleExportCurrentPdf = () => {
        const doc = new jsPDF();

        const tableColumn = ["Category", "Category Slug", "Created On", "Status"];
        const tableRows = [];

        exportRows.forEach((item) => {
            tableRows.push([
                item.name || "-",
                item.slug || "-",
                item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "-",
                item.status ? "Active" : "Inactive",
            ]);
        });

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 20,
        });

        doc.text(
            `Categories Export - Page ${currentPage} (${exportRows.length} items)`,
            14,
            15
        );

        doc.save(`categories_page_${currentPage}.pdf`);
    };

    const handleExportCurrentXls = () => {
        const data = exportRows.map((item) => ({
            Category: item.name || "-",
            CategorySlug: item.slug || "-",
            CreatedOn: item.createdAt
                ? new Date(item.createdAt).toLocaleDateString()
                : "-",
            Status: item.status ? "Active" : "Inactive",
        }));

        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, "CategoriesPage");
        XLSX.writeFile(workbook, `categories_page_${currentPage}.xlsx`);
    };

    const handleRefresh = () => {
        setSearch("");
        setStatus("all");
        setPage(1);
        setSelectedIds([]);
        fetchCategories({
            pageNumber: 1,
            searchText: "",
            statusValue: "all",
        });
    };

    return {
        search,
        setSearch,
        status,
        setStatus,
        loading,
        categories,

        rowsPerPage,
        setRowsPerPage,
        page,
        setPage,
        totalPages,
        currentPage,
        pageItems,

        selectedIds,
        setSelectedIds,
        allSelectedOnPage,
        someSelectedOnPage,
        handleToggleAllOnPage,
        handleToggleRow,

        selectedCategory,
        setSelectedCategory,
        viewOpen,
        setViewOpen,
        editOpen,
        setEditOpen,
        addOpen,
        setAddOpen,
        viewFields,
        formFields,
        handleAddSave,
        handleEditSave,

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