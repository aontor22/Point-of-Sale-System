import {
    Bell,
    CirclePlus,
    LogOut,
    Mail,
    Maximize,
    Minimize,
    Monitor,
    Moon,
    Search,
    Settings,
    Sun,
    UserRound,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import fallbackUser from "../../assets/image.png";
import { useNavigate } from "react-router-dom";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getCurrentUser, logoutUser } from "@/services/authService";
import { resolveAssetUrl } from "@/lib/api";
import {
    getMessages,
    getNotifications,
    markMessageRead,
    markNotificationRead,
} from "@/services/topbarService";
import { appToast } from "@/components/ui/AppToast";
import { useCurrency } from "@/context/CurrencyContext";

const getInitials = (name = "") => {
    const parts = String(name || "User").trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "US";
};


const getCurrencyFlag = (currency) => {
    const countryCode = String(currency?.countryCode || "BD").toUpperCase();
    const flagMap = {
        BD: "🇧🇩",
        US: "🇺🇸",
        GB: "🇬🇧",
        EU: "🇪🇺",
        IN: "🇮🇳",
        AE: "🇦🇪",
    };

    if (flagMap[countryCode]) return flagMap[countryCode];

    if (/^[A-Z]{2}$/.test(countryCode)) {
        return countryCode
            .split("")
            .map((char) => String.fromCodePoint(127397 + char.charCodeAt()))
            .join("");
    }

    return "🌐";
};

const getRoleLabel = (user) => {
    return user?.role?.name || String(user?.roleType || "User").replaceAll("_", " ");
};

const formatTime = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
};

