import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Edit,
  Eye,
  Loader2,
  Mail,
  ImagePlus,
  MoreHorizontal,
  PhoneCall,
  Plus,
  CalendarDays,
  Search,
  Shield,
  Trash2,
  X,
  UserCheck,
  UserX,
  Users as UsersIcon,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ProductHeader from "@/components/ui/ProductHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
import { getRoles } from "@/services/roleService";
import { getDepartments } from "@/services/hrmService";
import { createUser, deleteUser, getUsers, updateUser } from "@/services/userService";
import { can, getSubscriptionCapacity, getStoredUser } from "@/utils/permissions";
import EmployeeLinkDialog from "./EmployeeLinkDialog";
import { appToast } from "@/components/ui/AppToast";
import { resolveAssetUrl } from "@/lib/api";

const ROLE_TYPES = ["ADMIN", "MANAGER", "CASHIER", "STAFF", "SUPERVISOR"];
const STATUS_OPTIONS = ["ACTIVE", "INACTIVE", "SUSPENDED"];

const getInitials = (name = "") => {
  const initials = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

  return initials || "U";
};

const emptyForm = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
  roleId: "",
  roleType: "STAFF",
  departmentId: "",
  status: "ACTIVE",
  avatar: "",
  avatarFile: null,
};

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const formatRelativeTime = (value) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.max(Math.floor(diffMs / 60000), 0);

  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes} minute${diffMinutes === 1 ? "" : "s"} ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths} month${diffMonths === 1 ? "" : "s"} ago`;

  const diffYears = Math.floor(diffMonths / 12);
  return `${diffYears} year${diffYears === 1 ? "" : "s"} ago`;
};

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

function UserAvatar({ user, size = "md" }) {
  const sizeClass = size === "lg" ? "h-12 w-12" : "h-9 w-9";
  const textClass = size === "lg" ? "text-sm" : "text-xs";
  const [failed, setFailed] = useState(false);
  const avatarUrl = resolveAssetUrl(user?.avatar || user?.image || user?.photo || "", "", "users");

  if (avatarUrl && !failed) {
    return (
      <img
        src={avatarUrl}
        alt={user.fullName || "User"}
        className={`${sizeClass} rounded-full object-cover ring-1 ring-blue-100`}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div className={`flex ${sizeClass} items-center justify-center rounded-full bg-blue-100 ${textClass} font-semibold text-blue-700`}>
      {getInitials(user?.fullName)}
    </div>
  );
}

const statusBadgeClass = (status) => {
  if (status === "ACTIVE") return "bg-emerald-100 text-emerald-700 hover:bg-emerald-100";
  if (status === "SUSPENDED") return "bg-red-100 text-red-700 hover:bg-red-100";
  return "bg-slate-100 text-slate-700 hover:bg-slate-100";
};

const roleBadgeClass = (roleName = "") => {
  const value = String(roleName).toLowerCase();
  if (value.includes("super")) return "bg-black text-white hover:bg-black";
  if (value.includes("admin")) return "bg-purple-100 text-purple-700 hover:bg-purple-100";
  if (value.includes("cashier")) return "bg-orange-100 text-orange-700 hover:bg-orange-100";
  if (value.includes("account")) return "bg-emerald-100 text-emerald-700 hover:bg-emerald-100";
  if (value.includes("hr")) return "bg-pink-100 text-pink-700 hover:bg-pink-100";
  return "bg-blue-100 text-blue-700 hover:bg-blue-100";
};
const formatRoleType = (value = "") =>
  String(value || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase()) || "-";

const getDepartmentName = (user = {}, departments = []) => {
  const directName =
    user.department?.name ||
    user.departmentName ||
    user.department_name ||
    user.departmentTitle ||
    "";

  if (directName) return directName;

  const departmentId = user.departmentId || user.department_id || user.department?.id || "";
  if (!departmentId) return "-";

  return departments.find((item) => item.id === departmentId || item._id === departmentId)?.name || "-";
};


function StatCard({ title, value, sub, icon, tone = "blue" }) {
  const toneMap = {
    blue: {
      card: "border-blue-100 shadow-[0_10px_30px_rgba(37,99,235,0.08)]",
      icon: "bg-blue-600 text-white shadow-[0_10px_22px_rgba(37,99,235,0.25)]",
      value: "text-blue-600",
    },
    green: {
      card: "border-emerald-100 shadow-[0_10px_30px_rgba(16,185,129,0.08)]",
      icon: "bg-emerald-600 text-white shadow-[0_10px_22px_rgba(16,185,129,0.25)]",
      value: "text-emerald-600",
    },
    amber: {
      card: "border-amber-100 shadow-[0_10px_30px_rgba(245,158,11,0.08)]",
      icon: "bg-slate-500 text-white shadow-[0_10px_22px_rgba(100,116,139,0.22)]",
      value: "text-slate-500",
    },
    red: {
      card: "border-red-100 shadow-[0_10px_30px_rgba(239,68,68,0.08)]",
      icon: "bg-red-600 text-white shadow-[0_10px_22px_rgba(239,68,68,0.25)]",
      value: "text-red-600",
    },
  };

  const styles = toneMap[tone] || toneMap.blue;

  return (
    <div className={`rounded-xl border bg-white p-5 transition-shadow hover:shadow-lg ${styles.card}`}>
      <div className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl ${styles.icon}`}>
        {icon}
      </div>
      <p className="text-sm text-slate-500">{title}</p>
      <h3 className={`mt-1 text-2xl font-bold ${styles.value}`}>{value}</h3>
      <p className="mt-1 text-xs text-slate-500">{sub}</p>
    </div>
  );
}

