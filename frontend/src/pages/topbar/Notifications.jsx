import React, { useEffect, useState } from "react";
import ProductHeader from "@/components/ui/ProductHeader";
import Footer from "@/components/ui/Footer";
import { Bell, CheckCheck, RefreshCcw, Search, Trash2 } from "lucide-react";
import { getStoredUser, hasPermission } from "@/utils/permissions";
import { appToast } from "@/components/ui/AppToast";
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/services/topbarService";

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

const getBadgeClass = (type = "INFO") => {
  const value = String(type || "INFO").toUpperCase();
  if (value === "SUCCESS") return "bg-green-100 text-green-700";
  if (value === "WARNING") return "bg-yellow-100 text-yellow-700";
  if (value === "ERROR") return "bg-red-100 text-red-700";
  return "bg-blue-100 text-blue-700";
};

export default function Notifications() {
  const [originalActor] = useState(() => getStoredUser());
  const sameActor = () => {
    const current = getStoredUser();
    return Boolean(originalActor?.id && current?.id === originalActor.id && current.companyId === originalActor.companyId && current.authVersion === originalActor.authVersion);
  };
  const allowed = action => sameActor() && hasPermission("notifications.view") && hasPermission(`notifications.${action}`);
  const [notifications, setNotifications] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [unreadCount, setUnreadCount] = useState(0);
  const [sharedCount, setSharedCount] = useState(0);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const loadNotifications = async (page = 1) => {
    if (!sameActor()) return;
    try {
      setLoading(true);
      const data = await getNotifications({ page, limit: pagination.limit });
      if (!sameActor()) return;
      setNotifications(data?.notifications || []);
      setPagination(data?.pagination || { page, limit: pagination.limit, total: 0, totalPages: 1 });
      setUnreadCount(Number(data?.unreadCount || 0));
      setSharedCount(Number(data?.sharedCount || 0));
    } catch (error) {
      setNotifications([]); setUnreadCount(0); setSharedCount(0); setPagination({page:1,limit:20,total:0,totalPages:1});
      appToast.error(error?.response?.data?.message || "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications(1);

    const handleTopbarRefresh = () => loadNotifications(1);
    window.addEventListener("zensoft:topbar-refresh", handleTopbarRefresh);
    const clear = () => { setNotifications([]); setUnreadCount(0); setSharedCount(0); setPagination({page:1,limit:20,total:0,totalPages:1}); };
    window.addEventListener("zensoft:auth-changed", clear);
    window.addEventListener("storage", clear);

    return () => { window.removeEventListener("zensoft:topbar-refresh", handleTopbarRefresh); window.removeEventListener("zensoft:auth-changed", clear); window.removeEventListener("storage", clear); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredNotifications = notifications.filter((item) => {
    if (!hasPermission("notifications.view") && item.category !== "account-security") return false;
    const value = `${item.title || ""} ${item.message || ""} ${item.type || ""}`.toLowerCase();
    return value.includes(search.toLowerCase());
  });

  const handleRead = async (item) => {
    if (!allowed("read") || item.category === "account-security") return;
    try {
      if (item.userId != null && !item.isRead) {
        await markNotificationRead(item.id);
        loadNotifications(pagination.page || 1);
      }
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to update notification");
    }
  };

  const handleReadAll = async () => {
    if (!allowed("read-all")) return;
    try {
      await markAllNotificationsRead();
      if (!sameActor()) return;
      appToast.success("All personal notifications marked as read");
      loadNotifications(pagination.page || 1);
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to update notifications");
    }
  };

  const handleDelete = async (item) => {
    if (item.category === "account-security" || !allowed(item.userId == null ? "dismiss" : "delete")) return;
    try {
      await deleteNotification(item.id);
      if (!sameActor()) return;
      appToast.success(item.userId == null ? "Shared notification dismissed for you" : "Notification deleted successfully");
      loadNotifications(pagination.page || 1);
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to delete notification");
    }
  };

  if (!sameActor()) return null;

  return (
    <div className="app-ui-surface space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <ProductHeader title="Notifications" breadcrumbs={[{ label: "Dashboard" }, { label: "Notifications", active: true }]} />
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{hasPermission("notifications.view") ? "Track authorized alerts and account activity." : "Optional notifications are disabled. Only private account-security notices are available."}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => loadNotifications(pagination.page || 1)} className="inline-flex items-center gap-2 rounded-md border bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50">
            <RefreshCcw size={16} /> Refresh
          </button>
          {allowed("read-all") && <button type="button" onClick={handleReadAll} className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700">
            <CheckCheck size={16} /> Mark Personal Read
          </button>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-blue-100 bg-white p-5 shadow-sm">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Bell size={20} /></div>
          <p className="text-sm text-slate-500">Total Notifications</p>
          <h3 className="mt-1 text-2xl font-bold text-slate-900">{pagination.total || notifications.length}</h3>
        </div>
        <div className="rounded-xl border border-red-100 bg-white p-5 shadow-sm">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600"><Bell size={20} /></div>
          <p className="text-sm text-slate-500">Unread personal</p>
          <h3 className="mt-1 text-2xl font-bold text-slate-900">{unreadCount}</h3>
        </div>
        <div className="rounded-xl border border-green-100 bg-white p-5 shadow-sm">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-green-50 text-green-600"><CheckCheck size={20} /></div>
          <p className="text-sm text-slate-500">Read personal</p>
          <h3 className="mt-1 text-2xl font-bold text-slate-900">{Math.max((pagination.total || notifications.length) - sharedCount - unreadCount, 0)}</h3>
        </div>
      </div>

      <div className="rounded-xl border bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search notifications"
              className="w-full rounded-md border border-slate-200 py-2 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <span className="text-sm text-slate-500">{loading ? "Loading..." : `${filteredNotifications.length} showing`}</span>
        </div>

        <div className="divide-y">
          {filteredNotifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No notifications found</div>
          ) : (
            filteredNotifications.map((item) => (
              <div key={item.id} className="flex flex-col gap-3 p-4 hover:bg-slate-50 md:flex-row md:items-start md:justify-between">
                <button type="button" onClick={() => handleRead(item)} className="flex flex-1 items-start gap-3 text-left">
                  <div className={`mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${item.isRead ? "bg-slate-100 text-slate-500" : "bg-blue-100 text-blue-600"}`}>
                    <Bell size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{item.title}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${getBadgeClass(item.type)}`}>{item.type}</span>
                      <span className="text-xs text-slate-500">{item.category}</span>
                      {item.userId != null && !item.isRead && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">New</span>}
                    </div>
                    {item.userId == null && <span className="text-xs text-slate-500">{allowed("dismiss") ? "Shared notice (dismiss for me)" : "Shared notice (read-only)"}</span>}
                    <p className="mt-1 text-sm text-slate-600">{item.message || "No details"}</p>
                    <p className="mt-2 text-xs text-slate-400">{formatDateTime(item.createdAt)}</p>
                  </div>
                </button>
                {item.category !== "account-security" && allowed(item.userId == null ? "dismiss" : "delete") && <button type="button" onClick={() => handleDelete(item)} className="inline-flex items-center gap-2 rounded-md border border-red-100 px-3 py-2 text-sm text-red-600 hover:bg-red-50">
                  <Trash2 size={15} /> {item.userId == null ? "Dismiss" : "Delete"}
                </button>}
              </div>
            ))
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}