const Header = ({ sidebarCollapsed, onToggleSidebar }) => {
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [theme, setTheme] = useState("light");
    const [currentUser, setCurrentUser] = useState(() => getCurrentUser());
    const [notifications, setNotifications] = useState([]);
    const [notificationUnread, setNotificationUnread] = useState(0);
    const [messages, setMessages] = useState([]);
    const [messageUnread, setMessageUnread] = useState(0);

    const navigate = useNavigate();
    const {
        currencies,
        selectedCurrency,
        selectedCurrencyCode,
        setCurrency,
        loading: currencyLoading,
    } = useCurrency();

    const avatar = resolveAssetUrl(currentUser?.avatar || currentUser?.image || currentUser?.photo || "", fallbackUser, "users");
    const userName = currentUser?.fullName || "User";
    const roleLabel = useMemo(() => getRoleLabel(currentUser), [currentUser]);

    useEffect(() => {
        const stored = localStorage.getItem("theme");
        if (stored === "dark" || stored === "light") {
            setTheme(stored);
        } else if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
            setTheme("dark");
        }
    }, []);

    useEffect(() => {
        if (theme === "dark") {
            document.documentElement.classList.add("dark");
        } else {
            document.documentElement.classList.remove("dark");
        }
        localStorage.setItem("theme", theme);
    }, [theme]);

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };

        document.addEventListener("fullscreenchange", handleFullscreenChange);
        return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
    }, []);

    useEffect(() => {
        const syncUser = (event) => {
            setCurrentUser(event?.detail?.user || getCurrentUser());
        };

        window.addEventListener("zensoft:profile-updated", syncUser);
        window.addEventListener("storage", syncUser);

        return () => {
            window.removeEventListener("zensoft:profile-updated", syncUser);
            window.removeEventListener("storage", syncUser);
        };
    }, []);

    const loadTopbarData = useCallback(async () => {
        try {
            const [notificationData, messageData] = await Promise.all([
                getNotifications({ limit: 5 }),
                getMessages({ limit: 5 }),
            ]);

            setNotifications(notificationData?.notifications || []);
            setNotificationUnread(Number(notificationData?.unreadCount || 0));
            setMessages(messageData?.messages || []);
            setMessageUnread(Number(messageData?.unreadCount || 0));
        } catch (_error) {
            // Keep header silent if the topbar data is temporarily unavailable.
        }
    }, []);

    useEffect(() => {
        loadTopbarData();
        const interval = window.setInterval(loadTopbarData, 30000);

        window.addEventListener("zensoft:topbar-refresh", loadTopbarData);

        return () => {
            window.clearInterval(interval);
            window.removeEventListener("zensoft:topbar-refresh", loadTopbarData);
        };
    }, [loadTopbarData]);

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.();
        } else {
            document.exitFullscreen?.();
        }
    };

    const toggleTheme = () => {
        setTheme((prev) => (prev === "dark" ? "light" : "dark"));
    };

    const handleLogout = () => {
        logoutUser();
        navigate("/login", { replace: true });
    };

    const handleOpenNotification = async (item) => {
        try {
            if (!item.isRead) await markNotificationRead(item.id);
            await loadTopbarData();
            navigate(item.link || "/notifications");
        } catch (error) {
            appToast.error(error?.response?.data?.message || "Failed to open notification");
        }
    };

    const handleOpenMessage = async (item) => {
        try {
            if (!item.isRead && item.toUserId === currentUser?.id) await markMessageRead(item.id);
            await loadTopbarData();
            navigate("/messages");
        } catch (error) {
            appToast.error(error?.response?.data?.message || "Failed to open message");
        }
    };

    const renderAvatar = (sizeClass = "w-8 h-8") => {
        if (avatar) {
            return (
                <img
                    src={avatar}
                    alt={userName}
                    className={`${sizeClass} rounded-full object-cover ring-2 ring-blue-500`}
                    onError={(event) => {
                        event.currentTarget.style.display = "none";
                    }}
                />
            );
        }

        return (
            <span className={`${sizeClass} rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center ring-2 ring-blue-500`}>
                {getInitials(userName)}
            </span>
        );
    };

    return (
        <div className="bg-white dark:bg-gray-800 backdrop-blur-xl border-b border-s-gray-400 dark:border-slate-700/50 px-6 py-3">
            <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                    <div className="relative mr-4">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-slate-300" />
                        <input
                            type="text"
                            placeholder="Search"
                            className="w-full pl-10 pr-10 py-2 bg-slate-100 dark:bg-slate-700 border-slate-200 dark:border-slate-300 rounded-sm text-slate-800 dark:text-white placeholder-slate-500 dark:placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-blue500 focus:border-transparent transition-all"
                        />
                    </div>
                </div>

                <div className="flex items-center space-x-3">
                    <div className="border-r border-slate-200 dark:border-slate-300 px-4">
                        <button
                            type="button"
                            onClick={() => navigate("/products/new")}
                            className="hidden lg:flex items-center space-x-2 py-2 px-4 bg-blue-300 text-blue-950 rounded hover:shadow-lg transition-all"
                        >
                            <CirclePlus className="w-4 h-4" />
                            <span className="text-sm font-medium">Add New</span>
                        </button>
                    </div>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                disabled={currencyLoading}
                                title="Select country currency"
                                className="inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                                <span
                                    aria-hidden="true"
                                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-lg leading-none shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700"
                                >
                                    {getCurrencyFlag(selectedCurrency)}
                                </span>
                                <span className="hidden items-center gap-1 text-xs lg:inline-flex">
                                    <span className="font-semibold">{selectedCurrency?.countryCode || "BD"}</span>
                                    <span className="hidden xl:inline">{selectedCurrencyCode || "BDT"}</span>
                                </span>
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-64 bg-white dark:border-slate-700 dark:bg-slate-900">
                            <DropdownMenuLabel className="text-slate-700 dark:text-slate-200">
                                Country Currency
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {currencies.map((item) => (
                                <DropdownMenuItem
                                    key={item.currencyCode}
                                    forceVisible
                                    onClick={() => setCurrency(item.currencyCode)}
                                    className={item.currencyCode === selectedCurrencyCode ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-200" : "dark:text-slate-200"}
                                >
                                    <div className="flex w-full items-center justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-2">
                                            <span
                                                aria-hidden="true"
                                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-50 text-lg leading-none ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700"
                                            >
                                                {getCurrencyFlag(item)}
                                            </span>
                                            <span className="truncate">{item.countryName}</span>
                                        </div>
                                        <span className="shrink-0 text-xs font-semibold">
                                            {item.symbol} {item.currencyCode}
                                        </span>
                                    </div>
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <button
                        onClick={toggleTheme}
                        className="p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                    >
                        {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                    </button>

                    <button
                        onClick={toggleFullscreen}
                        className="p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title={isFullscreen ? "Exit full screen" : "Enter full screen"}
                    >
                        {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                    </button>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button title="Messages" className="relative p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                <Mail className="w-5 h-5" />
                                {messageUnread > 0 && (
                                    <span className="absolute -top-1 -right-1 min-w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center px-1">
                                        {messageUnread > 99 ? "99+" : messageUnread}
                                    </span>
                                )}
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-80 bg-white">
                            <DropdownMenuLabel className="flex items-center justify-between">
                                <span>Messages</span>
                                <span className="text-xs text-slate-500">{messageUnread} unread</span>
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <div className="max-h-72 overflow-y-auto">
                                {messages.length === 0 ? (
                                    <div className="px-3 py-6 text-center text-sm text-slate-500">No messages found</div>
                                ) : (
                                    messages.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => handleOpenMessage(item)}
                                            className="w-full text-left px-3 py-3 hover:bg-slate-50 rounded-md border-b last:border-b-0"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-slate-800 truncate">{item.subject}</p>
                                                    <p className="text-xs text-slate-500 truncate">{item.message || "No message body"}</p>
                                                    <p className="text-[11px] text-slate-400 mt-1">{item.fromName || "System"} · {formatTime(item.sentAt)}</p>
                                                </div>
                                                {!item.isRead && item.toUserId === currentUser?.id && <span className="w-2 h-2 mt-1 rounded-full bg-blue-600" />}
                                            </div>
                                        </button>
                                    ))
                                )}
                            </div>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem forceVisible onClick={() => navigate("/messages")} className="justify-center text-blue-600 font-medium">
                                View all messages
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button title="Notifications" className="relative p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                <Bell className="w-5 h-5" />
                                {notificationUnread > 0 && (
                                    <span className="absolute -top-1 -right-1 min-w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center px-1">
                                        {notificationUnread > 99 ? "99+" : notificationUnread}
                                    </span>
                                )}
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-80 bg-white">
                            <DropdownMenuLabel className="flex items-center justify-between">
                                <span>Notifications</span>
                                <span className="text-xs text-slate-500">{notificationUnread} unread</span>
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <div className="max-h-72 overflow-y-auto">
                                {notifications.length === 0 ? (
                                    <div className="px-3 py-6 text-center text-sm text-slate-500">No notifications found</div>
                                ) : (
                                    notifications.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => handleOpenNotification(item)}
                                            className="w-full text-left px-3 py-3 hover:bg-slate-50 rounded-md border-b last:border-b-0"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-slate-800 truncate">{item.title}</p>
                                                    <p className="text-xs text-slate-500 truncate">{item.message || "No details"}</p>
                                                    <p className="text-[11px] text-slate-400 mt-1">{formatTime(item.createdAt)}</p>
                                                </div>
                                                {!item.isRead && <span className="w-2 h-2 mt-1 rounded-full bg-red-500" />}
                                            </div>
                                        </button>
                                    ))
                                )}
                            </div>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem forceVisible onClick={() => navigate("/notifications")} className="justify-center text-blue-600 font-medium">
                                View all notifications
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button className="p-2.5 flex gap-1 items-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                <Monitor className="w-5 h-5" />
                                <span>POS</span>
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40 bg-white">
                            <DropdownMenuItem forceVisible onClick={() => navigate("/sales/pos/pos-1")}>POS 1</DropdownMenuItem>
                            <DropdownMenuItem forceVisible onClick={() => navigate("/sales/pos/pos-2")}>POS 2</DropdownMenuItem>
                            <DropdownMenuItem forceVisible onClick={() => navigate("/sales/pos/pos-3")}>POS 3</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button title="Settings" className="p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                <Settings className="w-5 h-5" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44 bg-white">
                            <DropdownMenuItem forceVisible onClick={() => navigate("/settings/general")}>General Setting</DropdownMenuItem>
                            <DropdownMenuItem forceVisible onClick={() => navigate("/settings/website")}>Website Settings</DropdownMenuItem>
                            <DropdownMenuItem forceVisible onClick={() => navigate("/settings/app")}>App Settings</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button className="flex items-center cursor-pointer space-x-3 pl-3 border-l border-slate-200 dark:border-slate-700">
                                {renderAvatar("w-8 h-8")}
                                <div className="hidden md:block text-left">
                                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 max-w-36 truncate">{userName}</p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-36 truncate">{roleLabel}</p>
                                </div>
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56 bg-white">
                            <div className="px-3 py-3 flex items-center gap-3">
                                {renderAvatar("w-10 h-10")}
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-800 truncate">{userName}</p>
                                    <p className="text-xs text-slate-500 truncate">{currentUser?.email}</p>
                                </div>
                            </div>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem forceVisible onClick={() => navigate("/profile")}>
                                <UserRound className="w-4 h-4" /> Profile
                            </DropdownMenuItem>
                            <DropdownMenuItem forceVisible onClick={() => navigate("/messages")}>
                                <Mail className="w-4 h-4" /> Messages
                            </DropdownMenuItem>
                            <DropdownMenuItem forceVisible onClick={() => navigate("/notifications")}>
                                <Bell className="w-4 h-4" /> Notifications
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem forceVisible onClick={handleLogout} className="text-red-600">
                                <LogOut className="w-4 h-4" /> Logout
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </div>
    );
};

export default Header;
