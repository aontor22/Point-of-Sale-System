import { hasPermission } from "@/utils/permissions";
import React, { useEffect, useState } from "react";

import { useEntityModals } from "@/hooks/useEntityModals";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";


import {
    getSubCategories,
    getSubCategoryOptions,
    createSubCategory,
    updateSubCategory,
    deleteSubCategory,
} from "@/services/subCategoryService";

import { appToast } from "@/components/ui/AppToast";
import { resolveAssetUrl } from "@/lib/api";

export const SUBCATEGORY_VIEW_FIELDS = [
    { key: "subCategory", label: "Sub Category" },
    { key: "category", label: "Category" },
    { key: "categoryCode", label: "Category Code" },
    { key: "description", label: "Description" },
    { key: "status", label: "Status" },
];

export const SUBCATEGORY_FORM_FIELDS = [
    {
        name: "subCategory",
        label: "Sub Category",
        type: "text",
        required: true,
    },
    { name: "categoryId", label: "Category", type: "text", required: true },
    { name: "categoryCode", label: "Category Code", type: "text" },
    { name: "description", label: "Description", type: "text" },
    { name: "image", label: "Sub Category Image", type: "file", accept: "image/*" },
    { name: "status", label: "Status", type: "text" },
];

const fallbackImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='%23e2e8f0'/%3E%3C/svg%3E";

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
            React.createElement(SelectItem, { value: "Active" }, "Active"),
            React.createElement(SelectItem, { value: "Inactive" }, "Inactive")
        )
    );
};

