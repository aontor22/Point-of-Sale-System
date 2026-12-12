import React, { useEffect, useState } from "react";
import ProductHeader from "@/components/ui/ProductHeader";
import Footer from "@/components/ui/Footer";
import { Mail, MailOpen, Plus, RefreshCcw, Search, Send, Trash2, UserRound } from "lucide-react";
import { appToast } from "@/components/ui/AppToast";
import {
  createMessage,
  deleteMessage,
  getMessageRecipients,
  getMessages,
  markMessageRead,
} from "@/services/topbarService";
import { hasPermission } from "@/utils/permissions";
import { getCurrentUser } from "@/services/authService";

const emptyForm = {
  toEmail: "",
  subject: "",
  message: "",
};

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

export default function Messages() {
  const [currentUser, setCurrentUser] = useState(() => getCurrentUser());
  useEffect(() => {
    const sync = () => setCurrentUser(getCurrentUser());
    window.addEventListener("zensoft:auth-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("zensoft:auth-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  if (!hasPermission("messages.view", currentUser)) return <div className="p-6">Access denied</div>;
  return <MessageInbox key={JSON.stringify([currentUser?.id, currentUser?.companyId, currentUser?.roleId, currentUser?.authVersion])} currentUser={currentUser} />;
}
function MessageInbox({ currentUser }) {
  const canRead = hasPermission("messages.read", currentUser);
  const canDelete = hasPermission("messages.delete", currentUser);
  const canSendSelf = hasPermission("messages.send-self", currentUser);
  const canSendOthers = hasPermission("messages.send-others", currentUser);
  const [messages, setMessages] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [unreadCount, setUnreadCount] = useState(0);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [recipientSuggestions, setRecipientSuggestions] = useState([]);
  const [recipientFocused, setRecipientFocused] = useState(false);
  const [recipientsLoading, setRecipientsLoading] = useState(false);

  const loadMessages = async (page = 1) => {
    try {
      if (!hasPermission("messages.view")) { setMessages([]); setUnreadCount(0); return; }
      setLoading(true);
      const data = await getMessages({ page, limit: pagination.limit });
      const liveUser = getCurrentUser();
      if (liveUser?.id !== currentUser?.id || liveUser?.companyId !== currentUser?.companyId || liveUser?.authVersion !== currentUser?.authVersion || !hasPermission("messages.view", liveUser)) return;
      setMessages(data?.messages || []);
      setPagination(data?.pagination || { page, limit: pagination.limit, total: 0, totalPages: 1 });
      setUnreadCount(Number(data?.unreadCount || 0));
    } catch (error) {
      setMessages([]); setUnreadCount(0);
      appToast.error(error?.response?.data?.message || "Failed to load messages");
    } finally {
      setLoading(false);
    }
  };

  const loadRecipientSuggestions = async () => {
    try {
      setRecipientsLoading(true);
      const data = await getMessageRecipients({ limit: 100 });
      const recipients = Array.isArray(data?.recipients) ? data.recipients : [];
      const uniqueRecipients = Array.from(
        new Map(
          recipients
            .filter((item) => item?.email)
            .map((item) => [String(item.email).toLowerCase(), item])
        ).values()
      );

      setRecipientSuggestions(uniqueRecipients);
    } catch (error) {
      console.log("Recipient suggestions load error:", error?.response?.data || error);
      setRecipientSuggestions([]);
    } finally {
      setRecipientsLoading(false);
    }
  };

  useEffect(() => {
    loadMessages(1);

    const handleTopbarRefresh = () => loadMessages(1);
    window.addEventListener("zensoft:topbar-refresh", handleTopbarRefresh);

    return () => window.removeEventListener("zensoft:topbar-refresh", handleTopbarRefresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!composeOpen) {
      setRecipientFocused(false);
      return;
    }

    if (canSendOthers) loadRecipientSuggestions();
  }, [composeOpen, canSendOthers]);

  const filteredRecipientSuggestions = recipientSuggestions
    .filter((item) => {
      const keyword = form.toEmail.trim().toLowerCase();
      if (!keyword) return true;

      return `${item.name || ""} ${item.email || ""} ${item.role || ""}`
        .toLowerCase()
        .includes(keyword);
    })
    .slice(0, 8);

  const selectRecipient = (recipient) => {
    setForm((prev) => ({ ...prev, toEmail: recipient.email || "" }));
    setRecipientFocused(false);
  };

  const filteredMessages = messages.filter((item) => {
    const value = `${item.subject || ""} ${item.message || ""} ${item.fromName || ""} ${item.fromEmail || ""} ${item.toName || ""} ${item.toEmail || ""}`.toLowerCase();
    return value.includes(search.toLowerCase());
  });

  const handleSend = async (event) => {
    event.preventDefault();
    const toSelf = !form.toEmail.trim() || form.toEmail.trim().toLowerCase() === String(currentUser?.email).toLowerCase();
    if (!hasPermission("messages.view") || !hasPermission(toSelf ? "messages.send-self" : "messages.send-others")) return;
    if (!form.subject || !form.message) {
      appToast.error("Subject and message are required");
      return;
    }

    try {
      await createMessage(form);
      appToast.success("Message sent successfully");
      setForm(emptyForm);
      setComposeOpen(false);
      loadMessages(1);
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to send message");
    }
  };

  const handleRead = async (item) => {
    try {
      if (canRead && hasPermission("messages.view") && hasPermission("messages.read") && !item.isRead && item.toUserId === currentUser?.id) {
        await markMessageRead(item.id);
        loadMessages(pagination.page || 1);
      }
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to update message");
    }
  };

  const handleDelete = async (id) => {
    try {
      if (!hasPermission("messages.view") || !hasPermission("messages.delete")) return;
      await deleteMessage(id);
      appToast.success("Message deleted successfully");
      loadMessages(pagination.page || 1);
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to delete message");
    }
  };

  const totalSent = messages.filter((item) => item.fromUserId === currentUser?.id).length;
  const totalInbox = messages.filter((item) => item.toUserId === currentUser?.id).length;

  return (
    <div className="app-ui-surface space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <ProductHeader title="Messages" breadcrumbs={[{ label: "Dashboard" }, { label: "Messages", active: true }]} />
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">View, send and manage your system messages.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadMessages(pagination.page || 1)}
            className="inline-flex items-center gap-2 rounded-md border bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <RefreshCcw size={16} /> Refresh
          </button>
          {(canSendSelf || canSendOthers) && <button
            type="button"
            onClick={() => setComposeOpen(true)}
            className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
          >
            <Plus size={16} /> Compose
          </button>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-blue-100 bg-white p-5 shadow-sm">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Mail size={20} /></div>
          <p className="text-sm text-slate-500">Total Messages</p>
          <h3 className="mt-1 text-2xl font-bold text-slate-900">{pagination.total || messages.length}</h3>
        </div>
        <div className="rounded-xl border border-red-100 bg-white p-5 shadow-sm">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600"><Mail size={20} /></div>
          <p className="text-sm text-slate-500">Unread</p>
          <h3 className="mt-1 text-2xl font-bold text-slate-900">{unreadCount}</h3>
        </div>
        <div className="rounded-xl border border-green-100 bg-white p-5 shadow-sm">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-green-50 text-green-600"><Send size={20} /></div>
          <p className="text-sm text-slate-500">Sent / Inbox</p>
          <h3 className="mt-1 text-2xl font-bold text-slate-900">{totalSent} / {totalInbox}</h3>
        </div>
      </div>

      <div className="rounded-xl border bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search messages"
              className="w-full rounded-md border border-slate-200 py-2 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <span className="text-sm text-slate-500">{loading ? "Loading..." : `${filteredMessages.length} showing`}</span>
        </div>

        <div className="divide-y">
          {filteredMessages.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No messages found</div>
          ) : (
            filteredMessages.map((item) => (
              <div key={item.id} className="flex flex-col gap-3 p-4 hover:bg-slate-50 md:flex-row md:items-start md:justify-between">
                <button type="button" onClick={() => handleRead(item)} className="flex flex-1 items-start gap-3 text-left">
                  <div className={`mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${item.isRead ? "bg-slate-100 text-slate-500" : "bg-blue-100 text-blue-600"}`}>
                    {item.isRead ? <MailOpen size={18} /> : <Mail size={18} />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{item.subject}</h3>
                      {!item.isRead && item.toUserId === currentUser?.id && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">New</span>}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{item.message}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      From {item.fromName || item.fromEmail || "System"} to {item.toName || item.toEmail || "Me"} · {formatDateTime(item.sentAt)}
                    </p>
                  </div>
                </button>
                {canDelete && <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="inline-flex items-center gap-2 rounded-md border border-red-100 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  <Trash2 size={15} /> Delete
                </button>}
              </div>
            ))
          )}
        </div>
      </div>

      {composeOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm">
          <form onSubmit={handleSend} className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-slate-900">Compose Message</h2>
              <p className="text-sm text-slate-500">{canSendSelf ? "Leave recipient email empty to send a note to yourself." : "Select an eligible recipient. Self-notes are disabled."}</p>
            </div>
            <div className="app-ui-surface space-y-4">
              <div className="relative">
                <label className="mb-1 block text-sm font-medium text-slate-700">Recipient Email</label>
                <input
                  type="email"
                  value={form.toEmail}
                  disabled={!canSendOthers}
                  required={!canSendSelf}
                  onChange={(event) => {
                    setForm((prev) => ({ ...prev, toEmail: event.target.value }));
                    setRecipientFocused(true);
                  }}
                  onFocus={() => setRecipientFocused(true)}
                  onBlur={() => window.setTimeout(() => setRecipientFocused(false), 120)}
                  placeholder="user@example.com"
                  autoComplete="off"
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />

                {canSendOthers && recipientFocused && (
                  <div
                    className="absolute left-0 right-0 top-[72px] z-[10000] max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-xl"
                    onMouseDown={(event) => event.preventDefault()}
                  >
                    {recipientsLoading ? (
                      <div className="px-3 py-2 text-sm text-slate-500">Loading users...</div>
                    ) : filteredRecipientSuggestions.length > 0 ? (
                      filteredRecipientSuggestions.map((recipient) => (
                        <button
                          key={recipient.id || recipient.email}
                          type="button"
                          onClick={() => selectRecipient(recipient)}
                          className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-blue-50"
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-50 text-xs font-semibold text-blue-600">
                            {recipient.avatar ? (
                              <img src={recipient.avatar} alt={recipient.name || recipient.email} className="h-full w-full object-cover" />
                            ) : (
                              <UserRound size={16} />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-slate-800">{recipient.name || recipient.email}</p>
                            <p className="truncate text-xs text-slate-500">{recipient.email}</p>
                          </div>
                          {recipient.role && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                              {recipient.role}
                            </span>
                          )}
                        </button>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-sm text-slate-500">No user emails found</div>
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Subject *</label>
                <input
                  value={form.subject}
                  onChange={(event) => setForm((prev) => ({ ...prev, subject: event.target.value }))}
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Message *</label>
                <textarea
                  value={form.message}
                  onChange={(event) => setForm((prev) => ({ ...prev, message: event.target.value }))}
                  rows={5}
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setComposeOpen(false)} className="rounded-md border px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="submit" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">Send Message</button>
            </div>
          </form>
        </div>
      )}
      <Footer />
    </div>
  );
}
