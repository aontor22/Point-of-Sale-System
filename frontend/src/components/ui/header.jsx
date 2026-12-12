import {
    Bell,
    CirclePlus,
    Download,
    Fingerprint,
    LogOut,
    Mail,
    Menu,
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
import { useLanguage } from "@/context/LanguageContext";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { formatAppDateTime } from "@/utils/dateTime";
import { sidebarData } from "@/data/SidebarData";
import { filterSidebarSections, canAccessMyAttendance, canAccessPath, hasPermission } from "@/utils/permissions";

const getInitials = (name = "") => {
    const parts = String(name || "User").trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "US";
};


const CurrencyFlag = ({ currency, className = "h-5 w-5", rounded = true }) => {
    const countryCode = String(currency?.countryCode || "BD").toUpperCase();
    const baseClass = `${className} shrink-0 overflow-hidden ${rounded ? "rounded-full" : "rounded-sm"}`;

    switch (countryCode) {
        case "US":
            return (
                <svg viewBox="0 0 32 32" className={baseClass} aria-label="United States flag" role="img">
                    <rect width="32" height="32" fill="#fff" />
                    {[0, 4, 8, 12, 16, 20, 24].map((y) => <rect key={y} width="32" height="2.5" y={y} fill="#b22234" />)}
                    <rect width="14" height="14" fill="#3c3b6e" />
                    {Array.from({ length: 12 }).map((_, index) => (
                        <circle key={index} cx={2 + (index % 4) * 3} cy={2 + Math.floor(index / 4) * 4} r="0.7" fill="#fff" />
                    ))}
                </svg>
            );
        case "GB":
            return (
                <svg viewBox="0 0 32 32" className={baseClass} aria-label="United Kingdom flag" role="img">
                    <rect width="32" height="32" fill="#012169" />
                    <path d="M0 0 L32 32 M32 0 L0 32" stroke="#fff" strokeWidth="7" />
                    <path d="M0 0 L32 32 M32 0 L0 32" stroke="#c8102e" strokeWidth="3" />
                    <path d="M16 0 V32 M0 16 H32" stroke="#fff" strokeWidth="10" />
                    <path d="M16 0 V32 M0 16 H32" stroke="#c8102e" strokeWidth="5.5" />
                </svg>
            );
        case "EU":
            return (
                <svg viewBox="0 0 32 32" className={baseClass} aria-label="European Union flag" role="img">
                    <rect width="32" height="32" fill="#003399" />
                    {Array.from({ length: 12 }).map((_, index) => {
                        const angle = (index * 30 - 90) * (Math.PI / 180);
                        return <circle key={index} cx={16 + Math.cos(angle) * 8} cy={16 + Math.sin(angle) * 8} r="1.1" fill="#ffcc00" />;
                    })}
                </svg>
            );
        case "IN":
            return (
                <svg viewBox="0 0 32 32" className={baseClass} aria-label="India flag" role="img">
                    <rect width="32" height="10.67" fill="#ff9933" />
                    <rect y="10.67" width="32" height="10.66" fill="#fff" />
                    <rect y="21.33" width="32" height="10.67" fill="#138808" />
                    <circle cx="16" cy="16" r="3.1" fill="none" stroke="#000080" strokeWidth="1.2" />
                    <circle cx="16" cy="16" r="0.8" fill="#000080" />
                </svg>
            );
        case "AE":
            return (
                <svg viewBox="0 0 32 32" className={baseClass} aria-label="United Arab Emirates flag" role="img">
                    <rect width="32" height="32" fill="#fff" />
                    <rect width="8.5" height="32" fill="#ff0000" />
                    <rect x="8.5" width="23.5" height="10.67" fill="#009739" />
                    <rect x="8.5" y="21.33" width="23.5" height="10.67" fill="#000" />
                </svg>
            );
        case "RU":
            return (
                <svg viewBox="0 0 32 32" className={baseClass} aria-label="Russian flag" role="img">
                    <rect width="32" height="10.67" fill="#fff" />
                    <rect y="10.67" width="32" height="10.66" fill="#0039a6" />
                    <rect y="21.33" width="32" height="10.67" fill="#d52b1e" />
                </svg>
            );
        case "BD":
        default:
            return (
                <svg viewBox="0 0 32 32" className={baseClass} aria-label="Bangladesh flag" role="img">
                    <rect width="32" height="32" fill="#006a4e" />
                    <circle cx="15" cy="16" r="8" fill="#f42a41" />
                </svg>
            );
    }
};

const getRoleLabel = (user) => {
    return user?.role?.name || String(user?.roleType || "User").replaceAll("_", " ");
};

const formatTime = (value) => {
    return value ? formatAppDateTime(value) : "";
};

const Header = ({ onToggleSidebar }) => {
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [theme, setTheme] = useState(() => {
        const stored = localStorage.getItem("theme");
        if (stored === "dark" || stored === "light") return stored;
        return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    });
    const [currentUser, setCurrentUser] = useState(() => getCurrentUser());
    const [notifications, setNotifications] = useState([]);
    const [notificationUnread, setNotificationUnread] = useState(0);
    const notificationAccess = hasPermission("notifications.view", currentUser);
    const [noticeIdentity,setNoticeIdentity] = useState("");
    const actorIdentity = u => JSON.stringify([u?.id,u?.companyId,u?.roleId,u?.authVersion]);
    const ownNotices = noticeIdentity === actorIdentity(currentUser) ? notifications : [];
    const visibleNotices = notificationAccess ? ownNotices : ownNotices.filter(item => item.category === "account-security");
    const visibleUnread = notificationAccess && noticeIdentity === actorIdentity(currentUser) ? notificationUnread : visibleNotices.filter(item => !item.isRead).length;
    const [messages, setMessages] = useState([]);
    const [messageUnread, setMessageUnread] = useState(0);
    const [messageIdentity, setMessageIdentity] = useState("");
    const messageAccess = hasPermission("messages.view", currentUser);
    const visibleMessages = messageAccess && messageIdentity === actorIdentity(currentUser) ? messages : [];
    const visibleMessageUnread = messageAccess && messageIdentity === actorIdentity(currentUser) ? messageUnread : 0;
    const [pageSearch, setPageSearch] = useState("");

    const navigate = useNavigate();
    const { canInstall, installApp } = usePwaInstall();
    const {
        currencies,
        selectedCurrency,
        selectedCurrencyCode,
        setCurrency,
        loading: currencyLoading,
    } = useCurrency();
    const {
        languages,
        selectedLanguage,
        setLanguage,
        setLanguageByCountry,
        loading: languageLoading,
        t,
    } = useLanguage();

    const avatar = resolveAssetUrl(currentUser?.avatar || currentUser?.image || currentUser?.photo || "", fallbackUser, "users");
    const userName = currentUser?.fullName || "User";
    const roleLabel = useMemo(() => getRoleLabel(currentUser), [currentUser]);
    const searchablePages = useMemo(() => {
        const sections = filterSidebarSections(sidebarData, currentUser);
        return sections.flatMap((section) =>
            section.items.flatMap((item) => {
                const rows = item.path ? [{ name: item.name, path: item.path }] : [];
                for (const sub of item.subItems || []) {
                    if (typeof sub === "object" && sub.path) rows.push({ name: sub.name, path: sub.path });
                }
                return rows;
            })
        );
    }, [currentUser]);

    const handlePageSearch = (event) => {
        event.preventDefault();
        const query = pageSearch.trim().toLowerCase();
        if (!query) return;
        const match = searchablePages.find((item) =>
            item.name.toLowerCase() === query ||
            item.path.toLowerCase() === query ||
            item.name.toLowerCase().includes(query)
        );
        if (!match) {
            appToast.info(t("No matching page found"));
            return;
        }
        setPageSearch("");
        navigate(match.path);
    };

    useEffect(() => {
        const stored = localStorage.getItem("theme");
        if (stored === "dark" || stored === "light") {
            setTheme(stored);
            return undefined;
        }

        const applyDefaultTheme = (event) => {
            const configured = String(
                event?.detail?.appearance?.defaultTheme ||
                document.documentElement.dataset.defaultTheme ||
                "System"
            ).toLowerCase();
            setTheme(
                configured === "dark" ||
                (configured === "system" && window.matchMedia?.("(prefers-color-scheme: dark)").matches)
                    ? "dark"
                    : "light"
            );
        };

        applyDefaultTheme();
        window.addEventListener("zensoft:app-settings", applyDefaultTheme);
        return () => window.removeEventListener("zensoft:app-settings", applyDefaultTheme);
    }, []);

    useEffect(() => {
        if (theme === "dark") {
            document.documentElement.classList.add("dark");
        } else {
            document.documentElement.classList.remove("dark");
        }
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
        window.addEventListener("zensoft:auth-changed", syncUser);
        window.addEventListener("storage", syncUser);

        return () => {
            window.removeEventListener("zensoft:profile-updated", syncUser);
            window.removeEventListener("zensoft:auth-changed", syncUser);
            window.removeEventListener("storage", syncUser);
        };
    }, []);

    const loadTopbarData = useCallback(async () => {
        const actor = getCurrentUser();
        const identity = u => JSON.stringify([u?.id,u?.companyId,u?.roleId,u?.authVersion]);
        const [n,m] = await Promise.allSettled([getNotifications({limit:5}),hasPermission("messages.view", actor) ? getMessages({limit:5}) : Promise.resolve(null)]);
        if (identity(actor) !== identity(getCurrentUser())) return;
        const data = n.status === "fulfilled" ? n.value : null;
        setNoticeIdentity(identity(actor));
        setNotifications(data?.notifications || []);
        setNotificationUnread(Number(data?.unreadCount || 0));
        const msg = m.status === "fulfilled" ? m.value : null;
        setMessageIdentity(identity(actor));
        setMessages(msg?.messages || []); setMessageUnread(Number(msg?.unreadCount || 0));
    }, []);

    useEffect(() => {
        const refreshWhenVisible = () => {
            if (document.visibilityState === "visible") loadTopbarData();
        };

        refreshWhenVisible();
        const interval = window.setInterval(refreshWhenVisible, 60000);

        window.addEventListener("zensoft:topbar-refresh", loadTopbarData);
        document.addEventListener("visibilitychange", refreshWhenVisible);

        return () => {
            window.clearInterval(interval);
            window.removeEventListener("zensoft:topbar-refresh", loadTopbarData);
            document.removeEventListener("visibilitychange", refreshWhenVisible);
        };
    }, [loadTopbarData, currentUser?.id, currentUser?.companyId, currentUser?.roleId, currentUser?.authVersion, notificationAccess, messageAccess]);

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.();
        } else {
            document.exitFullscreen?.();
        }
    };

    const toggleTheme = () => {
        setTheme((prev) => {
            const nextTheme = prev === "dark" ? "light" : "dark";
            localStorage.setItem("theme", nextTheme);
            return nextTheme;
        });
    };

    const handleLogout = async () => {
        try {
            await logoutUser();
            navigate("/login", { replace: true });
        } catch (error) {
            appToast.error(error?.response?.data?.message || "Failed to log out");
        }
    };

    const handleCurrencySelect = async (currency) => {
        await setCurrency(currency.currencyCode);
        await setLanguageByCountry(currency.countryCode);
    };

    const handleLanguageSelect = async (language) => {
        await setLanguage(language.languageCode);
    };


    const handleOpenNotification = async (item) => {
        try {
            if (item.category !== "account-security" && hasPermission("notifications.view") && hasPermission("notifications.read") && item.userId != null && !item.isRead) await markNotificationRead(item.id);
            await loadTopbarData();
            navigate(item.link && canAccessPath(item.link, getCurrentUser()) ? item.link : "/notifications");
        } catch (error) {
            appToast.error(error?.response?.data?.message || "Failed to open notification");
        }
    };

    const handleOpenMessage = async (item) => {
        try {
            if (!hasPermission("messages.view")) return;
            if (hasPermission("messages.read") && !item.isRead && item.toUserId === currentUser?.id) await markMessageRead(item.id);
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
        <div className="border-b border-slate-200 bg-white px-3 py-3 backdrop-blur-xl dark:border-slate-700/50 dark:bg-gray-800 sm:px-4 lg:px-6">
            <div className="flex items-center justify-between">
                <div className="flex min-w-0 items-center gap-2 sm:gap-4">
                    <button
                        type="button"
                        onClick={onToggleSidebar}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 md:hidden"
                        aria-label={t("Open navigation")}
                    >
                        <Menu className="h-5 w-5" />
                    </button>
                    <form onSubmit={handlePageSearch} className="relative hidden w-full max-w-xs sm:block">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-300" />
                        <input
                            type="search"
                            value={pageSearch}
                            onChange={(event) => setPageSearch(event.target.value)}
                            placeholder={t("Search pages")}
                            aria-label={t("Search pages")}
                            className="w-full rounded-md border border-slate-200 bg-slate-100 py-2 pl-10 pr-3 text-slate-800 transition-all placeholder:text-slate-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white dark:placeholder:text-slate-300"
                        />
                    </form>
                </div>

                <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2 lg:gap-3">
                    <div className="hidden border-r border-slate-200 px-4 dark:border-slate-700 lg:block">
                        <button
                            type="button"
                            onClick={() => navigate("/products/new")}
                            className="hidden lg:flex items-center space-x-2 py-2 px-4 bg-blue-300 text-blue-950 rounded hover:shadow-lg transition-all"
                        >
                            <CirclePlus className="w-4 h-4" />
                            <span className="text-sm font-medium">{t("Add New")}</span>
                        </button>
                    </div>

                    {canInstall && (
                        <button
                            type="button"
                            onClick={installApp}
                            title={t("Install POS app")}
                            className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:inline-flex"
                        >
                            <Download className="h-5 w-5" />
                        </button>
                    )}

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                disabled={currencyLoading || languageLoading}
                                title={t("Select language and currency")}
                                className="hidden items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:text-slate-300 dark:hover:bg-slate-800 sm:inline-flex"
                            >
                                <span aria-hidden="true" className="shrink-0">
                                    <CurrencyFlag currency={selectedCurrency} className="h-5 w-5" rounded />
                                </span>
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-72 bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            <DropdownMenuLabel className="text-slate-700 dark:text-slate-200">
                                {t("Language Format")}
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {languages.map((item) => (
                                <DropdownMenuItem
                                    key={item.languageCode}
                                    forceVisible
                                    onClick={() => handleLanguageSelect(item)}
                                    className={item.languageCode === selectedLanguage?.languageCode ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-200" : "dark:text-slate-200"}
                                >
                                    <div className="flex w-full items-center justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-2">
                                            <span aria-hidden="true" className="shrink-0">
                                                <CurrencyFlag currency={item} className="h-5 w-7" />
                                            </span>
                                            <span className="truncate">{item.settingsLabel || item.languageName}</span>
                                        </div>
                                        <span className="shrink-0 text-xs font-semibold">
                                            {item.countryCode} {item.shortCode}
                                        </span>
                                    </div>
                                </DropdownMenuItem>
                            ))}
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel className="text-slate-700 dark:text-slate-200">
                                {t("Country Currency")}
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {currencies.map((item) => (
                                <DropdownMenuItem
                                    key={item.currencyCode}
                                    forceVisible
                                    onClick={() => handleCurrencySelect(item)}
                                    className={item.currencyCode === selectedCurrencyCode ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-200" : "dark:text-slate-200"}
                                >
                                    <div className="flex w-full items-center justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-2">
                                            <span aria-hidden="true" className="shrink-0">
                                                <CurrencyFlag currency={item} className="h-5 w-7" />
                                            </span>
                                            <span className="truncate">{t(item.countryName)}</span>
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
                        className="inline-flex rounded-xl p-2.5 text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        title={theme === "dark" ? t("Switch to light mode") : t("Switch to dark mode")}
                    >
                        {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                    </button>

                    <button
                        onClick={toggleFullscreen}
                        className="hidden rounded-xl p-2.5 text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:inline-flex"
                        title={isFullscreen ? t("Exit full screen") : t("Enter full screen")}
                    >
                        {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                    </button>

                    {messageAccess && <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button title={t("Messages")} className="relative p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                <Mail className="w-5 h-5" />
                                {visibleMessageUnread > 0 && (
                                    <span className="absolute -top-1 -right-1 min-w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center px-1">
                                        {visibleMessageUnread > 99 ? "99+" : visibleMessageUnread}
                                    </span>
                                )}
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-80 bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            <DropdownMenuLabel className="flex items-center justify-between">
                                <span>{t("Messages")}</span>
                                <span className="text-xs text-slate-500">{visibleMessageUnread} {t("unread")}</span>
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <div className="max-h-72 overflow-y-auto">
                                {visibleMessages.length === 0 ? (
                                    <div className="px-3 py-6 text-center text-sm text-slate-500">{t("No messages found")}</div>
                                ) : (
                                    visibleMessages.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => handleOpenMessage(item)}
                                            className="w-full text-left px-3 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md border-b last:border-b-0"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{item.subject}</p>
                                                    <p className="text-xs text-slate-500 truncate">{item.message || t("No message body")}</p>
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
                                {t("View all messages")}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>}

                    {(notificationAccess || visibleNotices.length > 0) && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button title={t("Notifications")} className="relative p-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                <Bell className="w-5 h-5" />
                                {visibleUnread > 0 && (
                                    <span className="absolute -top-1 -right-1 min-w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center px-1">
                                        {visibleUnread > 99 ? "99+" : visibleUnread}
                                    </span>
                                )}
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-80 bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            <DropdownMenuLabel className="flex items-center justify-between">
                                <span>{t("Notifications")}</span>
                                <span className="text-xs text-slate-500">{visibleUnread} {t("unread")}</span>
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <div className="max-h-72 overflow-y-auto">
                                {visibleNotices.length === 0 ? (
                                    <div className="px-3 py-6 text-center text-sm text-slate-500">{t("No notifications found")}</div>
                                ) : (
                                    visibleNotices.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => handleOpenNotification(item)}
                                            className="w-full text-left px-3 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md border-b last:border-b-0"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{item.title}</p>
                                                    <p className="text-xs text-slate-500 truncate">{item.message || t("No details")}</p>
                                                    <p className="text-[11px] text-slate-400 mt-1">{formatTime(item.createdAt)}</p>
                                                </div>
                                                {item.userId != null && !item.isRead && <span className="w-2 h-2 mt-1 rounded-full bg-red-500" />}
                                            </div>
                                        </button>
                                    ))
                                )}
                            </div>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem forceVisible onClick={() => navigate("/notifications")} className="justify-center text-blue-600 font-medium">
                                {t("View all notifications")}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    )}

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button className="hidden items-center gap-1 rounded-xl p-2.5 text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:flex">
                                <Monitor className="w-5 h-5" />
                                <span>POS</span>
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40 bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            <DropdownMenuItem forceVisible onClick={() => navigate("/sales/pos/pos-1")}>POS 1</DropdownMenuItem>
                            <DropdownMenuItem forceVisible onClick={() => navigate("/sales/pos/pos-2")}>POS 2</DropdownMenuItem>
                            <DropdownMenuItem forceVisible onClick={() => navigate("/sales/pos/pos-3")}>POS 3</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button title={t("Settings")} className="hidden rounded-xl p-2.5 text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:inline-flex">
                                <Settings className="w-5 h-5" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44 bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            {canAccessPath("/settings/general", currentUser) && <DropdownMenuItem forceVisible onClick={() => navigate("/settings/general")}>{t("General Setting")}</DropdownMenuItem>}
                            {canAccessPath("/settings/website", currentUser) && <DropdownMenuItem forceVisible onClick={() => navigate("/settings/website")}>{t("Website Settings")}</DropdownMenuItem>}
                            {canAccessPath("/settings/app", currentUser) && <DropdownMenuItem forceVisible onClick={() => navigate("/settings/app")}>{t("App Settings")}</DropdownMenuItem>}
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
                        <DropdownMenuContent align="end" className="w-56 bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            <div className="px-3 py-3 flex items-center gap-3">
                                {renderAvatar("w-10 h-10")}
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{userName}</p>
                                    <p className="text-xs text-slate-500 truncate">{currentUser?.email}</p>
                                </div>
                            </div>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem forceVisible onClick={() => navigate("/profile")}>
                                <UserRound className="w-4 h-4" /> {t("Profile")}
                            </DropdownMenuItem>
                            {canAccessMyAttendance(currentUser) && (
                                <DropdownMenuItem forceVisible onClick={() => navigate("/hrm/my-attendance")}>
                                    <Fingerprint className="w-4 h-4" /> {t("My Attendance")}
                                </DropdownMenuItem>
                            )}
                            {messageAccess && <DropdownMenuItem forceVisible onClick={() => navigate("/messages")}>
                                <Mail className="w-4 h-4" /> {t("Messages")}
                            </DropdownMenuItem>}
                            {(notificationAccess || visibleNotices.length > 0) && (
                            <DropdownMenuItem forceVisible onClick={() => navigate("/notifications")}>
                                <Bell className="w-4 h-4" /> {t("Notifications")}
                            </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem forceVisible onClick={handleLogout} className="text-red-600">
                                <LogOut className="w-4 h-4" /> {t("Logout")}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </div>
    );
};

export default Header;
