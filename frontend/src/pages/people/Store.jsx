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

import { appToast } from "@/components/ui/AppToast";
import { getSubscriptionCapacity, hasPermission } from "@/utils/permissions";
import {
    getStores,
    createStore,
    updateStore,
    deleteStore,
} from "@/services/storeService";

export default function StorePage() {
    const canCreate = hasPermission("stores.create");
    const canUpdate = hasPermission("stores.update");
    const canDelete = hasPermission("stores.delete");
    const [stores, setStores] = useState([]);
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [status, setStatus] = useState("all");
    const [loading, setLoading] = useState(false);

    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [refreshVersion, setRefreshVersion] = useState(0);
    const [pagination, setPagination] = useState(null);
    const [summary, setSummary] = useState({ totalStores: 0, activeStores: 0 });

    const [isInventoryReportVisible] = useState(true);
    const [selectedIds, setSelectedIds] = useState([]);

    const [selectedStore, setSelectedStore] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    const viewFields = [
        { key: "name", label: "Store Name" },
        { key: "userName", label: "User Name" },
        { key: "email", label: "Email" },
        { key: "phone", label: "Phone" },
        { key: "address", label: "Address" },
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
            label: "Store Name",
            required: true,
        },
        {
            name: "userName",
            label: "User Name",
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
            name: "address",
            label: "Address",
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

    const normalizeStorePayload = (data) => {
        return {
            name: data.name?.trim(),
            userName: data.userName?.trim() || null,
            email: data.email?.trim() || null,
            phone: data.phone?.trim() || null,
            address: data.address?.trim() || null,
            status: Boolean(data.status),
        };
    };

    const fetchStores = async ({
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

            const data = await getStores(params);

            setStores(data.stores || []);
            setSummary(data.summary || { totalStores: 0, activeStores: 0 });
            setPagination(data.pagination || null);
        } catch (error) {
            console.error("Failed to fetch stores:", error);
            appToast.error(error.response?.data?.message || "Failed to fetch stores");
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
        fetchStores({ searchText: debouncedSearch });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, rowsPerPage, status, debouncedSearch, refreshVersion]);

    const storeCapacity = getSubscriptionCapacity("stores", summary.activeStores);

    const openAddStore = () => {
        if (!hasPermission("stores.create")) return;
        if (storeCapacity.reached) {
            appToast.error(`Your current plan allows up to ${storeCapacity.limit} active stores.`);
            return;
        }
        setSelectedStore(null);
        setAddOpen(true);
    };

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

    const currentPageIds = stores.map((r) => r.id);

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
        if (!hasPermission("stores.create")) {
            appToast.error("You do not have permission to perform this action");
            return;
        }
        if (!formData.name?.trim()) {
            appToast.error("Store name is required");
            return;
        }

        try {
            await createStore(normalizeStorePayload(formData));
            setPage(1);
            setRefreshVersion((version) => version + 1);
            appToast.success("Store created successfully");
        } catch (error) {
            console.error("Failed to create store:", error);
            appToast.error(error.response?.data?.message || "Failed to create store");
        }
    };

    const handleEditSave = async (formData) => {
        if (!hasPermission("stores.update")) {
            appToast.error("You do not have permission to perform this action");
            return;
        }
        if (!selectedStore?.id) return;

        if (!formData.name?.trim()) {
            appToast.error("Store name is required");
            return;
        }

        try {
            await updateStore(selectedStore.id, normalizeStorePayload(formData));
            setRefreshVersion((version) => version + 1);
            appToast.success("Store updated successfully");
        } catch (error) {
            console.error("Failed to update store:", error);
            appToast.error(error.response?.data?.message || "Failed to update store");
        }
    };

    const handleDelete = async (id, name) => {
        if (!hasPermission("stores.delete")) {
            appToast.error("You do not have permission to perform this action");
            return;
        }
        const confirmed = window.confirm(
            `Are you sure you want to delete "${name}"?`
        );

        if (!confirmed || !hasPermission("stores.delete")) return;

        try {
            setDeletingId(id);
            await deleteStore(id);
            setRefreshVersion((version) => version + 1);
            appToast.success("Store deleted successfully");
        } catch (error) {
            console.error("Failed to delete store:", error);
            appToast.error(error.response?.data?.message || "Failed to delete store");
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <div className="space-y-4">
            <ProductsDate />

            <div className="flex">
                <ProductsHeader
                    title="Stores"
                    breadcrumbs={[
                        { label: "Dashboard" },
                        { label: "Stores", active: true },
                    ]}
                />

                <div className="flex gap-4 items-center">
                    <ExportsButtons />

                    <ButtonComponent
                        title="Add Store"
                        isVisible={isInventoryReportVisible && canCreate}
                        permission="stores.create"
                        className="bg-orange-500 text-white gap-2 hover:bg-orange-600"
                        icon={<PlusCircle size={16} />}
                        onClick={openAddStore}
                        disabled={storeCapacity.reached}
                        aria-label={storeCapacity.reached ? `Plan limit reached (${storeCapacity.limit} active stores)` : "Add Store"}
                    >
                        <PlusCircle size={20} />
                    </ButtonComponent>
                    {storeCapacity.limit && (
                        <span className="self-center text-xs text-muted-foreground">
                            {summary.activeStores}/{storeCapacity.limit} active stores
                        </span>
                    )}
                </div>
            </div>

            <div className="flex-1 flex-wrap items-center justify-between gap-3 rounded-md border bg-background dark:bg-slate-900">
                <div className="flex w-full flex-1 dark:bg-slate-800 items-center p-3 gap-2">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                        <Input
                            placeholder="Search store name"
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

                                <TableHead>Store</TableHead>
                                <TableHead>User Name</TableHead>
                                <TableHead>Email</TableHead>
                                <TableHead>Phone</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="w-15 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-24 text-center">
                                        <div className="inline-flex items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading stores…
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : stores.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={7}
                                        className="h-24 text-center text-muted-foreground"
                                    >
                                        No stores found
                                    </TableCell>
                                </TableRow>
                            ) : (
                                stores.map((r) => (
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

                                        <TableCell>{r.name}</TableCell>
                                        <TableCell>{r.userName || "-"}</TableCell>
                                        <TableCell>{r.email || "-"}</TableCell>
                                        <TableCell>{r.phone || "-"}</TableCell>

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
                                                            setSelectedStore(r);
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
                                                                if (!hasPermission("stores.update")) return;
                                                                setSelectedStore(r);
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
                title="Store details"
                description="Quick view of the store information."
                data={selectedStore}
                fields={viewFields}
            />

            <DynamicFormModal
                open={editOpen && canUpdate}
                onOpenChange={setEditOpen}
                title="Edit store"
                description="Update the store information."
                initialData={selectedStore || {}}
                fields={formFields}
                onSubmit={handleEditSave}
            />

            <DynamicFormModal
                open={addOpen && canCreate}
                onOpenChange={setAddOpen}
                title="Add store"
                description="Create a new store entry."
                initialData={{
                    name: "",
                    userName: "",
                    email: "",
                    phone: "",
                    address: "",
                    status: true,
                }}
                fields={formFields}
                onSubmit={handleAddSave}
            />

            <Footer />
        </div>
    );
}