function UserFormDialog({ open, onOpenChange, editingUser, roles, departments, onSubmit, saving, currentUser }) {
  const canAssignRole = can("roles.assign");
  const allowedRoleTypes = ROLE_TYPES.filter(type => type !== "ADMIN" || ["ADMIN", "SUPER_ADMIN"].includes(currentUser?.roleType));
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (editingUser) {
      setForm({
        fullName: editingUser.fullName || "",
        email: editingUser.email || "",
        phone: editingUser.phone || "",
        password: "",
        roleId: editingUser.roleId || "",
        roleType: editingUser.roleType || "STAFF",
        departmentId: editingUser.departmentId || editingUser.department?.id || "",
        status: editingUser.status || "ACTIVE",
        avatar: resolveAssetUrl(editingUser.avatar || editingUser.image || editingUser.photo || "", "", "users"),
        avatarFile: null,
      });
    } else {
      setForm(emptyForm);
    }
  }, [editingUser, open]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleAvatarChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;
    if (!file.type?.startsWith("image/")) {
      appToast.error("Please upload a valid image file");
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      appToast.error("Image is too large. Please use an image below 2MB.");
      return;
    }

    updateField("avatarFile", file);
    updateField("avatar", URL.createObjectURL(file));
    appToast.success("User image selected successfully");
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const payload = {
      ...form,
      roleId: form.roleId || null,
      phone: form.phone || null,
    };

    if (editingUser && !payload.password) {
      delete payload.password;
    }

    onSubmit(payload);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editingUser ? "Edit User" : "Add User"}</DialogTitle>
          <DialogDescription>
            {editingUser ? "Update user profile and access role." : "Create a new login user and assign a role."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-4 rounded-xl border bg-slate-50 p-4">
            {form.avatar ? (
              <img
                src={resolveAssetUrl(form.avatar, "", "users")}
                alt="User preview"
                className="h-16 w-16 rounded-full object-cover ring-2 ring-blue-100"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 text-lg font-semibold text-blue-700 ring-2 ring-blue-50">
                {getInitials(form.fullName)}
              </div>
            )}
            <div className="flex-1">
              <p className="text-sm font-medium text-slate-900">User Image</p>
              <p className="text-xs text-slate-500">Optional. Leave empty to use the default initials avatar.</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50">
                  <ImagePlus className="h-4 w-4" />
                  Choose Image
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                </label>
                {form.avatar && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setForm((prev) => ({ ...prev, avatar: "", avatarFile: null }))}>
                    <X className="mr-2 h-4 w-4" /> Remove
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Full Name *</label>
              <Input value={form.fullName} onChange={(e) => updateField("fullName", e.target.value)} required />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Email *</label>
              <Input type="email" value={form.email} onChange={(e) => updateField("email", e.target.value)} required />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Phone</label>
              <Input value={form.phone} onChange={(e) => updateField("phone", e.target.value)} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Password {editingUser ? "" : "*"}</label>
              <Input
                type="password"
                value={form.password}
                placeholder={editingUser ? "Leave blank to keep old password" : "Enter password"}
                onChange={(e) => updateField("password", e.target.value)}
                required={!editingUser}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Role</label>
              <Select disabled={!canAssignRole} value={form.roleId || "none"} onValueChange={(value) => updateField("roleId", value === "none" ? "" : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No role</SelectItem>
                  {roles.filter(role => role.status !== false || role.id === form.roleId).map((role) => (
                    <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Role Type</label>
              <Select disabled={Boolean(editingUser) && !canAssignRole} value={form.roleType} onValueChange={(value) => updateField("roleType", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {allowedRoleTypes.filter(type => type !== "ADMIN" || canAssignRole || editingUser?.roleType === "ADMIN").map((type) => (
                    <SelectItem key={type} value={type}>{type.replace("_", " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Department</label>
              <Select value={form.departmentId || "none"} onValueChange={(value) => updateField("departmentId", value === "none" ? "" : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No department</SelectItem>
                  {(departments || []).map((department) => (
                    <SelectItem key={department.id} value={department.id}>{department.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Select value={form.status} onValueChange={(value) => updateField("status", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.filter(status => !editingUser || status === editingUser.status || can(status === "ACTIVE" ? "users.status.activate" : "users.status.deactivate")).map((status) => (
                    <SelectItem key={status} value={status}>{status}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-blue-600 text-white hover:bg-blue-700">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingUser ? "Save Changes" : "Create User"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function UserDetailsDialog({ user, open, onOpenChange, departments = [] }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>User Details</DialogTitle>
          <DialogDescription>Profile, role and access information.</DialogDescription>
        </DialogHeader>
        {user && (
          <div className="app-ui-surface space-y-4">
            <div className="flex items-center gap-3 rounded-lg border bg-slate-50 p-4">
              <UserAvatar user={user} size="lg" />
              <div>
                <h3 className="font-semibold text-slate-900">{user.fullName}</h3>
                <p className="text-sm text-slate-500">{user.email}</p>
              </div>
            </div>
            <div className="grid gap-3 text-sm md:grid-cols-2">
              <div><span className="text-slate-500">User No:</span> <b>{user.userNo || "-"}</b></div>
              <div><span className="text-slate-500">Phone:</span> <b>{user.phone || "-"}</b></div>
              <div><span className="text-slate-500">Role:</span> <b>{user.role?.name || "-"}</b></div>
              <div><span className="text-slate-500">Role Type:</span> <b>{formatRoleType(user.roleType)}</b></div>
              <div><span className="text-slate-500">Department:</span> <b>{getDepartmentName(user, departments)}</b></div>
              <div><span className="text-slate-500">Status:</span> <b>{user.status || "-"}</b></div>
              <div><span className="text-slate-500">Joined:</span> <b>{formatDate(user.joinedAt)}</b></div>
              <div><span className="text-slate-500">Last Login:</span> <b>{formatDate(user.lastLoginAt)}</b></div>
              <div><span className="text-slate-500">Employee link:</span> <b>{user.employeeId ? "Linked" : "Not linked"}</b></div>
              <div><span className="text-slate-500">Permissions:</span> <b>{user.permissions?.length || 0}</b></div>
            </div>
            <div className="max-h-40 overflow-y-auto rounded-md border p-3">
              <div className="flex flex-wrap gap-2">
                {(user.permissions || []).map((permission) => (
                  <Badge key={permission} variant="secondary">{permission}</Badge>
                ))}
                {!user.permissions?.length && <span className="text-sm text-slate-500">No permission assigned.</span>}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function Users() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [summary, setSummary] = useState({ totalUsers: 0, activeUsers: 0, inactiveUsers: 0, suspendedUsers: 0 });
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const requestControllerRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [roleId, setRoleId] = useState("all");
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [viewingUser, setViewingUser] = useState(null);
  const [linkingUser, setLinkingUser] = useState(null);
  const currentUser = getStoredUser();

  const canCreate = can("users.create");
  const canUpdate = can("users.update");
  const canDelete = can("users.status.deactivate");
  const canManageTarget = user => user.id !== currentUser?.id && !user.isCompanyOwner && user.roleType !== "SUPER_ADMIN" && (user.roleType !== "ADMIN" || ["ADMIN", "SUPER_ADMIN"].includes(currentUser?.roleType));

  const loadRoles = async () => {
    try {
      const data = await getRoles({ limit: 100 });
      setRoles(data.roles || []);
    } catch (error) {
      console.error("Failed to load roles", error);
      appToast.error(error?.response?.data?.message || "Failed to load roles");
    }
  };

  const loadDepartments = async () => {
    try {
      const data = await getDepartments({ limit: 100 });
      setDepartments(data.departments || data.items || []);
    } catch (error) {
      console.error("Failed to load departments", error);
    }
  };

  const loadUsers = useCallback(async () => {
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;

    setLoading(true);
    setLoadError("");
    try {
      const data = await getUsers({
        search: search || undefined,
        status: status === "all" ? undefined : status,
        roleId: roleId === "all" ? undefined : roleId,
        page,
        limit: rowsPerPage,
      }, { signal: controller.signal });

      if (controller.signal.aborted) return;
      setUsers(data.users || []);
      setSummary(data.summary || { totalUsers: 0, activeUsers: 0, inactiveUsers: 0, suspendedUsers: 0 });
      setPagination(data.pagination || { total: 0, page, limit: rowsPerPage, totalPages: 1 });
    } catch (error) {
      if (controller.signal.aborted || error?.code === "ERR_CANCELED") return;
      console.error("Failed to load users", error);
      const message = error?.code === "ECONNABORTED"
        ? "The user request timed out. Please try again."
        : error?.response?.data?.message || "Failed to load users. Please try again.";
      setLoadError(message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [search, status, roleId, page, rowsPerPage]);

  useEffect(() => {
    loadRoles();
    loadDepartments();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadUsers();
    }, 250);
    return () => {
      clearTimeout(timer);
      requestControllerRef.current?.abort();
    };
  }, [loadUsers]);

  useEffect(() => {
    setSelectedUserIds((prev) => prev.filter((id) => users.some((user) => user.id === id)));
  }, [users]);

  const allSelectedOnPage =
    users.length > 0 && users.every((user) => selectedUserIds.includes(user.id));

  const someSelectedOnPage =
    users.some((user) => selectedUserIds.includes(user.id)) && !allSelectedOnPage;

  const handleToggleAllOnPage = (checked) => {
    if (checked) {
      setSelectedUserIds((prev) => Array.from(new Set([...prev, ...users.map((user) => user.id)])));
      return;
    }

    const pageIds = new Set(users.map((user) => user.id));
    setSelectedUserIds((prev) => prev.filter((id) => !pageIds.has(id)));
  };

  const handleToggleUser = (id, checked) => {
    setSelectedUserIds((prev) => {
      if (checked) {
        if (prev.includes(id)) return prev;
        return [...prev, id];
      }

      return prev.filter((item) => item !== id);
    });
  };

  const stats = useMemo(() => {
    const total = summary.totalUsers ?? pagination.total ?? users.length;
    const active = summary.activeUsers ?? users.filter((user) => user.status === "ACTIVE").length;
    const inactive = summary.inactiveUsers ?? users.filter((user) => user.status === "INACTIVE").length;
    const suspended = summary.suspendedUsers ?? users.filter((user) => user.status === "SUSPENDED").length;
    return { total, active, inactive, suspended };
  }, [users, pagination.total, summary]);

  const userCapacity = getSubscriptionCapacity("users", stats.active);

  const openCreate = () => {
    if (userCapacity.reached) {
      appToast.error(`Your current plan allows up to ${userCapacity.limit} active users.`);
      return;
    }
    setEditingUser(null);
    setDialogOpen(true);
  };

  const openEdit = (user) => {
    setEditingUser(user);
    setDialogOpen(true);
  };

  const handleSubmit = async (payload) => {
    if (!can(editingUser ? "users.update" : "users.create")) return;
    if (editingUser && (!canManageTarget(editingUser) || (payload.status !== undefined && payload.status !== editingUser.status && !can(payload.status === "ACTIVE" ? "users.status.activate" : "users.status.deactivate")))) return;
    setSaving(true);
    try {
      if (editingUser) {
        await updateUser(editingUser.id, payload);
        appToast.success("User updated successfully");
      } else {
        await createUser(payload);
        appToast.success("User created successfully");
      }
      setDialogOpen(false);
      await loadUsers();
    } catch (error) {
      console.error("Failed to save user", error);
      appToast.error(error?.response?.data?.message || "Failed to save user");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user) => {
    if (!canManageTarget(user) || !can("users.status.deactivate") || !window.confirm(`Deactivate ${user.fullName}?`) || !can("users.status.deactivate")) return;
    try {
      await deleteUser(user.id);
      appToast.success("User deactivated successfully");
      await loadUsers();
    } catch (error) {
      console.error("Failed to deactivate user", error);
      appToast.error(error?.response?.data?.message || "Failed to deactivate user");
    }
  };

  return (
    <div className="app-ui-surface space-y-4">
      <ProductsDate />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <ProductHeader title="User Management" breadcrumbs={[{ label: "Dashboard" }, { label: "User Management", active: true }]} />
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Manage login users, status and assigned roles.</p>
        </div>
        {canCreate && (
          <div className="flex flex-col items-end gap-1">
            <Button
              onClick={openCreate}
              disabled={userCapacity.reached}
              title={userCapacity.reached ? `Plan limit reached (${userCapacity.limit} active users)` : "Add User"}
              className="bg-blue-600 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="mr-2 h-4 w-4" /> Add User
            </Button>
            {userCapacity.limit && (
              <span className="text-xs text-slate-500">
                {stats.active}/{userCapacity.limit} active users
              </span>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
        <StatCard title="Total Users" value={stats.total} sub="All login users" icon={<UsersIcon className="h-5 w-5" />} tone="blue" />
        <StatCard title="Active Users" value={stats.active} sub="Can login now" icon={<UserCheck className="h-5 w-5" />} tone="green" />
        <StatCard title="Inactive Users" value={stats.inactive} sub="Access disabled" icon={<UserX className="h-5 w-5" />} tone="amber" />
        <StatCard title="Suspended" value={stats.suspended} sub="Blocked users" icon={<Shield className="h-5 w-5" />} tone="red" />
      </div>

      <div className="rounded-md border bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3 p-3">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search name, email, phone"
              className="pl-8"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select value={roleId} onValueChange={(value) => { setRoleId(value); setPage(1); }}>
            <SelectTrigger className="w-[190px]">
              <SelectValue placeholder="All Roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              {roles.map((role) => (
                <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
            <SelectTrigger className="w-[170px]">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {STATUS_OPTIONS.map((item) => (
                <SelectItem key={item} value={item}>{item}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-100 dark:bg-slate-800">
                <TableHead className="w-10">
                  <Checkbox
                    aria-label="Select all users on page"
                    checked={allSelectedOnPage ? true : someSelectedOnPage ? "indeterminate" : false}
                    onCheckedChange={handleToggleAllOnPage}
                  />
                </TableHead>
                <TableHead>User</TableHead>
                <TableHead>User ID</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Role Type</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined Date</TableHead>
                <TableHead>Last Login</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={11} className="h-32 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-blue-600" />
                  </TableCell>
                </TableRow>
              ) : loadError ? (
                <TableRow>
                  <TableCell colSpan={11} className="h-40 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <p className="text-sm text-red-600">{loadError}</p>
                      <Button type="button" variant="outline" onClick={loadUsers}>
                        Retry
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} className="h-32 text-center text-slate-500">No users found.</TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <Checkbox
                        aria-label={`Select ${user.fullName}`}
                        checked={selectedUserIds.includes(user.id)}
                        onCheckedChange={(checked) => handleToggleUser(user.id, checked)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <UserAvatar user={user} />
                        <div>
                          <p className="font-medium text-slate-900">{user.fullName}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium text-slate-600">{user.userNo || "-"}</TableCell>
                    <TableCell>
                      <div className="space-y-1 text-sm text-slate-600">
                        <p className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {user.email}</p>
                        <p className="flex items-center gap-1"><PhoneCall className="h-3.5 w-3.5" /> {user.phone || "-"}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={roleBadgeClass(user.role?.name)}>{user.role?.name || "No Role"}</Badge>
                    </TableCell>
                    <TableCell>{formatRoleType(user.roleType)}</TableCell>
                    <TableCell>{getDepartmentName(user, departments)}</TableCell>
                    <TableCell>
                      <Badge className={statusBadgeClass(user.status)}>{user.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-slate-600">
                        <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                        {formatDate(user.joinedAt)}
                      </span>
                    </TableCell>
                    <TableCell className="font-medium text-slate-600">{formatRelativeTime(user.lastLoginAt)}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem className="gap-2" onClick={() => setViewingUser(user)}>
                            <Eye className="h-4 w-4" /> View
                          </DropdownMenuItem>
                          {canUpdate && canManageTarget(user) && (
                            <DropdownMenuItem className="gap-2" onClick={() => openEdit(user)}>
                              <Edit className="h-4 w-4" /> Edit
                            </DropdownMenuItem>
                          )}
                          {canUpdate && canManageTarget(user) && can("hrm.employees.view") && can("hrm.employees.update") && currentUser?.companyId && user.companyId === currentUser.companyId && user.id !== currentUser.id && user.roleType !== "SUPER_ADMIN" && user.status === "ACTIVE" && !user.employeeId && (
                            <DropdownMenuItem className="gap-2" onClick={() => setLinkingUser(user)}>
                              <UserCheck className="h-4 w-4" /> Link employee
                            </DropdownMenuItem>
                          )}
                          {canDelete && canManageTarget(user) && (
                            <DropdownMenuItem className="gap-2 text-destructive" onClick={() => handleDelete(user)}>
                              <Trash2 className="h-4 w-4" /> Deactivate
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-t p-3 text-sm text-slate-500">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <Select value={String(rowsPerPage)} onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}>
              <SelectTrigger className="h-9 w-[80px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[10, 20, 50].map((item) => (
                  <SelectItem key={item} value={String(item)}>{item}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((prev) => Math.max(prev - 1, 1))}>Prev</Button>
            <span>Page {pagination.page || page} of {pagination.totalPages || 1}</span>
            <Button variant="outline" size="sm" disabled={page >= (pagination.totalPages || 1)} onClick={() => setPage((prev) => prev + 1)}>Next</Button>
          </div>
        </div>
      </div>

      <UserFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingUser={editingUser}
        roles={roles}
        departments={departments}
        onSubmit={handleSubmit}
        saving={saving}
        currentUser={currentUser}
      />
      {linkingUser && <EmployeeLinkDialog key={linkingUser.id} user={linkingUser} onClose={() => setLinkingUser(null)} onLinked={() => { setLinkingUser(null); appToast.success("Employee linked. Ask the user to sign in again."); loadUsers(); }} />}
      <UserDetailsDialog user={viewingUser} open={Boolean(viewingUser)} onOpenChange={(open) => !open && setViewingUser(null)} departments={departments} />
      <Footer />
    </div>
  );
}
