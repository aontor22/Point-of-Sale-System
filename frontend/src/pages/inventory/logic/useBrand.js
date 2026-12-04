import { hasPermission } from "@/utils/permissions";
import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import React, { useEffect, useState } from "react";


import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

import {
    getBrands,
    createBrand,
    updateBrand,
    deleteBrand,
} from "@/services/brandService";

import { appToast } from "@/components/ui/AppToast";
import { resolveAssetUrl } from "@/lib/api";

export const BRAND_VIEW_FIELDS = [
    { key: "name", label: "Brand Name" },
    { key: "createdDate", label: "Created Date" },
    { key: "status", label: "Status" },
];

const fallbackImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' rx='6' fill='%23e2e8f0'/%3E%3Ctext x='50%25' y='54%25' dominant-baseline='middle' text-anchor='middle' font-size='10' fill='%2364758b'%3EBrand%3C/text%3E%3C/svg%3E";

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

export const BRAND_FORM_FIELDS = [
    { name: "name", label: "Brand Name", type: "text", required: true },
    {
        name: "logoFile",
        label: "Brand Logo Upload",
        type: "file",
        accept: "image/*",
    },
    {
        name: "imageUrl",
        label: "Image URL (Optional)",
        type: "text",
        placeholder: "https://example.com/brand-logo.png",
    },
    { name: "createdDate", label: "Created Date", type: "date" },
    {
        name: "status",
        label: "Status",
        renderInput: StatusSelectInput,
    },
];

