import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Eye,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCcw,
  Search,
  ShieldAlert,
  Trash2,
  UserMinus,
  XCircle,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ProductHeader from "@/components/ui/ProductHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createDeleteAccountRequest,
  deleteDeleteAccountRequest,
  getDeleteAccountRequests,
  getDeletionRequestUserOptions,
  updateDeleteAccountRequestStatus,
} from "@/services/deleteAccountRequestService";
import { can, getStoredUser } from "@/utils/permissions";
import { appToast } from "@/components/ui/AppToast";

const STATUS_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const statusClass = (status) => {
  if (status === "APPROVED") return "bg-blue-100 text-blue-700 hover:bg-blue-100";
  if (status === "REJECTED") return "bg-red-100 text-red-700 hover:bg-red-100";
  if (status === "COMPLETED") return "bg-emerald-100 text-emerald-700 hover:bg-emerald-100";
  if (status === "CANCELLED") return "bg-slate-100 text-slate-700 hover:bg-slate-100";
  return "bg-amber-100 text-amber-700 hover:bg-amber-100";
};

const formatStatus = (value = "") =>
  String(value || "")
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

function StatCard({ title, value, sub, icon, tone = "blue" }) {
  const toneMap = {
    blue: "bg-blue-50 text-blue-600 border-blue-100",
    amber: "bg-amber-50 text-amber-600 border-amber-100",
    green: "bg-emerald-50 text-emerald-600 border-emerald-100",
    red: "bg-red-50 text-red-600 border-red-100",
    slate: "bg-slate-50 text-slate-600 border-slate-100",
  };

  return (
    <div className={`rounded-xl border bg-white p-5 shadow-sm ${toneMap[tone] || toneMap.blue}`}>
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-sm">
        {icon}
      </div>
      <p className="text-sm text-slate-500">{title}</p>
      <h3 className="mt-1 text-2xl font-bold text-slate-900">{value}</h3>
      <p className="mt-1 text-xs text-slate-500">{sub}</p>
    </div>
  );
}

