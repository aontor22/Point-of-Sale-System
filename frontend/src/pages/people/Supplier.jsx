import React, { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";

import {
    Loader2,
    ArrowUpDown,
    Search,
    Dot,
    PlusCircle,
    MoreHorizontal,
    Eye,
    Edit,
    Trash2,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ProductsHeader from "@/components/ui/ProductHeader";
import ButtonComponent from "@/components/ui/ChangeButton";
import ExportsButtons from "@/components/ui/ExportsButtons";

import DynamicViewModal from "@/components/common/DynamicViewModal";
import DynamicFormModal from "@/components/common/DynamicFormModal";
import { resolveAssetUrl } from "@/lib/api";

import { appToast } from "@/components/ui/AppToast";
import {
    getSuppliers,
    createSupplier,
    updateSupplier,
    deleteSupplier,
} from "@/services/supplierService";

import { hasPermission } from "@/utils/permissions";

export default function SupplierPage() {
    const canCreate = hasPermission("suppliers.create");
    const canUpdate = hasPermission("suppliers.update");
    const canDelete = hasPermission("suppliers.delete");
    const [suppliers, setSuppliers] = useState([]);
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [status, setStatus] = useState("all");
    const [loading, setLoading] = useState(false);

    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [refreshVersion, setRefreshVersion] = useState(0);
    const [pagination, setPagination] = useState(null);

    const [isInventoryReportVisible] = useState(true);
    const [selectedIds, setSelectedIds] = useState([]);

    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    const getSupplierCode = (supplier) => {
        return supplier?.supplierNo || supplier?.code || supplier?.suCode || "-";
    };

    const getInitials = (name = "", fallback = "") => {
        const initials = String(name || "")
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .map((word) => word[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();

        return initials || fallback;
    };

    const getImageValue = (item) => item?.image || item?.imageUrl || item?.photo || "";

    const resolvePeopleImage = (item, folder) =>
        resolveAssetUrl(getImageValue(item), "", folder);

    const renderPeopleImage = (item, fallback, folder) => {
        const imageSrc = resolvePeopleImage(item, folder);

        return (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-slate-100 text-xs font-semibold uppercase text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                {imageSrc ? (
                    <img
                        src={imageSrc}
                        alt={item?.name || fallback}
                        className="h-full w-full object-cover"
                        loading="lazy"
                        onError={(event) => {
                            event.currentTarget.style.display = "none";
                            event.currentTarget.parentElement.textContent = getInitials(
                                item?.name,
                                fallback
                            );
                        }}
                    />
                ) : (
                    getInitials(item?.name, fallback)
                )}
            </div>
        );
    };

    const appendPayloadValue = (formData, key, value) => {
        if (value === undefined || value === null) {
            formData.append(key, "");
            return;
        }

        formData.append(key, String(value));
    };

    const buildImagePayload = (data, values) => {
        const imageFile =
            typeof File !== "undefined" && data.image instanceof File
                ? data.image
                : null;
        const imageValue =
            typeof data.imageUrl === "string" && data.imageUrl.trim()
                ? data.imageUrl.trim()
                : typeof data.image === "string"
                    ? data.image.trim()
                    : "";

        if (!imageFile) {
            return {
                ...values,
                image: imageValue || null,
            };
        }

        const formData = new FormData();

        Object.entries(values).forEach(([key, value]) => {
            appendPayloadValue(formData, key, value);
        });

        appendPayloadValue(formData, "imageUrl", imageValue);
        formData.append("image", imageFile);

        return formData;
    };


    const viewFields = [
        {
            key: "supplierNo",
            label: "Code",
            render: (_value, data) => getSupplierCode(data),
        },
        { key: "name", label: "Supplier Name" },
        {
            key: "image",
            label: "Image URL",
            render: (value) => (value ? "Image available" : "-"),
        },
        { key: "email", label: "Email" },
        { key: "phone", label: "Phone" },
        { key: "country", label: "Country" },
        { key: "address", label: "Address" },
        { key: "openingBalance", label: "Opening Balance", render: (value) => Number(value || 0).toFixed(2) },
        { key: "creditLimit", label: "Credit Limit", render: (value) => value === null || value === undefined || value === "" ? "Unlimited" : Number(value).toFixed(2) },
        { key: "paymentTermsDays", label: "Payment Terms", render: (value) => `${Number(value || 0)} day(s)` },
        {
            key: "status",
            label: "Status",
            render: (value) => (value ? "Active" : "Inactive"),
        },
        {
            key: "createdAt",
            label: "Created At",
            render: (value) => (value ? new Date(value).toLocaleString() : "-"),
        },
    ];

    const formFields = [
        {
            name: "name",
            label: "Supplier Name",
            required: true,
        },
        {
            name: "email",
            label: "Email",
            type: "email",
        },
        {
            name: "phone",
            label: "Phone",
        },
        {
            name: "country",
            label: "Country",
        },
        {
            name: "address",
            label: "Address",
        },
        {
            name: "openingBalance",
            label: "Opening Balance (negative = advance)",
            type: "number",
            step: "0.01",
        },
        {
            name: "creditLimit",
            label: "Credit Limit (blank = unlimited)",
            type: "number",
            step: "0.01",
            min: "0",
        },
        {
            name: "paymentTermsDays",
            label: "Payment Terms (Days)",
            type: "number",
            min: "0",
            step: "1",
        },
        {
            name: "image",
            label: "Image Upload",
            type: "file",
            accept: "image/*",
        },
        {
            name: "imageUrl",
            label: "Image URL (Optional)",
            placeholder: "Paste image URL or upload an image",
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

    const normalizeSupplierPayload = (data) =>
        buildImagePayload(data, {
            name: data.name?.trim(),
            email: data.email?.trim() || null,
            phone: data.phone?.trim() || null,
            country: data.country?.trim() || null,
            address: data.address?.trim() || null,
            openingBalance: Number(data.openingBalance || 0),
            creditLimit: data.creditLimit === "" || data.creditLimit === null || data.creditLimit === undefined ? null : Number(data.creditLimit),
            paymentTermsDays: Number(data.paymentTermsDays || 0),
            status: Boolean(data.status),
        });

    const fetchSuppliers = async ({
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

            const data = await getSuppliers(params);

            setSuppliers(data.suppliers || []);
            setPagination(data.pagination || null);
        } catch (error) {
            console.error("Failed to fetch suppliers:", error);
            appToast.error(error.response?.data?.message || "Failed to fetch suppliers");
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
        fetchSuppliers({ searchText: debouncedSearch });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, rowsPerPage, status, debouncedSearch, refreshVersion]);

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

    const currentPageIds = suppliers.map((r) => r.id);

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
        if (!hasPermission("suppliers.create")) {
            appToast.error("You do not have permission to perform this action");
            return;
        }
        if (!formData.name?.trim()) {
            appToast.error("Supplier name is required");
            return;
        }

        try {
            await createSupplier(normalizeSupplierPayload(formData));
            setPage(1);
            setRefreshVersion((version) => version + 1);
            appToast.error("Supplier created successfully");
        } catch (error) {
            console.error("Failed to create supplier:", error);
            appToast.error(error.response?.data?.message || "Failed to create supplier");
        }
    };

    const handleEditSave = async (formData) => {
        if (!hasPermission("suppliers.update")) {
            appToast.error("You do not have permission to perform this action");
            return;
        }
        if (!selectedSupplier?.id) return;

        if (!formData.name?.trim()) {
            appToast.error("Supplier name is required");
            return;
        }

        try {
            await updateSupplier(
                selectedSupplier.id,
                normalizeSupplierPayload(formData)
            );

            setRefreshVersion((version) => version + 1);
            appToast.error("Supplier updated successfully");
        } catch (error) {
            console.error("Failed to update supplier:", error);
            appToast.error(error.response?.data?.message || "Failed to update supplier");
        }
    };

    const handleDelete = async (id, name) => {
        if (!hasPermission("suppliers.delete")) {
            appToast.error("You do not have permission to perform this action");
            return;
        }
        const confirmed = window.confirm(
            `Are you sure you want to delete "${name}"?`
        );

        if (!confirmed || !hasPermission("suppliers.delete")) return;

        try {
            setDeletingId(id);
            await deleteSupplier(id);
            setRefreshVersion((version) => version + 1);
            appToast.error("Supplier deleted successfully");
        } catch (error) {
            console.error("Failed to delete supplier:", error);
            appToast.error(error.response?.data?.message || "Failed to delete supplier");
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <div className="space-y-4">
            <ProductsDate />

            <div className="flex">
                <ProductsHeader
                    title="Supplier"
                    breadcrumbs={[
                        { label: "Dashboard" },
                        { label: "Supplier", active: true },
                    ]}
                />

                <div className="flex gap-4 items-center">
                    <ExportsButtons />

                    <ButtonComponent
                        title="Add Supplier"
                        isVisible={isInventoryReportVisible && canCreate}
                        permission="suppliers.create"
                        className="bg-orange-500 text-white gap-2 hover:bg-orange-600"
                        icon={<PlusCircle size={16} />}
                        onClick={() => {
                            if (!hasPermission("suppliers.create")) return;
                            setSelectedSupplier(null);
                            setAddOpen(true);
                        }}
                    >
                        <PlusCircle size={20} />
                    </ButtonComponent>
                </div>
            </div>

            <div className="flex-1 flex-wrap items-center justify-between gap-3 rounded-md border bg-background dark:bg-slate-900">
                <div className="flex w-full flex-1 items-center dark:bg-slate-800 p-3 gap-2">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                        <Input
                            placeholder="Search supplier name"
                            className="pl-8 dark:bg-slate-900"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    <div className="ml-auto gap-3 flex">
                        <Select
                            value={status}
                            onValueChange={(value) => {
                                setStatus(value);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="w-42.5 dark:bg-slate-900">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>

                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="Active">Active</SelectItem>
                                <SelectItem value="Inactive">Inactive</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-200 dark:bg-slate-800">
                                <TableHead className="w-10">
                                    <Checkbox
                                        aria-label="Select all"
                                        checked={
                                            allSelectedOnPage
                                                ? true
                                                : someSelectedOnPage
                                                    ? "indeterminate"
                                                    : false
                                        }
                                        onCheckedChange={handleToggleAllOnPage}
                                    />
                                </TableHead>

                                <TableHead>
                                    <div className="flex items-center gap-1 whitespace-nowrap">
                                        <span>Code</span>
                                        <ArrowUpDown className="h-3.5 w-3.5" />
                                    </div>
                                </TableHead>

                                <TableHead>Supplier</TableHead>
                                <TableHead>Email</TableHead>
                                <TableHead>Phone</TableHead>
                                <TableHead>Country</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="w-15 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={8} className="h-24 text-center">
                                        <div className="inline-flex items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading suppliers…
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : suppliers.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={8}
                                        className="h-24 text-center text-muted-foreground"
                                    >
                                        No suppliers found
                                    </TableCell>
                                </TableRow>
                            ) : (
                                suppliers.map((r) => (
                                    <TableRow key={r.id}>
                                        <TableCell>
                                            <Checkbox
                                                aria-label={`Select ${r.id}`}
                                                checked={selectedIds.includes(r.id)}
                                                onCheckedChange={(checked) =>
                                                    handleToggleRow(r.id, checked)
                                                }
                                            />
                                        </TableCell>

                                        <TableCell>{getSupplierCode(r)}</TableCell>

                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                {renderPeopleImage(r, "SU", "suppliers")}

                                                <div className="flex flex-col">
                                                    <span className="font-medium">
                                                        {r.name || "-"}
                                                    </span>
                                                </div>
                                            </div>
                                        </TableCell>

                                        <TableCell>{r.email || "-"}</TableCell>
                                        <TableCell>{r.phone || "-"}</TableCell>
                                        <TableCell>{r.country || "-"}</TableCell>

                                        <TableCell>
                                            <div
                                                className={`w-20 items-center rounded-lg text-white flex text-center h-5.5 ${
                                                    r.status ? "bg-green-600" : "bg-red-600"
                                                }`}
                                            >
                                                <Dot className="-mr-3 -ml-2" size={40} />
                                                {r.status ? "Active" : "Inactive"}
                                            </div>
                                        </TableCell>

                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8"
                                                    >
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>

                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem
                                                        className="gap-2"
                                                        onClick={() => {
                                                            setSelectedSupplier(r);
                                                            setViewOpen(true);
                                                        }}
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                        View
                                                    </DropdownMenuItem>

                                                    {canUpdate && (
                                                    <DropdownMenuItem
                                                        forceVisible
                                                        className="gap-2"
                                                        onClick={() => {
                                                            if (!hasPermission("suppliers.update")) return;
                                                            setSelectedSupplier(r);
                                                            setEditOpen(true);
                                                        }}
                                                    >
                                                        <Edit className="h-4 w-4" />
                                                        Edit
                                                    </DropdownMenuItem>
                                                    )}

                                                    {canDelete && (
                                                    <DropdownMenuItem
                                                        forceVisible
                                                        className="gap-2 text-destructive"
                                                        onClick={() => handleDelete(r.id, r.name)}
                                                        disabled={deletingId === r.id}
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                        {deletingId === r.id
                                                            ? "Deleting..."
                                                            : "Delete"}
                                                    </DropdownMenuItem>
                                                    )}
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center text-sm text-muted-foreground">
                        <span className="p-4">Row per page:</span>

                        <Select
                            value={String(rowsPerPage)}
                            onValueChange={(value) => {
                                const num = Number(value);
                                setRowsPerPage(num);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="ml-2 inline-flex h-8 w-[72px]">
                                <SelectValue />
                            </SelectTrigger>

                            <SelectContent>
                                <SelectItem value="10">10</SelectItem>
                                <SelectItem value="25">25</SelectItem>
                                <SelectItem value="50">50</SelectItem>
                                <SelectItem value="100">100</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-1">
                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={currentPage === 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                            Prev
                        </Button>

                        {pageItems.map((item, idx) =>
                            typeof item === "number" ? (
                                <Button
                                    key={idx}
                                    className={
                                        item === currentPage
                                            ? "bg-blue-600 text-white hover:bg-blue-700"
                                            : "bg-white dark:bg-slate-700 dark:text-white hover:bg-gray-200 dark:hover:bg-slate-600 text-slate-800"
                                    }
                                    size="sm"
                                    onClick={() => setPage(item)}
                                >
                                    {item}
                                </Button>
                            ) : (
                                <Button key={idx} variant="ghost" size="sm" disabled>
                                    …
                                </Button>
                            )
                        )}

                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={currentPage === totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        >
                            Next
                        </Button>
                    </div>
                </div>
            </div>

            <DynamicViewModal
                open={viewOpen}
                onOpenChange={setViewOpen}
                title="Supplier details"
                description="Quick view of the supplier information."
                data={selectedSupplier}
                fields={viewFields}
                imageSrc={getImageValue(selectedSupplier)}
                imageAlt={selectedSupplier?.name}
            />

            <DynamicFormModal
                open={editOpen && canUpdate}
                onOpenChange={setEditOpen}
                title="Edit supplier"
                description="Update the supplier information."
                initialData={selectedSupplier || {}}
                fields={formFields}
                onSubmit={handleEditSave}
            />

            <DynamicFormModal
                open={addOpen && canCreate}
                onOpenChange={setAddOpen}
                title="Add supplier"
                description="Create a new supplier entry."
                initialData={{
                    name: "",
                    email: "",
                    phone: "",
                    country: "",
                    address: "",
                    openingBalance: 0,
                    creditLimit: "",
                    paymentTermsDays: 0,
                    imageUrl: "",
                    status: true,
                }}
                fields={formFields}
                onSubmit={handleAddSave}
            />

            <Footer />
        </div>
    );
}