export function useBrand() {
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [store, setStore] = useState("all");
    const [loading, setLoading] = useState(false);

    const [rows, setRows] = useState([]);
    const [pagination, setPagination] = useState(null);

    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [refreshVersion, setRefreshVersion] = useState(0);

    const [selectedNames, setSelectedNames] = useState([]);

    const [selectedBrand, setSelectedBrand] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);

    const [dateRange, setDateRange] = useState([null, null]);
    const [startDate, endDate] = dateRange;

    const [deletingId, setDeletingId] = useState(null);

    const mapApiBrandToUi = (item) => {
        const rawImage = item.image || item.imageUrl || item.logo || "";
        const isExternalUrl = /^https?:\/\//i.test(String(rawImage || ""));

        return {
            ...item,
            sku: item.id,
            name: item.name || "",
            image: resolveAssetUrl(rawImage, fallbackImage, "brands"),
            imageUrl: isExternalUrl ? rawImage : "",
            logoFile: null,
            createdDate: item.createdAt
                ? new Date(item.createdAt).toISOString().slice(0, 10)
                : "",
            status: item.status ? "Active" : "Inactive",
        };
    };

    const normalizeBrandPayload = (data, isUpdate = false) => {
        const hasLogoFile = data.logoFile instanceof File;
        const imageUrl = data.imageUrl?.trim() || "";
        const statusValue =
            data.status === true ||
            data.status === "true" ||
            data.status === "Active";

        if (hasLogoFile) {
            const formData = new FormData();

            formData.append("name", data.name?.trim() || "");
            formData.append("status", String(statusValue));
            formData.append("logoFile", data.logoFile);

            if (imageUrl) {
                formData.append("imageUrl", imageUrl);
            }

            return formData;
        }

        const payload = {
            name: data.name?.trim(),
            status: statusValue,
        };

        if (imageUrl || !isUpdate) {
            payload.imageUrl = imageUrl;
            payload.image = imageUrl;
        }

        return payload;
    };

    const normalizeBrandName = (value) => {
        return String(value || "")
            .trim()
            .replace(/\s+/g, " ")
            .toLowerCase();
    };

    const getBrandListFromResponse = (data) => {
        return data.brands || data.items || [];
    };

    const checkDuplicateBrandName = async (brandName, excludeId = null) => {
        const cleanName = normalizeBrandName(brandName);

        if (!cleanName) return false;

        const data = await getBrands({
            page: 1,
            limit: 100,
            search: brandName.trim(),
        });

        const list = getBrandListFromResponse(data);

        return list.some((item) => {
            const existingName = normalizeBrandName(item.name);
            const existingId = item.id || item.sku;

            return existingName === cleanName && existingId !== excludeId;
        });
    };

    const fetchBrands = async ({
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

            const data = await getBrands(params);

            const apiRows = data.brands || data.items || [];
            setRows(apiRows.map(mapApiBrandToUi));
            setPagination(data.pagination || null);
        } catch (error) {
            console.error("Failed to fetch brands:", error);
            appToast.error(error.response?.data?.message || "Failed to fetch brands");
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
        fetchBrands({ searchText: debouncedSearch });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, rowsPerPage, store, debouncedSearch, refreshVersion]);

    const filtered = rows;

    const totalPages = pagination?.totalPages || 1;
    const currentPage = pagination?.page || page;
    const paginatedRows = filtered;

    const allSelectedOnPage =
        paginatedRows.length > 0 &&
        paginatedRows.every((r) => selectedNames.includes(r.name));

    const someSelectedOnPage =
        paginatedRows.some((r) => selectedNames.includes(r.name)) &&
        !allSelectedOnPage;

    const viewFields = BRAND_VIEW_FIELDS;
    const formFields = BRAND_FORM_FIELDS;

    const handleAddSave = async (newBrand) => {
        if (!hasPermission("brands.create")) { appToast.error("Permission denied"); return; }
        if (!newBrand.name?.trim()) {
            appToast.warning("Brand name is required");
            return;
        }

        try {
            const duplicateExists = await checkDuplicateBrandName(newBrand.name);

            if (duplicateExists) {
                appToast.warning("This brand already exists. Please use a different brand name.");
                return;
            }

            if (!hasPermission("brands.create")) { appToast.error("Permission denied"); return; }
            await createBrand(normalizeBrandPayload(newBrand));

            setPage(1);
            setRefreshVersion((version) => version + 1);

            appToast.success("Brand created successfully");
        } catch (error) {
            console.error("Failed to create brand:", error);
            appToast.error(error.response?.data?.message || "Failed to create brand");
        }
    };

    const handleEditSave = async (updated) => {
        if (!hasPermission("brands.update")) { appToast.error("Permission denied"); return; }
        if (!updated?.sku) return;

        if (!updated.name?.trim()) {
            appToast.warning("Brand name is required");
            return;
        }

        try {
            const duplicateExists = await checkDuplicateBrandName(
                updated.name,
                updated.sku
            );

            if (duplicateExists) {
                appToast.warning("This brand already exists. Please use a different brand name.");
                return;
            }

            if (!hasPermission("brands.update")) { appToast.error("Permission denied"); return; }
            await updateBrand(updated.sku, normalizeBrandPayload(updated, true));
            setRefreshVersion((version) => version + 1);

            appToast.info("Brand updated successfully");
        } catch (error) {
            console.error("Failed to update brand:", error);
            appToast.error(error.response?.data?.message || "Failed to update brand");
        }
    };

    const handleDelete = async (rowId, labelForConfirm = "") => {
        if (!hasPermission("brands.delete")) { appToast.error("Permission denied"); return; }
        const ok = window.confirm(
            labelForConfirm
                ? `Are you sure you want to delete "${labelForConfirm}"?`
                : "Are you sure you want to delete this item?"
        );

        if (!ok) return;

        try {
            setDeletingId(rowId);

            if (!hasPermission("brands.delete")) { appToast.error("Permission denied"); return; }
            await deleteBrand(rowId);
            setRefreshVersion((version) => version + 1);

            appToast.error("Brand deleted successfully");
        } catch (err) {
            console.error("Delete failed:", err);
            appToast.error(err.response?.data?.message || "Failed to delete brand");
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

        const tableColumn = ["Brand", "Created Date", "Status"];
        const tableRows = [];

        fullFilteredRows.forEach((item) => {
            tableRows.push([item.name, item.createdDate, item.status]);
        });

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 20,
        });

        doc.text(`Brands Export (${fullFilteredRows.length} items)`, 14, 15);
        doc.save("brands.pdf");
    };

    const handleExportXls = async () => {
        const data = fullFilteredRows.map((item) => ({
            Brand: item.name,
            CreatedDate: item.createdDate,
            Status: item.status,
        }));

        const XLSX = await loadSpreadsheetLibrary();
        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, "Brands");
        XLSX.writeFile(workbook, "brands.xlsx");
    };

    const handleExportCurrentCsv = async () => {
        const data = paginatedRows.map((item) => ({
            Brand: item.name,
            CreatedDate: item.createdDate,
            Status: item.status,
        }));

        const XLSX = await loadSpreadsheetLibrary();
        const worksheet = XLSX.utils.json_to_sheet(data);
        const csv = XLSX.utils.sheet_to_csv(worksheet);

        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", `brands_page_${currentPage}.csv`);

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    };

    const handleExportCurrentPdf = async () => {
        const { jsPDF, autoTable } = await loadPdfLibraries();
        const doc = new jsPDF();

        const tableColumn = ["Brand", "Created Date", "Status"];
        const tableRows = [];

        paginatedRows.forEach((item) => {
            tableRows.push([item.name, item.createdDate, item.status]);
        });

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 20,
        });

        doc.text(
            `Brands Export - Page ${currentPage} (${paginatedRows.length} items)`,
            14,
            15
        );

        doc.save(`brands_page_${currentPage}.pdf`);
    };

    const handleExportCurrentXls = async () => {
        const data = paginatedRows.map((item) => ({
            Brand: item.name,
            CreatedDate: item.createdDate,
            Status: item.status,
        }));

        const XLSX = await loadSpreadsheetLibrary();
        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, "BrandsPage");
        XLSX.writeFile(workbook, `brands_page_${currentPage}.xlsx`);
    };

    const handleRefresh = () => {
        setSearch("");
        setStore("all");
        setPage(1);
        setSelectedNames([]);
        setRefreshVersion((version) => version + 1);
    };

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
        totalPages,
        currentPage,
        paginatedRows,
        pageItems,

        selectedNames,
        setSelectedNames,
        allSelectedOnPage,
        someSelectedOnPage,

        selectedBrand,
        setSelectedBrand,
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
