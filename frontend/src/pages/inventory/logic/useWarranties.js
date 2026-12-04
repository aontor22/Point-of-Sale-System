import { hasPermission } from "@/utils/permissions";
import React, { useEffect, useState } from "react";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

import {
    getWarranties,
    createWarranty,
    updateWarranty,
    deleteWarranty,
} from "@/services/warrantyService";

import { appToast } from "@/components/ui/AppToast";

export const WARRANTY_VIEW_FIELDS = [
    { key: "name", label: "Warranty Name" },
    { key: "description", label: "Description" },
    { key: "durationValue", label: "Duration Value" },
    { key: "durationUnit", label: "Duration Unit" },
    { key: "status", label: "Status" },
];

const StatusSelectInput = (value, setValue) => {
    const selectedValue =
        value === false ||
        value === "false" ||
        value === "Inactive" ||
        value === "INACTIVE"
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

const DurationUnitSelectInput = (value, setValue) => {
    const selectedValue = value || "Month";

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
                placeholder: "Select duration unit",
            })
        ),
        React.createElement(
            SelectContent,
            null,
            React.createElement(SelectItem, { value: "Day" }, "Day"),
            React.createElement(SelectItem, { value: "Month" }, "Month"),
            React.createElement(SelectItem, { value: "Year" }, "Year")
        )
    );
};

export const WARRANTY_FORM_FIELDS = [
    { name: "name", label: "Warranty Name", type: "text", required: true },
    { name: "description", label: "Description", type: "text" },
    { name: "durationValue", label: "Duration Value", type: "number" },
    {
        name: "durationUnit",
        label: "Duration Unit",
        renderInput: DurationUnitSelectInput,
    },
    {
        name: "status",
        label: "Status",
        renderInput: StatusSelectInput,
    },
];