function CreateRequestDialog({ open, onOpenChange, users, onSubmit, saving }) {
  const [form, setForm] = useState({ userId: "", reason: "" });

  useEffect(() => {
    if (open) setForm({ userId: "", reason: "" });
  }, [open]);

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit(form);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Create Delete Account Request</DialogTitle>
          <DialogDescription>
            Select a user and add the reason for account deletion review.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">User *</label>
            <Select value={form.userId} onValueChange={(value) => setForm((prev) => ({ ...prev, userId: value }))}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select user" />
              </SelectTrigger>
              <SelectContent>
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.fullName} ({user.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Reason</label>
            <Textarea
              value={form.reason}
              onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))}
              rows={4}
              placeholder="Write why this account deletion request was created..."
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !form.userId} className="bg-blue-600 text-white hover:bg-blue-700">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReviewDialog({ request, open, onOpenChange, status, onSubmit, saving }) {
  const [reviewNote, setReviewNote] = useState("");

  useEffect(() => {
    if (open) setReviewNote(request?.reviewNote || "");
  }, [open, request]);

  const titleMap = {
    APPROVED: "Approve Request",
    REJECTED: "Reject Request",
    COMPLETED: "Complete Request",
    CANCELLED: "Cancel Request",
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({ status, reviewNote, deactivateUser: status === "COMPLETED" });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{titleMap[status] || "Update Request"}</DialogTitle>
          <DialogDescription>
            {request ? `${request.userName} (${request.userEmail})` : "Update request status."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {status === "COMPLETED" && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
              Completing this request will mark the selected user as inactive. User data will not be hard-deleted.
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium">Review Note</label>
            <Textarea
              value={reviewNote}
              onChange={(event) => setReviewNote(event.target.value)}
              rows={4}
              placeholder="Write review note..."
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="bg-blue-600 text-white hover:bg-blue-700">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Status
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DetailsDialog({ request, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Delete Account Request Details</DialogTitle>
          <DialogDescription>Review request information and admin decision.</DialogDescription>
        </DialogHeader>

        {request && (
          <div className="app-ui-surface space-y-4">
            <div className="rounded-xl border bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">{request.userName}</h3>
                  <p className="text-sm text-slate-500">{request.userEmail}</p>
                  <p className="mt-1 text-xs text-slate-500">Role: {request.roleName || "-"}</p>
                </div>
                <Badge className={statusClass(request.status)}>{formatStatus(request.status)}</Badge>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border p-4">
                <p className="text-xs text-slate-500">Requested At</p>
                <p className="mt-1 font-medium">{formatDate(request.requestedAt)}</p>
              </div>
              <div className="rounded-lg border p-4">
                <p className="text-xs text-slate-500">Reviewed At</p>
                <p className="mt-1 font-medium">{formatDate(request.reviewedAt)}</p>
              </div>
            </div>

            <div className="rounded-lg border p-4">
              <p className="text-xs text-slate-500">Reason</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">{request.reason || "No reason provided."}</p>
            </div>

            <div className="rounded-lg border p-4">
              <p className="text-xs text-slate-500">Review Note</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">{request.reviewNote || "No review note yet."}</p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function DeleteAccountRequest() {
  const [dateRange, setDateRange] = useState([null, null]);
  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, completed: 0, cancelled: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailsRequest, setDetailsRequest] = useState(null);
  const [reviewState, setReviewState] = useState({ open: false, request: null, status: "PENDING" });

  const [startDate, endDate] = dateRange;
  const canCreate = can("users.deletion-requests.create");
  const canReview = can("users.deletion-requests.review");
  const canDelete = can("users.deletion-requests.delete");
  const canDeactivate = can("users.status.deactivate");
  const actorIdentity = useRef(JSON.stringify([getStoredUser()?.id, getStoredUser()?.companyId, getStoredUser()?.authVersion])).current;
  const sameActor = () => actorIdentity === JSON.stringify([getStoredUser()?.id, getStoredUser()?.companyId, getStoredUser()?.authVersion]);

  const loadRequests = async (page = pagination.page) => {
    try {
      setLoading(true);
      const data = await getDeleteAccountRequests({
        search: search || undefined,
        status,
        startDate: startDate ? startDate.toISOString() : undefined,
        endDate: endDate ? endDate.toISOString() : undefined,
        page,
        limit: pagination.limit,
      });
      setRequests(data.requests || []);
      setStats(data.stats || {});
      setPagination(data.pagination || { page, limit: pagination.limit, total: 0, totalPages: 1 });
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to load delete account requests");
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      if (!can("users.deletion-requests.create")) return;
      const data = await getDeletionRequestUserOptions();
      if (!sameActor() || !can("users.deletion-requests.create")) return;
      setUsers(data.users || []);
    } catch (_error) {
      setUsers([]);
    }
  };

  useEffect(() => {
    loadRequests(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, startDate, endDate]);

  useEffect(() => {
    if (canCreate) loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canCreate]);

  const filteredUsers = useMemo(() => users.filter((user) => user.status !== "SUSPENDED"), [users]);

  const handleSearch = (event) => {
    event.preventDefault();
    loadRequests(1);
  };

  const handleCreate = async (payload) => {
    if (!sameActor() || !can("users.deletion-requests.create")) return;
    try {
      setSaving(true);
      await createDeleteAccountRequest(payload);
      appToast.success("Delete account request created successfully");
      setCreateOpen(false);
      await loadRequests(1);
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to create request");
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async (payload) => {
    if (!reviewState.request?.id || !sameActor() || !can("users.deletion-requests.review") || (payload.status === "COMPLETED" && !can("users.status.deactivate"))) return;
    try {
      setSaving(true);
      await updateDeleteAccountRequestStatus(reviewState.request.id, payload);
      appToast.success("Request status updated successfully");
      setReviewState({ open: false, request: null, status: "PENDING" });
      await loadRequests();
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to update request");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (request) => {
    if (!request?.id || !sameActor() || !can("users.deletion-requests.delete")) return;
    if (!window.confirm("Remove this delete account request?") || !sameActor() || !can("users.deletion-requests.delete")) return;

    try {
      await deleteDeleteAccountRequest(request.id);
      appToast.success("Request removed successfully");
      await loadRequests();
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to remove request");
    }
  };

  const openReview = (request, nextStatus) => {
    if (!sameActor() || !can("users.deletion-requests.review") || (nextStatus === "COMPLETED" && !can("users.status.deactivate"))) return;
    setReviewState({ open: true, request, status: nextStatus });
  };

  return (
    <div className="app-ui-surface space-y-4">
      <ProductsDate startDate={startDate} endDate={endDate} onChange={(dates) => setDateRange(dates)} />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <ProductHeader title="Delete Account Request" breadcrumbs={[{ label: "Dashboard" }, { label: "User Management" }, { label: "Delete Account Request", active: true }]} />
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Review and process account deletion requests.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => loadRequests()} disabled={loading}>
            <RefreshCcw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          {canCreate && (
            <Button onClick={() => setCreateOpen(true)} className="bg-blue-600 text-white hover:bg-blue-700">
              <Plus className="mr-2 h-4 w-4" />
              Add Request
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <StatCard title="Total Requests" value={stats.total || 0} sub="All deletion reviews" icon={<ShieldAlert className="h-5 w-5" />} tone="blue" />
        <StatCard title="Pending" value={stats.pending || 0} sub="Waiting for review" icon={<Clock3 className="h-5 w-5" />} tone="amber" />
        <StatCard title="Approved" value={stats.approved || 0} sub="Approved requests" icon={<CheckCircle2 className="h-5 w-5" />} tone="blue" />
        <StatCard title="Rejected" value={stats.rejected || 0} sub="Rejected requests" icon={<XCircle className="h-5 w-5" />} tone="red" />
        <StatCard title="Completed" value={stats.completed || 0} sub="Inactive accounts" icon={<UserMinus className="h-5 w-5" />} tone="green" />
      </div>

      <div className="rounded-xl border bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={handleSearch} className="relative w-full lg:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, role or reason"
              className="pl-9"
            />
          </form>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="button" variant="outline" onClick={() => loadRequests(1)}>
              Filter
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Requested At</TableHead>
                <TableHead>Reviewed At</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center">
                    <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-blue-600" />
                    Loading delete account requests...
                  </TableCell>
                </TableRow>
              ) : requests.length ? (
                requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 font-semibold text-red-700">
                          {(request.userName || "U").slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{request.userName}</p>
                          <p className="text-xs text-slate-500">{request.userEmail}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{request.roleName || "-"}</TableCell>
                    <TableCell className="max-w-[280px] truncate">{request.reason || "-"}</TableCell>
                    <TableCell>{formatDate(request.requestedAt)}</TableCell>
                    <TableCell>{formatDate(request.reviewedAt)}</TableCell>
                    <TableCell>
                      <Badge className={statusClass(request.status)}>{formatStatus(request.status)}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setDetailsRequest(request)}>
                            <Eye className="mr-2 h-4 w-4" /> View
                          </DropdownMenuItem>
                          {canReview && request.status === "PENDING" && (
                            <>
                              <DropdownMenuItem onClick={() => openReview(request, "APPROVED")}>
                                <CheckCircle2 className="mr-2 h-4 w-4" /> Approve
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openReview(request, "REJECTED")}>
                                <XCircle className="mr-2 h-4 w-4" /> Reject
                              </DropdownMenuItem>
                            </>
                          )}
                          {canReview && canDeactivate && ["APPROVED", "PENDING"].includes(request.status) && (
                            <DropdownMenuItem onClick={() => openReview(request, "COMPLETED")}>
                              <AlertTriangle className="mr-2 h-4 w-4" /> Complete & Inactive
                            </DropdownMenuItem>
                          )}
                          {canReview && request.status !== "CANCELLED" && request.status !== "COMPLETED" && (
                            <DropdownMenuItem onClick={() => openReview(request, "CANCELLED")}>
                              <XCircle className="mr-2 h-4 w-4" /> Cancel
                            </DropdownMenuItem>
                          )}
                          {canDelete && (
                            <DropdownMenuItem className="text-red-600" onClick={() => handleDelete(request)}>
                              <Trash2 className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-slate-500">
                    No delete account request found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-slate-500">
          <span>
            Showing page {pagination.page || 1} of {pagination.totalPages || 1} · Total {pagination.total || 0}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={(pagination.page || 1) <= 1 || loading}
              onClick={() => loadRequests((pagination.page || 1) - 1)}
            >
              Prev
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={(pagination.page || 1) >= (pagination.totalPages || 1) || loading}
              onClick={() => loadRequests((pagination.page || 1) + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      <CreateRequestDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        users={filteredUsers}
        onSubmit={handleCreate}
        saving={saving}
      />

      <ReviewDialog
        open={reviewState.open}
        onOpenChange={(open) => setReviewState((prev) => ({ ...prev, open }))}
        request={reviewState.request}
        status={reviewState.status}
        onSubmit={handleReview}
        saving={saving}
      />

      <DetailsDialog
        request={detailsRequest}
        open={Boolean(detailsRequest)}
        onOpenChange={(open) => !open && setDetailsRequest(null)}
      />

      <Footer />
    </div>
  );
}