export function useSubCategory() {
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [category, setCategory] = useState("all");
    const [store, setStore] = useState("all");
    const [loading, setLoading] = useState(false);

    const [dateRange, setDateRange] = useState([null, null]);
    const [startDate, endDate] = dateRange;

    const [rows, setRows] = useState([]);
    const [categoryOptions, setCategoryOptions] = useState([]);

    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [refreshVersion, setRefreshVersion] = useState(0);
    const [pagination, setPagination] = useState(null);

    const [selectedSkus, setSelectedSkus] = useState([]);
    const [deletingId, setDeletingId] = useState(null);
    const [addOpen, setAddOpen] = useState(false);

    const mapApiSubCategoryToUi = (item) => {
        const categoryData = item.category || item.Category || {};

        return {
            ...item,
            sku: item.id,
            subCategory: item.name || item.subCategory || "",
            category: categoryData.name || item.categoryName || item.category || "",
            categoryId: item.categoryId || categoryData.id || "",
            categoryCode:
                categoryData.slug ||
                categoryData.code ||
                item.categoryCode ||
                item.categorySlug ||
                "-",
            description: item.description || "-",
            status: item.status ? "Active" : "Inactive",
            image: resolveAssetUrl(item.image || item.imageUrl || "", fallbackImage, "sub-categories"),
        };
    };

    const normalizeSubCategoryPayload = (data) => {
        const payload = {
            name: data.subCategory?.trim(),
            categoryId: data.categoryId,
            description: data.description?.trim() || "",
            status:
                data.status === true ||
                data.status === "true" ||
                data.status === "Active",
        };

        if (data.image instanceof File) {
            const formData = new FormData();

            Object.entries(payload).forEach(([key, value]) => {
                formData.append(key, value);
            });

            formData.append("image", data.image);

            return formData;
        }

        return payload;
    };

    const fetchCategoryOptions = async () => {
        try {
            const data = await getSubCategoryOptions();

            setCategoryOptions(data.categories || []);
        } catch (error) {
            console.error("Failed to fetch category options:", error);
        }
    };

    const fetchSubCategories = async ({
        pageNumber = page,
        limitNumber = rowsPerPage,
        searchText = search,
        categoryValue = category,
        statusValue = store,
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

            if (categoryValue !== "all") {
                params.categoryId = categoryValue;
            }

            if (statusValue === "Active") {
                params.status = "true";
            }

            if (statusValue === "Inactive") {
                params.status = "false";
            }

            const data = await getSubCategories(params);

            const apiRows =
                data.subCategories ||
                data.subcategories ||
                data.items ||
                [];

            setRows(apiRows.map(mapApiSubCategoryToUi));
            setPagination(data.pagination || null);
        } catch (error) {
            console.error("Failed to fetch sub categories:", error);
            appToast.error(error.response?.data?.message || "Failed to fetch sub categories");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategoryOptions();
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search.trim());
            setPage(1);
        }, 500);

        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        fetchSubCategories({ searchText: debouncedSearch });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, rowsPerPage, category, store, debouncedSearch, refreshVersion]);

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
        selectedItem: selectedSubCategory,
        viewOpen,
        setViewOpen,
        editOpen,
        setEditOpen,
        openView,
        openEdit,
    } = useEntityModals();

    const CategorySelectInput = (value, setValue) => {
        return React.createElement(
            Select,
            {
                value: value || "",
                onValueChange: setValue,
            },
            React.createElement(
                SelectTrigger,
                { className: "dark:bg-slate-900" },
                React.createElement(SelectValue, {
                    placeholder: "Select category",
                })
            ),
            React.createElement(
                SelectContent,
                null,
                categoryOptions.map((item) =>
                    React.createElement(
                        SelectItem,
                        {
                            key: item.id,
                            value: item.id,
                        },
                        item.name
                    )
                )
            )
        );
    };

    const viewFields = SUBCATEGORY_VIEW_FIELDS;

    const formFields = [
        {
            name: "subCategory",
            label: "Sub Category",
            type: "text",
            required: true,
        },
        {
            name: "categoryId",
            label: "Category",
            required: true,
            renderInput: CategorySelectInput,
        },
        {
            name: "categoryCode",
            label: "Category Code",
            type: "text",
        },
        {
            name: "description",
            label: "Description",
            type: "text",
        },
        {
            name: "image",
            label: "Sub Category Image",
            type: "file",
            accept: "image/*",
        },
        {
            name: "status",
            label: "Status",
            renderInput: StatusSelectInput,
        },
    ];

    const handleAddSave = async (newSubCategory) => {
        if (!hasPermission("subCategories.create")) { appToast.error("Permission denied"); return; }
        if (!newSubCategory.subCategory?.trim()) {
            appToast.warning("Sub category name is required");
            return;
        }

        if (!newSubCategory.categoryId) {
            appToast.warning("Category is required");
            return;
        }

        try {
            if (!hasPermission("subCategories.create")) { appToast.error("Permission denied"); return; }
            await createSubCategory(normalizeSubCategoryPayload(newSubCategory));

            setPage(1);
            setRefreshVersion((version) => version + 1);

            appToast.success("Sub category created successfully");
        } catch (error) {
            console.error("Failed to create sub category:", error);
            appToast.error(error.response?.data?.message || "Failed to create sub category");
        }
    };

    const handleEditSave = async (updated) => {
        if (!hasPermission("subCategories.update")) { appToast.error("Permission denied"); return; }
        if (!updated?.sku) return;

        if (!updated.subCategory?.trim()) {
            appToast.warning("Sub category name is required");
            return;
        }

        if (!updated.categoryId) {
            appToast.warning("Category is required");
            return;
        }

        try {
            if (!hasPermission("subCategories.update")) { appToast.error("Permission denied"); return; }
            await updateSubCategory(updated.sku, normalizeSubCategoryPayload(updated));
            setRefreshVersion((version) => version + 1);

            appToast.info("Sub category updated successfully");
        } catch (error) {
            console.error("Failed to update sub category:", error);
            appToast.error(error.response?.data?.message || "Failed to update sub category");
        }
    };

    const handleDelete = async (rowId, labelForConfirm = "") => {
        if (!hasPermission("subCategories.delete")) { appToast.error("Permission denied"); return; }
        const ok = window.confirm(
            labelForConfirm
                ? `Are you sure you want to delete "${labelForConfirm}"?`
                : "Are you sure you want to delete this item?"
        );

        if (!ok) return;

        try {
            setDeletingId(rowId);

            if (!hasPermission("subCategories.delete")) { appToast.error("Permission denied"); return; }
            await deleteSubCategory(rowId);
            setRefreshVersion((version) => version + 1);

            appToast.error("Sub category deleted successfully");
        } catch (err) {
            console.error("Delete failed:", err);
            appToast.error(err.response?.data?.message || "Failed to delete sub category");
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

    return {
        search,
        setSearch,
        category,
        setCategory,
        store,
        setStore,
        loading,
        filtered,
        categoryOptions,
        rowsPerPage,
        setRowsPerPage,
        currentPage,
        totalPages,
        pageItems,
        setPage,
        paginatedRows,
        selectedSkus,
        setSelectedSkus,
        allSelectedOnPage,
        someSelectedOnPage,
        selectedSubCategory,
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
        startDate,
        endDate,
        setDateRange,
    };
}
