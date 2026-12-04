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
    getUnits,
    createUnit,
    updateUnit,
    deleteUnit,
} from "@/services/unitService";

import { appToast } from "@/components/ui/AppToast";

export const UNITS_VIEW_FIELDS = [
    { key: "unitName", label: "Unit" },
    { key: "unitShortName", label: "Short Name" },
    { key: "qty", label: "Number of Products" },
    { key: "manufacturedDate", label: "Created Date" },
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

export const UNITS_FORM_FIELDS = [
    { name: "unitName", label: "Unit Name", type: "text", required: true },
    {
        name: "unitShortName",
        label: "Unit Short Name",
        type: "text",
        required: true,
    },
    { name: "qty", label: "Number of Products", type: "number" },
    { name: "manufacturedDate", label: "Created Date", type: "date" },
    {
        name: "status",
        label: "Status",
        renderInput: StatusSelectInput,
    },
];

export function useUnits() {
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [store, setStore] = useState("all");
    const [loading, setLoading] = useState(false);

    const [dateRange, setDateRange] = useState([null, null]);
    const [startDate, endDate] = dateRange;

    const [rows, setRows] = useState([]);
    const [pagination, setPagination] = useState(null);

    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [refreshVersion, setRefreshVersion] = useState(0);

    const [selectedSkus, setSelectedSkus] = useState([]);

    const [selectedUnit, setSelectedUnit] = useState(null);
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

    const makeUnitDuplicateKey = (unitName, unitShortName) => {
        return `${String(unitName || "")
            .trim()
            .toLowerCase()}__${String(unitShortName || "")
            .trim()
            .toLowerCase()}`;
    };

    const removeDuplicateUnits = (unitRows = []) => {
        const seen = new Set();

        return unitRows.filter((unit) => {
            const key = makeUnitDuplicateKey(unit.unitName, unit.unitShortName);

            if (!unit.unitName || !unit.unitShortName) {
                return true;
            }

            if (seen.has(key)) {
                return false;
            }

            seen.add(key);
            return true;
        });
    };

    const isDuplicateUnit = (unitData, ignoreId = null) => {
        const newKey = makeUnitDuplicateKey(
            unitData.unitName,
            unitData.unitShortName
        );

        return rows.some((unit) => {
            if (ignoreId && unit.sku === ignoreId) return false;

            const existingKey = makeUnitDuplicateKey(
                unit.unitName,
                unit.unitShortName
            );

            return existingKey === newKey;
        });
    };

    const mapApiUnitToUi = (item) => {
        return {
            ...item,

            sku: item.id,
            unitName: item.name || item.unitName || "",
            unitShortName:
                item.shortName ||
                item.unitShortName ||
                item.unit ||
                "",
            unit:
                item.shortName ||
                item.unitShortName ||
                item.unit ||
                "",
            qty:
                item.productCount ??
                item.productsCount ??
                item.qty ??
                item._count?.products ??
                0,
            manufacturedDate: item.createdAt
                ? new Date(item.createdAt).toISOString().slice(0, 10)
                : "",
            status: getStatusLabel(item.status),
        };
    };

    const normalizeUnitPayload = (data) => {
        return {
            name: data.unitName?.trim(),
            shortName: data.unitShortName?.trim(),
            qty: Number(data.qty ?? 0),
            status:
                data.status === true ||
                data.status === "true" ||
                data.status === "Active",
        };
    };

    const fetchUnits = async ({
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

            const data = await getUnits(params);

            const apiRows = data.units || data.items || [];
            const mappedRows = apiRows.map(mapApiUnitToUi);
            const uniqueRows = removeDuplicateUnits(mappedRows);

            setRows(uniqueRows);
            setPagination(data.pagination || null);
        } catch (error) {
            console.error("Failed to fetch units:", error);
            appToast.error(error.response?.data?.message || "Failed to fetch units");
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
        fetchUnits({ searchText: debouncedSearch });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, rowsPerPage, store, debouncedSearch, refreshVersion]);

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

    const viewFields = UNITS_VIEW_FIELDS;
    const formFields = UNITS_FORM_FIELDS;

    const handleAddSave = async (newUnit) => {
        if (!hasPermission("units.create")) { appToast.error("Permission denied"); return; }
        if (!newUnit.unitName?.trim()) {
            appToast.warning("Unit name is required");
            return;
        }

        if (!newUnit.unitShortName?.trim()) {
            appToast.warning("Unit short name is required");
            return;
        }

        if (isDuplicateUnit(newUnit)) {
            appToast.warning("This unit already exists. Please use a different unit name or short name.");
            return;
        }

        try {
            if (!hasPermission("units.create")) { appToast.error("Permission denied"); return; }
            await createUnit(normalizeUnitPayload(newUnit));

            appToast.success("Unit created successfully");

            setPage(1);
            setRefreshVersion((version) => version + 1);
        } catch (error) {
            console.error("Failed to create unit:", error);
            appToast.error(error.response?.data?.message || "Failed to create unit");
        }
    };

    const handleEditSave = async (updated) => {
        if (!hasPermission("units.update")) { appToast.error("Permission denied"); return; }
        if (!updated?.sku) return;

        if (!updated.unitName?.trim()) {
            appToast.warning("Unit name is required");
            return;
        }

        if (!updated.unitShortName?.trim()) {
            appToast.warning("Unit short name is required");
            return;
        }

        if (isDuplicateUnit(updated, updated.sku)) {
            appToast.warning("This unit already exists. Please use a different unit name or short name.");
            return;
        }

        try {
            if (!hasPermission("units.update")) { appToast.error("Permission denied"); return; }
            await updateUnit(updated.sku, normalizeUnitPayload(updated));

            appToast.info("Unit updated successfully");
            setRefreshVersion((version) => version + 1);
        } catch (error) {
            console.error("Failed to update unit:", error);
            appToast.error(error.response?.data?.message || "Failed to update unit");
        }
    };

    const handleDelete = async (rowId, labelForConfirm = "") => {
        if (!hasPermission("units.delete")) { appToast.error("Permission denied"); return; }
        const ok = window.confirm(
            labelForConfirm
                ? `Are you sure you want to delete "${labelForConfirm}"?`
                : "Are you sure you want to delete this item?"
        );

        if (!ok) return;

        try {
            setDeletingId(rowId);

            if (!hasPermission("units.delete")) { appToast.error("Permission denied"); return; }
            await deleteUnit(rowId);

            appToast.error("Unit deleted successfully");
            setRefreshVersion((version) => version + 1);
        } catch (err) {
            console.error("Delete failed:", err);
            appToast.error(err.response?.data?.message || "Failed to delete unit");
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

        selectedSkus,
        setSelectedSkus,
        allSelectedOnPage,
        someSelectedOnPage,

        selectedUnit,
        setSelectedUnit,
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
