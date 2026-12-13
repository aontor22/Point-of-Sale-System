import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Edit,
  Eye,
  KeyRound,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
  Shield,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ProductHeader from "@/components/ui/ProductHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
import { cloneRole, createRole, deleteRole, getPermissions, getRoles, updateRole } from "@/services/roleService";
import { can, getStoredUser, getUserPermissions } from "@/utils/permissions";
import { ROLE_PRESETS } from "./rolePresets.js";
import { appToast } from "@/components/ui/AppToast";

const mayDelegate = key => {
  const actor = getStoredUser();
  if (!actor?.id) return false;
  if (actor.roleType === "SUPER_ADMIN") return !actor.companyId || !(key === "*" || key === "all" || (key === "superadmin" || key.startsWith("superadmin.")));
  if (key === "*" || key === "all" || (key === "superadmin" || key.startsWith("superadmin."))) return false;
  return can(key) && (!(key.endsWith(".manage") || key.includes("*")) || getUserPermissions(actor).includes(key));
};

const emptyForm = {
  name: "",
  slug: "",
  description: "",
  status: true,
  permissions: [],
};

const moduleLabel = (module = "") =>
  String(module)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const actionLabel = (action = "") =>
  String(action)
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

function StatCard({ title, value, sub, icon, tone = "blue" }) {
  const toneMap = {
    blue: "bg-blue-50 text-blue-600 border-blue-100",
    green: "bg-emerald-50 text-emerald-600 border-emerald-100",
    purple: "bg-purple-50 text-purple-600 border-purple-100",
    amber: "bg-amber-50 text-amber-600 border-amber-100",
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

function RoleFormDialog({ open, onOpenChange, editingRole, permissions, groupedPermissions, onSubmit, saving }) {
  const [form, setForm] = useState(emptyForm);
  const [permissionSearch, setPermissionSearch] = useState("");

  useEffect(() => {
    if (editingRole) {
      setForm({
        name: editingRole.name || "",
        slug: editingRole.slug || "",
        description: editingRole.description || "",
        status: editingRole.status !== false,
        permissions: (editingRole.permissions || []).map((permission) => permission.key || permission),
      });
    } else {
      setForm(emptyForm);
    }

    setPermissionSearch("");
  }, [editingRole, open]);

  const writePermission = editingRole ? "roles.update" : "roles.create";
  const permissionSet = useMemo(() => new Set(form.permissions), [form.permissions]);

  const filteredGroupedPermissions = useMemo(() => {
    const searchValue = permissionSearch.trim().toLowerCase();
    const retained = new Set((editingRole?.permissions || []).map(p => p.key || p));
    return Object.entries(groupedPermissions || {}).reduce((acc, [module, modulePermissions]) => {
      const moduleMatches = moduleLabel(module).toLowerCase().includes(searchValue) || String(module).toLowerCase().includes(searchValue);
      const filteredPermissions = (modulePermissions || []).filter((permission) => {
        if (permission.key === "auditLogs.export" && !retained.has(permission.key)) return false;
        return (
          !searchValue || moduleMatches ||
          actionLabel(permission.action).toLowerCase().includes(searchValue) ||
          String(permission.key || "").toLowerCase().includes(searchValue)
        );
      });

      if (filteredPermissions.length) {
        acc[module] = filteredPermissions;
      }

      return acc;
    }, {});
  }, [groupedPermissions, permissionSearch, editingRole]);

  const visibleModuleKeys = Object.keys(filteredGroupedPermissions || {});

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const togglePermission = (key, checked) => {
    if (!can(writePermission) || !mayDelegate(key)) return;
    setForm((prev) => {
      const next = new Set(prev.permissions);
      if (checked) next.add(key);
      else next.delete(key);
      return { ...prev, permissions: Array.from(next) };
    });
  };

  const toggleModule = (module, checked) => {
    if (!can(writePermission)) return;
    const items = (filteredGroupedPermissions[module] || []).filter(item => mayDelegate(item.key));
    setForm((prev) => {
      const next = new Set(prev.permissions);
      items.forEach((permission) => {
        if (checked) next.add(permission.key);
        else next.delete(permission.key);
      });
      return { ...prev, permissions: Array.from(next) };
    });
  };

  const moduleCheckedState = (module) => {
    const items = (filteredGroupedPermissions[module] || []).filter(item => mayDelegate(item.key));
    if (!items.length) return false;
    const checkedCount = items.filter((permission) => permissionSet.has(permission.key)).length;
    if (checkedCount === 0) return false;
    if (checkedCount === items.length) return true;
    return "indeterminate";
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!can(writePermission) || !form.permissions.every(mayDelegate)) { appToast.error("Permission delegation changed. Refresh before saving."); return; }
    onSubmit({
      name: form.name,
      slug: form.slug,
      description: form.description,
      status: form.status,
      permissions: form.permissions,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto overflow-x-hidden"
        style={{ width: "min(96vw, 1120px)", maxWidth: "1120px" }}
      >
        <DialogHeader>
          <DialogTitle>{editingRole ? "Edit Role" : "Add Role"}</DialogTitle>
          <DialogDescription>
            Create role and assign module-wise permissions.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {!editingRole && (
            <fieldset className="space-y-2 rounded-lg border p-3">
              <legend className="px-1 text-sm font-medium">Optional role template</legend>
              <p className="text-xs text-slate-500">Select a starting permission set. Review every grant before saving; no role is created by selecting a template.</p>
              <div className="flex flex-wrap gap-2">
                {ROLE_PRESETS.map(preset => {
                  const keys = new Set((permissions || []).map(item => item.key));
                  const allowed = can(writePermission) && preset.permissionKeys.every(key => keys.has(key) && mayDelegate(key));
                  return (
                    <Button type="button" key={preset.id} variant="outline" size="sm"
                      disabled={saving || !allowed}
                      onClick={() => {
                        const currentKeys = new Set((permissions || []).map(item => item.key));
                        if (!can(writePermission) || !preset.permissionKeys.every(key => currentKeys.has(key) && mayDelegate(key))) return;
                        if (form.permissions.length && !window.confirm("Replace the current draft permission selection with this template?")) return;
                        setForm(prev => ({ ...prev, name: prev.name || preset.name, permissions: [...preset.permissionKeys] }));
                      }}>
                      {preset.name} ({preset.permissionKeys.length})
                    </Button>
                  );
                })}
              </div>
            </fieldset>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Role Name *</label>
              <Input value={form.name} onChange={(e) => updateField("name", e.target.value)} required disabled={editingRole?.isSystem} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Slug</label>
              <Input value={form.slug} onChange={(e) => updateField("slug", e.target.value)} placeholder="Auto generated if empty" disabled={editingRole?.isSystem} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-medium">Description</label>
              <Textarea value={form.description} onChange={(e) => updateField("description", e.target.value)} rows={3} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Select value={form.status ? "true" : "false"} onValueChange={(value) => updateField("status", value === "true")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">Active</SelectItem>
                  <SelectItem value="false">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Selected Permissions</label>
              <div className="rounded-md border px-3 py-2 text-sm font-semibold text-blue-700">
                {form.permissions.length} / {permissions.length} selected
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200">
            <div className="space-y-3 border-b bg-slate-50 px-4 py-3">
              <div>
                <h3 className="font-semibold text-slate-900">Permission Matrix</h3>
                <p className="text-sm text-slate-500">Select the actions this role can perform.</p>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={permissionSearch}
                  onChange={(event) => setPermissionSearch(event.target.value)}
                  placeholder="Search module, action or permission key"
                  className="h-10 pl-9"
                />
              </div>
            </div>

            <div className="max-h-[46vh] overflow-y-auto divide-y divide-slate-200">
              {visibleModuleKeys.length === 0 && (
                <div className="p-6 text-center text-sm text-slate-500">
                  No permissions matched your search.
                </div>
              )}

              {visibleModuleKeys.map((module) => {
                const allModulePermissions = groupedPermissions[module] || [];
                const modulePermissions = filteredGroupedPermissions[module] || [];
                const selectedCount = allModulePermissions.filter((permission) => permissionSet.has(permission.key)).length;

                return (
                  <div key={module} className="grid gap-3 p-4 lg:grid-cols-[220px_1fr]">
                    <div className="flex min-w-0 items-start justify-between gap-3 lg:block">
                      <label className="flex min-w-0 items-start gap-2 font-semibold text-slate-800">
                        <Checkbox
                          className="mt-0.5"
                          checked={moduleCheckedState(module)}
                          onCheckedChange={(checked) => toggleModule(module, checked === true)}
                        />
                        <span className="min-w-0">
                          <span className="block truncate">{moduleLabel(module)}</span>
                          {module === "messages" && <span className="block text-xs font-normal text-slate-500">Master View OFF disables messaging. Delete removes the shared message for both participants.</span>}
                          {module === "notifications" && <span className="block text-xs font-normal text-slate-500">Master View OFF disables optional notices; category and module rights are also required.</span>}
                          <span className="mt-1 block text-xs font-normal text-slate-500">
                            {selectedCount} / {allModulePermissions.length} selected
                          </span>
                        </span>
                      </label>
                    </div>

                    <div className="min-w-0 space-y-3">
                      {(module === "notifications" ? [
                        ["Master access", ["view"]],
                        ["General", ["general.view", "announcements.view"]],
                        ["Sales & POS", ["sales.view", "pos.view", "sales-returns.view"]],
                        ["Inventory & Stock", ["low-stock.view", "expiry.view", "stock-transfer.view", "stock-adjustment.view"]],
                        ["Purchases", ["purchase.view", "purchase-returns.view", "suppliers.view"]],
                        ["Finance & Accounting", ["payments.view", "bank-transfer.view", "accounting.view", "financial.view"]],
                        ["HRM & Payroll", ["employees.view", "attendance.view", "leaves.view", "overtime.view", "payroll.view"]],
                        ["System & Administration", ["audit.view", "backup.view", "users.view", "roles.view", "legacy.view"]],
                        ["Notification Actions", ["read", "read-all", "delete", "dismiss", "send-self", "send-others"]],
                      ].map(([title, actions]) => ({title, items:modulePermissions.filter(p => actions.includes(p.action))})).filter(g=>g.items.length) : [{title:null,items:modulePermissions}]).map(group => (
                        <div key={group.title || module}>
                          {group.title && <p className="mb-2 text-xs font-semibold text-slate-600">{group.title}</p>}
                          <div className="grid min-w-0 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                      {group.items.map((permission) => (
                        <label
                          key={permission.key}
                          title={permission.key}
                          className="flex min-w-0 items-start gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm transition-colors hover:bg-slate-50"
                        >
                          <Checkbox
                            className="mt-0.5 shrink-0"
                            checked={permissionSet.has(permission.key)}
                            disabled={!mayDelegate(permission.key)}
                            onCheckedChange={(checked) => togglePermission(permission.key, checked === true)}
                          />
                          <span className="min-w-0 flex-1 leading-tight">
                            <span className="block truncate font-medium text-slate-800">{permission.key === "auditLogs.export" ? "Deprecated — no export endpoint" : permission.key === "notifications.view" ? "Master notification access" : actionLabel(permission.action)}</span>
                            <span className="block truncate text-[11px] text-slate-500">{permission.key}</span>
                          </span>
                        </label>
                      ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-blue-600 text-white hover:bg-blue-700">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingRole ? "Save Role" : "Create Role"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RoleDetailsDialog({ role, open, onOpenChange }) {
  const grouped = useMemo(() => {
    return (role?.permissions || []).reduce((acc, permission) => {
      if (!acc[permission.module]) acc[permission.module] = [];
      acc[permission.module].push(permission);
      return acc;
    }, {});
  }, [role]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Role Details</DialogTitle>
          <DialogDescription>Assigned users and permissions.</DialogDescription>
        </DialogHeader>
        {role && (
          <div className="app-ui-surface space-y-4">
            <div className="rounded-lg border bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{role.name}</h3>
                  <p className="text-sm text-slate-500">{role.description || "No description"}</p>
                </div>
                <div className="flex gap-2">
                  <Badge variant="secondary">{role.slug}</Badge>
                  <Badge className={role.status ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-700 hover:bg-slate-100"}>
                    {role.status ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>
              <div className="mt-3 grid gap-3 text-sm md:grid-cols-3">
                <div><span className="text-slate-500">Users:</span> <b>{role.usersCount || 0}</b></div>
                <div><span className="text-slate-500">Permissions:</span> <b>{role.permissions?.length || 0}</b></div>
                <div><span className="text-slate-500">Created:</span> <b>{formatDate(role.createdAt)}</b></div>
              </div>
            </div>

            {Object.keys(grouped).length === 0 ? (
              <div className="rounded-md border p-4 text-sm text-slate-500">No permissions assigned.</div>
            ) : (
              Object.keys(grouped).map((module) => (
                <div key={module} className="rounded-md border p-4">
                  <h4 className="mb-3 font-semibold text-slate-900">{moduleLabel(module)}</h4>
                  <div className="flex flex-wrap gap-2">
                    {grouped[module].map((permission) => (
                      <Badge key={permission.key} variant="secondary">{permission.key}</Badge>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function RolesPermission() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [groupedPermissions, setGroupedPermissions] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [viewingRole, setViewingRole] = useState(null);

  const canCreate = can("roles.create");
  const canUpdate = can("roles.update");
  const canClone = can("roles.clone");
  const canDelete = can("roles.delete");
  const roleOwner = useRef(JSON.stringify([getStoredUser()?.id, getStoredUser()?.companyId, getStoredUser()?.authVersion])).current;
  const sameOwner = () => roleOwner === JSON.stringify([getStoredUser()?.id, getStoredUser()?.companyId, getStoredUser()?.authVersion]);
  const mutable = role => getStoredUser()?.roleType === "SUPER_ADMIN" || (!role.isSystem && role.companyId === getStoredUser()?.companyId && role.id !== getStoredUser()?.roleId && (role.permissions || []).every(p => mayDelegate(p.key || p)));

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [roleData, permissionData] = await Promise.all([
        getRoles({ search: search || undefined, status: status === "all" ? undefined : status }),
        getPermissions(),
      ]);
      setRoles(roleData.roles || []);
      setPermissions(permissionData.permissions || []);
      setGroupedPermissions(permissionData.grouped || {});
    } catch (error) {
      console.error("Failed to load roles", error);
      appToast.error(error?.response?.data?.message || "Failed to load roles and permissions");
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    const timer = setTimeout(loadData, 250);
    return () => clearTimeout(timer);
  }, [loadData]);

  const stats = useMemo(() => {
    const active = roles.filter((role) => role.status).length;
    const system = roles.filter((role) => role.isSystem).length;
    const assignedUsers = roles.reduce((sum, role) => sum + Number(role.usersCount || 0), 0);
    return { total: roles.length, active, system, assignedUsers };
  }, [roles]);

  const openCreate = () => {
    if (!sameOwner() || !can("roles.create")) return;
    setEditingRole(null);
    setDialogOpen(true);
  };

  const openEdit = (role) => {
    if (!sameOwner() || !can("roles.update") || !mutable(role)) return;
    setEditingRole(role);
    setDialogOpen(true);
  };

  const handleSubmit = async (payload) => {
    if (!sameOwner() || !can(editingRole ? "roles.update" : "roles.create") || (editingRole && !mutable(editingRole)) || !payload.permissions.every(mayDelegate)) return;
    setSaving(true);
    try {
      if (editingRole) {
        await updateRole(editingRole.id, payload);
        appToast.success("Role updated successfully");
      } else {
        await createRole(payload);
        appToast.success("Role created successfully");
      }
      setDialogOpen(false);
      await loadData();
    } catch (error) {
      console.error("Failed to save role", error);
      appToast.error(error?.response?.data?.message || "Failed to save role");
    } finally {
      setSaving(false);
    }
  };

  const handleClone = async (role) => {
    if (!sameOwner() || !can("roles.clone") || !(role.permissions || []).every(p => mayDelegate(p.key || p))) return;
    const omitsDeprecated = (role.permissions || []).some(p => (p.key || p) === "auditLogs.export");
    if (omitsDeprecated && !window.confirm("The deprecated auditLogs.export grant has no export endpoint and will not be copied. Continue?")) return;
    const name = window.prompt("New role name", `${role.name} Copy`);
    if (!name || !sameOwner() || !can("roles.clone")) return;

    try {
      await cloneRole(role.id, { name });
      appToast.success("Role cloned successfully");
      await loadData();
    } catch (error) {
      console.error("Failed to clone role", error);
      appToast.error(error?.response?.data?.message || "Failed to clone role");
    }
  };

  const handleDelete = async (role) => {
    if (!sameOwner() || !can("roles.delete") || !mutable(role)) return;
    if (!window.confirm(`Delete role ${role.name}?`) || !sameOwner() || !can("roles.delete")) return;
    try {
      await deleteRole(role.id);
      appToast.success("Role deleted successfully");
      await loadData();
    } catch (error) {
      console.error("Failed to delete role", error);
      appToast.error(error?.response?.data?.message || "Failed to delete role");
    }
  };

  return (
    <div className="app-ui-surface space-y-4">
      <ProductsDate />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <ProductHeader title="Roles & Permissions" breadcrumbs={[{ label: "Dashboard" }, { label: "Roles & Permissions", active: true }]} />
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Create roles and control module-wise access.</p>
        </div>
        {canCreate && (
          <Button onClick={openCreate} className="bg-blue-600 text-white hover:bg-blue-700">
            <Plus className="mr-2 h-4 w-4" /> Add Role
          </Button>
        )}
      </div>

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
        <StatCard title="Total Roles" value={stats.total} sub="All available roles" icon={<Shield className="h-5 w-5" />} tone="blue" />
        <StatCard title="Active Roles" value={stats.active} sub="Can be assigned" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
        <StatCard title="System Roles" value={stats.system} sub="Protected defaults" icon={<KeyRound className="h-5 w-5" />} tone="purple" />
        <StatCard title="Assigned Users" value={stats.assignedUsers} sub="Users with roles" icon={<Users className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="rounded-md border bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3 p-3">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search role name, slug"
              className="pl-8"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-[170px]">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-100 dark:bg-slate-800">
                <TableHead>Role</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Users</TableHead>
                <TableHead>Permissions</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-blue-600" />
                  </TableCell>
                </TableRow>
              ) : roles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-slate-500">No roles found.</TableCell>
                </TableRow>
              ) : (
                roles.map((role) => (
                  <TableRow key={role.id}>
                    <TableCell>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-900">{role.name}</p>
                          {role.isSystem && <Badge variant="secondary">System</Badge>}
                        </div>
                        <p className="max-w-md truncate text-xs text-slate-500">{role.description || "No description"}</p>
                      </div>
                    </TableCell>
                    <TableCell><Badge variant="outline">{role.slug}</Badge></TableCell>
                    <TableCell>{role.usersCount || 0}</TableCell>
                    <TableCell>{role.permissions?.length || 0}</TableCell>
                    <TableCell>
                      <Badge className={role.status ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-700 hover:bg-slate-100"}>
                        {role.status ? <CheckCircle2 className="mr-1 h-3 w-3" /> : <XCircle className="mr-1 h-3 w-3" />}
                        {role.status ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatDate(role.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem className="gap-2" onClick={() => setViewingRole(role)}>
                            <Eye className="h-4 w-4" /> View
                          </DropdownMenuItem>
                          {canUpdate && mutable(role) && (
                            <DropdownMenuItem className="gap-2" onClick={() => openEdit(role)}>
                              <Edit className="h-4 w-4" /> Edit
                            </DropdownMenuItem>
                          )}
                          {canClone && (role.permissions || []).every(p => mayDelegate(p.key || p)) && (
                            <DropdownMenuItem className="gap-2" onClick={() => handleClone(role)}>
                              <Copy className="h-4 w-4" /> Clone
                            </DropdownMenuItem>
                          )}
                          {canDelete && mutable(role) && !role.isSystem && (
                            <DropdownMenuItem className="gap-2 text-destructive" onClick={() => handleDelete(role)}>
                              <Trash2 className="h-4 w-4" /> Delete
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
      </div>

      <RoleFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingRole={editingRole}
        permissions={permissions}
        groupedPermissions={groupedPermissions}
        onSubmit={handleSubmit}
        saving={saving}
      />
      <RoleDetailsDialog role={viewingRole} open={Boolean(viewingRole)} onOpenChange={(open) => !open && setViewingRole(null)} />
      <Footer />
    </div>
  );
}
