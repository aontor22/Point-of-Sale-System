import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import Footer from "@/components/ui/Footer";
import ProductsDate from "@/components/ui/ProductsDate";
import StatView from "@/components/view/subscriptionStatView";
import PreSubView from "@/components/view/preSubView";
import { SubscriptionTrendsCard } from "@/components/ui/superAdmin/Subscription/SubscriptionTrendsCard";
import { RevenueGrowthCard } from "@/components/ui/superAdmin/Subscription/RevenueGrowthCard";

import { appToast } from "@/components/ui/AppToast";
import { getSuperAdminSubscriptions } from "@/services/superAdminService";

import {
    MoreHorizontal,
    Filter,
    Download,
    Search,
    Edit,
    Eye,
    Trash2,
    Plus,
    Building2,
    Loader2,
} from "lucide-react";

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
import ButtonComponent from "@/components/ui/ChangeButton";

const DashBoard = () => {
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("all");
    const [brand, setBrand] = useState("all");

    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [rows, setRows] = useState([]);
    const [summary, setSummary] = useState({});
    const [tiers, setTiers] = useState([]);
    const [subscriptionTrends, setSubscriptionTrends] = useState({ data: [], plans: [] });
    const [revenueGrowth, setRevenueGrowth] = useState([]);
    const [loading, setLoading] = useState(false);

    const navigate = useNavigate();

    useEffect(() => {
        let isMounted = true;

        const loadSubscriptions = async () => {
            try {
                setLoading(true);
                const data = await getSuperAdminSubscriptions();
                if (isMounted) {
                    setRows(data?.subscriptions || []);
                    setSummary(data?.summary || {});
                    setTiers(data?.tiers || []);
                    setSubscriptionTrends(data?.subscriptionTrends || { data: [], plans: [] });
                    setRevenueGrowth(data?.revenueGrowth || []);
                }
            } catch (error) {
                console.error("Failed to load super admin subscriptions", error);
                appToast.error(error?.response?.data?.message || "Failed to load subscriptions");
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        loadSubscriptions();

        return () => {
            isMounted = false;
        };
    }, []);

    const filtered = rows.filter((r) => {
        const s = search.toLowerCase();
        const matchSearch =
            String(r.company || "").toLowerCase().includes(s) ||
            String(r.subscription || "").toLowerCase().includes(s) ||
            String(r.paymentMethod || "").toLowerCase().includes(s);

        const matchCat = category === "all" || r.status === category;
        const matchBrand = brand === "all" || r.subscription === brand;

        return matchSearch && matchCat && matchBrand;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
    const currentPage = Math.min(page, totalPages);
    const startIndex = (currentPage - 1) * rowsPerPage;
    const paginatedRows = filtered.slice(startIndex, startIndex + rowsPerPage);

    const makePageList = () => {
        const pages = [];
        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
        } else {
            pages.push(1);
            let start = Math.max(2, currentPage - 1);
            let end = Math.min(totalPages - 1, currentPage + 1);

            if (start > 2) pages.push("ellipsis-start");
            for (let i = start; i <= end; i++) pages.push(i);
            if (end < totalPages - 1) pages.push("ellipsis-end");

            pages.push(totalPages);
        }
        return pages;
    };

    const pageItems = makePageList();

    return (
        <div>
            <div className="space-y-6">
                <div className="w-full">
                    <ProductsDate />
                </div>

                <div className="flex-1">
                    <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-300">
                        Subscriptions Management
                    </h1>
                    <span className="text-slate-500">
                        Monitor and control all subscription plans
                    </span>
                </div>

                <div className="space-y-4">
                    <StatView summary={summary} />
                </div>

                <div className="space-y-4">
                    <PreSubView tiers={tiers} />
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <SubscriptionTrendsCard data={subscriptionTrends.data} plans={subscriptionTrends.plans} />
                    <RevenueGrowthCard data={revenueGrowth} />
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-white dark:bg-slate-800 p-3">
                    <div className="flex min-w-[260px] flex-1 items-center gap-2">
                        <div className="relative w-full max-w-sm">
                            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder="Search companies, owned"
                                className="pl-8 dark:bg-slate-900"
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </div>

                        <Select
                            value={category}
                            onValueChange={(val) => {
                                setCategory(val);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="w-38 dark:bg-slate-900">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="Active">Active</SelectItem>
                                <SelectItem value="Pending">Pending</SelectItem>
                                <SelectItem value="Suspended">Suspended</SelectItem>
                                <SelectItem value="Expiring">Expiring</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select
                            value={brand}
                            onValueChange={(val) => {
                                setBrand(val);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="w-38 dark:bg-slate-900">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Plans</SelectItem>
                                {Array.from(new Set(rows.map((item) => item.subscription).filter(Boolean))).map((plan) => (
                                    <SelectItem key={plan} value={plan}>{plan}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900">
                            <Filter className="h-4 w-4" />
                            Filters
                        </Button>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900">
                                    <Download className="h-4 w-4" />
                                    Export
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40">
                                <DropdownMenuItem>CSV</DropdownMenuItem>
                                <DropdownMenuItem>Excel</DropdownMenuItem>
                                <DropdownMenuItem>PDF</DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <ButtonComponent
                            title="Add Company"
                            isVisible={true}
                            onClick={() => navigate("/user/users/add")}
                            className="bg-blue-600 text-white gap-2 hover:bg-orange-600"
                            icon={<Plus size={16} />}
                        />
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-hidden rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-200 dark:bg-slate-800">
                                <TableHead className="w-10">
                                    <Checkbox aria-label="Select all" />
                                </TableHead>
                                <TableHead>Company</TableHead>
                                <TableHead className="text-center">Plan</TableHead>
                                <TableHead>Price</TableHead>
                                <TableHead>Billing</TableHead>
                                <TableHead className="text-center">Status</TableHead>
                                <TableHead className="text-center">Payment Method</TableHead>
                                <TableHead>Start Date</TableHead>
                                <TableHead>Renewal Date</TableHead>
                                <TableHead>Auto Renew</TableHead>
                                <TableHead className="w-15 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={11} className="h-24 text-center">
                                        <div className="inline-flex items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading subscriptions...
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : paginatedRows.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={11} className="h-24 text-center text-muted-foreground">
                                        No subscriptions found
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedRows.map((r) => (
                                    <TableRow key={r.id}>
                                        <TableCell>
                                            <Checkbox aria-label={`Select ${r.company}`} />
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <div className="size-10 bg-linear-to-br from-blue-500 to-purple-600 rounded-xl shadow inline-flex justify-center items-center">
                                                    <Building2 className="h-5 w-5 text-white" />
                                                </div>
                                                <span className="font-medium">{r.company}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <span className="inline-flex min-w-20 justify-center rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-600">
                                                {r.subscription}
                                            </span>
                                        </TableCell>
                                        <TableCell>${Number(r.price || 0).toLocaleString()}</TableCell>
                                        <TableCell>{r.billing}</TableCell>
                                        <TableCell className="text-center">
                                            <span
                                                className={
                                                    "inline-flex min-w-20 justify-center rounded-full px-3 py-1 text-xs font-medium " +
                                                    (r.status === "Paid" || r.status === "Active"
                                                        ? "bg-emerald-100 text-emerald-600"
                                                        : r.status === "Pending"
                                                            ? "bg-orange-100 text-orange-600"
                                                            : "bg-red-100 text-red-600")
                                                }
                                            >
                                                {r.status}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-center">{r.paymentMethod}</TableCell>
                                        <TableCell>{r.startDate}</TableCell>
                                        <TableCell>{r.renewalDate}</TableCell>
                                        <TableCell>{r.autoRenew}</TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem className="gap-2">
                                                        <Eye className="h-4 w-4" /> View
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem className="gap-2">
                                                        <Edit className="h-4 w-4" /> Edit
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem className="gap-2 text-destructive">
                                                        <Trash2 className="h-4 w-4" /> Delete
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                {/* Pagination */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center text-sm text-muted-foreground">
                        <span>Row per page:</span>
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
                                            : "bg-white dark:bg-slate-700 dark:text-white hover:bg-blue-700 hover:text-white"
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

                <Footer />
            </div>
        </div>
    );
};

export default DashBoard;