export function useWarranties() {
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [category, setCategory] = useState("all");
    const [store, setStore] = useState("all");
    const [loading, setLoading] = useState(false);

    const [dateRange, setDateRange] = useState([null, null]);
    const [startDate, endDate] = dateRange;

    const [rows, setRows] = useState([]);
    const [pagination, setPagination] = useState(null);

    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [refreshVersion, setRefreshVersion] = useState(0);

    const [selectedIds, setSelectedIds] = useState([]);

    const [selectedWarranty, setSelectedWarranty] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);

    const [deletingId, setDeletingId] = useState(null);

    const getStatusLabel = (statusValue) => {
        if (
            statusValue === false ||
            statusValue === "false" ||
            statusValue === "Inactive" ||
            statusValue === "INACTIVE"
        ) {
            return "Inactive";
        }

        return "Active";
    };

    const makeWarrantyDuplicateKey = (name, durationValue, durationUnit) => {
        return `${String(name || "")
            .trim()
            .toLowerCase()}__${String(durationValue || "")
            .trim()}__${String(durationUnit || "")
            .trim()
            .toLowerCase()}`;
    };

    const removeDuplicateWarranties = (warrantyRows = []) => {
        const seen = new Set();

        return warrantyRows.filter((warranty) => {
            const key = makeWarrantyDuplicateKey(
                warranty.name,
                warranty.durationValue,
                warranty.durationUnit
            );

            if (!warranty.name) {
                return true;
            }

            if (seen.has(key)) {
                return false;
            }

            seen.add(key);
            return true;
        });
    };

    const isDuplicateWarranty = (warrantyData, ignoreId = null) => {
        const newKey = makeWarrantyDuplicateKey(
            warrantyData.name,
            warrantyData.durationValue,
            warrantyData.durationUnit
        );

        return rows.some((warranty) => {
            if (ignoreId && warranty.id === ignoreId) return false;

            const existingKey = makeWarrantyDuplicateKey(
                warranty.name,
                warranty.durationValue,
                warranty.durationUnit
            );

            return existingKey === newKey;
        });
    };

    const mapApiWarrantyToUi = (item) => {
        let durationValue = item.durationValue ?? 0;
        let durationUnit = item.durationUnit || "Month";

        if (item.duration && typeof item.duration === "string") {
            const parts = item.duration.trim().split(" ");
            durationValue = Number(parts[0] || 0);
            durationUnit = parts[1] || "Month";
        }

        return {
            ...item,
            id: item.id,
            sku: item.id,
            name: item.name || "",
            description: item.description || "-",
            durationValue,
            durationUnit,
            duration: item.duration || `${durationValue} ${durationUnit}`,
            status: getStatusLabel(item.status),
        };
    };

    const normalizeWarrantyPayload = (data) => {
        const durationValue = Number(data.durationValue || 0);
        const durationUnit = data.durationUnit || "Month";

        return {
            name: data.name?.trim(),
            description: data.description?.trim() || "",
            duration: `${durationValue} ${durationUnit}`,
            durationValue,
            durationUnit,
            status:
                data.status === true ||
                data.status === "true" ||
                data.status === "Active",
        };
    };

    const fetchWarranties = async ({
        pageNumber = page,
        limitNumber = rowsPerPage,
        searchText = search,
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

            if (statusValue === "Active") {
                params.status = "true";
            }

            if (statusValue === "Inactive") {
                params.status = "false";
            }

            const data = await getWarranties(params);

            const apiRows = data.warranties || data.items || [];
            const mappedRows = apiRows.map(mapApiWarrantyToUi);
            const uniqueRows = removeDuplicateWarranties(mappedRows);

            setRows(uniqueRows);
            setPagination(data.pagination || null);
        } catch (error) {
            console.error("Failed to fetch warranties:", error);
            appToast.error(error.response?.data?.message || "Failed to fetch warranties");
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
        fetchWarranties({ searchText: debouncedSearch });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, rowsPerPage, store, debouncedSearch, refreshVersion]);

    const filtered = rows;

    const totalPages = pagination?.totalPages || 1;
    const currentPage = pagination?.page || page;

    const paginatedRows = filtered;

    const allSelectedOnPage =
        paginatedRows.length > 0 &&
        paginatedRows.every((r) => selectedIds.includes(r.id));

    const someSelectedOnPage =
        paginatedRows.some((r) => selectedIds.includes(r.id)) &&
        !allSelectedOnPage;

    const viewFields = WARRANTY_VIEW_FIELDS;
    const formFields = WARRANTY_FORM_FIELDS;

    const handleAddSave = async (newWarranty) => {
        if (!hasPermission("warranties.create")) { appToast.error("Permission denied"); return; }
        if (!newWarranty.name?.trim()) {
            appToast.warning("Warranty name is required");
            return;
        }

        if (isDuplicateWarranty(newWarranty)) {
            appToast.warning("This warranty already exists. Please use a different warranty name or duration.");
            return;
        }

        try {
            if (!hasPermission("warranties.create")) { appToast.error("Permission denied"); return; }
            await createWarranty(normalizeWarrantyPayload(newWarranty));

            setPage(1);
            setRefreshVersion((version) => version + 1);

            appToast.success("Warranty created successfully");
        } catch (error) {
            console.error("Failed to create warranty:", error);
            appToast.error(error.response?.data?.message || "Failed to create warranty");
        }
    };

    const handleEditSave = async (updated) => {
        if (!hasPermission("warranties.update")) { appToast.error("Permission denied"); return; }
        if (!updated?.id) return;

        if (!updated.name?.trim()) {
            appToast.warning("Warranty name is required");
            return;
        }

        if (isDuplicateWarranty(updated, updated.id)) {
            appToast.warning("This warranty already exists. Please use a different warranty name or duration.");
            return;
        }

        try {
            if (!hasPermission("warranties.update")) { appToast.error("Permission denied"); return; }
            await updateWarranty(updated.id, normalizeWarrantyPayload(updated));
            setRefreshVersion((version) => version + 1);

            appToast.info("Warranty updated successfully");
        } catch (error) {
            console.error("Failed to update warranty:", error);
            appToast.error(error.response?.data?.message || "Failed to update warranty");
        }
    };

    const handleDelete = async (rowId, labelForConfirm = "") => {
        if (!hasPermission("warranties.delete")) { appToast.error("Permission denied"); return; }
        const ok = window.confirm(
            labelForConfirm
                ? `Are you sure you want to delete "${labelForConfirm}"?`
                : "Are you sure you want to delete this item?"
        );

        if (!ok) return;

        try {
            setDeletingId(rowId);

            if (!hasPermission("warranties.delete")) { appToast.error("Permission denied"); return; }
            await deleteWarranty(rowId);
            setRefreshVersion((version) => version + 1);

            appToast.error("Warranty deleted successfully");
        } catch (err) {
            console.error("Delete failed:", err);
            appToast.error(err.response?.data?.message || "Failed to delete warranty");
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

        rowsPerPage,
        setRowsPerPage,
        page,
        setPage,
        currentPage,
        totalPages,
        pageItems,
        paginatedRows,

        selectedIds,
        setSelectedIds,
        allSelectedOnPage,
        someSelectedOnPage,

        selectedWarranty,
        setSelectedWarranty,
        viewOpen,
        setViewOpen,
        editOpen,
        setEditOpen,
        addOpen,
        setAddOpen,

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
