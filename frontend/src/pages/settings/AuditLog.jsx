import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  DatabaseZap,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { appToast } from "@/components/ui/AppToast";
import { createAuditHistoryGuard } from "@/utils/auditHistoryAccess";
import { deleteAuditLog, getAuditLogs, pruneAuditLogs } from "@/services/auditLogService";

const formatDateTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const statCards = [
  { key: "total", label: "Total Logs", icon: Activity, tone: "blue" },
  { key: "success", label: "Successful", icon: CheckCircle2, tone: "green" },
  { key: "failed", label: "Failed", icon: AlertCircle, tone: "red" },
];

const toneMap = {
  blue: "border-blue-100 bg-blue-50 text-blue-700",
  green: "border-emerald-100 bg-emerald-50 text-emerald-700",
  red: "border-rose-100 bg-rose-50 text-rose-700",
};

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({ total: 0, success: 0, failed: 0 });
  const [modules, setModules] = useState([]);
  const [actions, setActions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [module, setModule] = useState("all");
  const [action, setAction] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [allowed] = useState(() => createAuditHistoryGuard());
  const canDelete = allowed("delete");
  const canPrune = allowed("prune");

  const params = useMemo(
    () => ({
      page,
      limit: pagination.limit || 20,
      search: search || undefined,
      module: module === "all" ? undefined : module,
      action: action === "all" ? undefined : action,
      status: status === "all" ? undefined : status,
    }),
    [action, module, page, pagination.limit, search, status]
  );

  const loadLogs = useCallback(async () => {
    if (!allowed("view")) return;
    setLoading(true);
    try {
      const data = await getAuditLogs(params);
      if (!allowed("view")) return;
      setLogs(data.logs || []);
      setStats(data.stats || { total: 0, success: 0, failed: 0 });
      setModules(data.modules || []);
      setActions(data.actions || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
    } catch (error) {
      console.error("Failed to load audit logs", error);
      appToast.error(error?.response?.data?.message || "Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  }, [params, allowed]);

  useEffect(() => {
    const timer = setTimeout(loadLogs, 250);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  const handleDelete = async (log) => {
    if (!allowed("delete") || !window.confirm("Delete this audit log?") || !allowed("delete")) return;
    try {
      await deleteAuditLog(log.id);
      appToast.success("Audit log deleted successfully");
      await loadLogs();
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to delete audit log");
    }
  };

  const handlePrune = async () => {
    if (!allowed("prune") || !window.confirm("Delete audit logs older than 90 days?") || !allowed("prune")) return;
    try {
      const data = await pruneAuditLogs(90);
      appToast.success(`${data?.deletedCount || 0} old audit logs deleted`);
      await loadLogs();
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to delete old audit logs");
    }
  };

  return (
    <div className="space-y-4">
      <ProductsDate />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-blue-700" />
            <h1 className="text-xl font-semibold text-blue-800">Audit Log</h1>
          </div>
          <p className="text-sm text-slate-500">Track important user actions, settings changes and data updates.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={loadLogs} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          {canPrune && (
            <Button variant="outline" className="text-rose-600 hover:text-rose-700" onClick={handlePrune}>
              <DatabaseZap className="mr-2 h-4 w-4" /> Prune 90d+
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(210px,1fr))]">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.key} className={`rounded-xl border p-5 ${toneMap[card.tone]}`}>
              <Icon className="mb-3 h-5 w-5" />
              <p className="text-sm text-slate-500">{card.label}</p>
              <h3 className="mt-1 text-2xl font-bold text-slate-900">{Number(stats[card.key] || 0)}</h3>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3 p-3">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search module, user, path"
              className="pl-8"
              value={search}
              onChange={(event) => {
                setPage(1);
                setSearch(event.target.value);
              }}
            />
          </div>

          <Select value={module} onValueChange={(value) => { setPage(1); setModule(value); }}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Modules" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Modules</SelectItem>
              {modules.map((item) => <SelectItem key={item.name} value={item.name}>{item.name}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={action} onValueChange={(value) => { setPage(1); setAction(value); }}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="All Actions" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              {actions.map((item) => <SelectItem key={item.name} value={item.name}>{item.name}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={status} onValueChange={(value) => { setPage(1); setStatus(value); }}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="All Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="SUCCESS">Success</SelectItem>
              <SelectItem value="FAILED">Failed</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-100 dark:bg-slate-800">
                <TableHead>Time</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Module</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Path</TableHead>
                <TableHead>Description</TableHead>
                {canDelete && <TableHead className="text-right">Action</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={canDelete ? 8 : 7} className="h-32 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-blue-600" />
                  </TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={canDelete ? 8 : 7} className="h-32 text-center text-slate-500">No audit logs found.</TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(log.createdAt)}</TableCell>
                    <TableCell>
                      <p className="font-medium text-slate-800">{log.userName || "System"}</p>
                      <p className="text-xs text-slate-500">{log.roleName || "-"}</p>
                    </TableCell>
                    <TableCell><Badge variant="outline">{log.module}</Badge></TableCell>
                    <TableCell>{log.action}</TableCell>
                    <TableCell>
                      <Badge className={log.status === "SUCCESS" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}>
                        {log.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate text-xs text-slate-500">{log.path || "-"}</TableCell>
                    <TableCell className="max-w-[260px] truncate">{log.description || "-"}</TableCell>
                    {canDelete && (
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-600" onClick={() => handleDelete(log)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t p-3 text-sm text-slate-500">
          <span>Showing page {pagination.page} of {pagination.totalPages} · {pagination.total} logs</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((prev) => Math.max(1, prev - 1))}>Prev</Button>
            <Button variant="outline" size="sm" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((prev) => prev + 1)}>Next</Button>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
