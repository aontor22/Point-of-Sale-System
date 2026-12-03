import { OvertimeReviewDialog } from "./AttendanceReviewDialogs";
import { can, canAll } from "@/utils/permissions";
import { REVIEW_READ } from "@/utils/attendanceReview";
import { attendanceDisplay, attendancePageCsv, dashboardCards, formatDashboardPunch, isProtectedAttendance, pageDashboard } from "@/utils/attendanceDashboard";
import EmployeeView from "@/components/view/AttendanceView";
import React, { useCallback, useEffect, useMemo, useState } from "react";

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
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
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
    PlusCircle,
    Download,
    Clock,
    MapPin,
    MoreHorizontal,
    Eye,
    Edit,
    Trash2,
    LocateFixed,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import { resolveAssetUrl } from "@/lib/api";
import Footer from "@/components/ui/Footer";
import ButtonComponent from "@/components/ui/ChangeButton";
import { AttendanceHeader } from "@/components/ui/AttendanceHeader";
import {
    createAttendance,
    deleteAttendance,
    getAttendance,
    getAttendanceOptions,
    updateAttendance,
} from "@/services/hrmService";

const formatDate = (value) => {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
};

const formatTime = (value) => {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
    });
};

const pad = (num) => String(num).padStart(2, "0");

const toDateInputValue = (value = new Date()) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const toDateTimeLocalValue = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const makeDateTimeForToday = (hour, minute = 0) => {
    const date = new Date();
    date.setHours(hour, minute, 0, 0);
    return toDateTimeLocalValue(date);
};

const calculateWorkMinutes = (checkIn, checkOut) => {
    if (!checkIn || !checkOut) return 0;

    const start = new Date(checkIn);
    const end = new Date(checkOut);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;

    const diff = Math.round((end.getTime() - start.getTime()) / 60000);
    return diff > 0 ? diff : 0;
};

const formatWorkMinutes = (minutes = 0) => {
    const safeMinutes = Number(minutes || 0);
    if (!safeMinutes) return "0 min";

    const hours = Math.floor(safeMinutes / 60);
    const mins = safeMinutes % 60;

    if (hours && mins) return `${hours}h ${mins}m`;
    if (hours) return `${hours}h`;
    return `${mins}m`;
};

const statusLabel = (value = "") => {
    const map = {
        PRESENT: "Present",
        ABSENT: "Absent",
        LATE: "Late",
        ON_LEAVE: "On Leave",
        HALF_DAY: "Half Day",
    };
    return map[value] || value || "-";
};

const statusValue = (value = "") => {
    const map = {
        Present: "PRESENT",
        Absent: "ABSENT",
        Late: "LATE",
        "On Leave": "ON_LEAVE",
        "Half Day": "HALF_DAY",
    };

    return map[value] || String(value || "PRESENT").toUpperCase().replace(/[\s-]+/g, "_");
};

const fallbackImage = (name = "Employee") => {
    const initials =
        String(name || "E")
            .trim()
            .split(" ")
            .slice(0, 2)
            .map((p) => p[0])
            .join("")
            .toUpperCase() || "E";

    return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect width='96' height='96' rx='48' fill='%23dbeafe'/%3E%3Ctext x='50%25' y='54%25' text-anchor='middle' font-family='Arial' font-size='30' font-weight='700' fill='%232563eb'%3E${encodeURIComponent(initials)}%3C/text%3E%3C/svg%3E`;
};

const isLatLngLocation = (value = "") => /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(String(value).trim());

const mapAttendance = (item) => {
    const employee = item.employee || {};
    const workMinutes = Number(item.workMinutes || 0);
    const details = attendanceDisplay(item);

    return {
        id: item.id,
        empID: item.id,
        empImage: resolveAssetUrl(employee.photo || employee.avatar || employee.image || "", fallbackImage(employee.fullName), "employees"),
        empName: employee.fullName || "-",
        empCode: employee.employeeNo || "-",
        empDepartment: employee.department?.name || "-",
        empRole: employee.position?.title || "-",
        empDate: details.protected ? details.workDate || "—" : formatDate(item.date),
        empCheckIn: details.protected ? formatDashboardPunch(item.checkIn, details.timeZone) : formatTime(item.checkIn),
        empCheckOut: details.protected ? formatDashboardPunch(item.checkOut, details.timeZone) : formatTime(item.checkOut),
        empWorkHours: details.protected ? details.net : workMinutes ? formatWorkMinutes(workMinutes) : "-",
        details,
        empLocation: item.location || "-",
        empAttendanceStatus: statusLabel(item.status),
        raw: item,
    };
};

function AttendanceModal({
    open,
    onOpenChange,
    mode = "add",
    employees = [],
    initialData = null,
    onSubmit,
}) {
    const [saving, setSaving] = useState(false);
    const [gpsLoading, setGpsLoading] = useState(false);
    const [formData, setFormData] = useState({});

    useEffect(() => {
        if (!open) return;

        const raw = initialData?.raw || {};

        setFormData({
            employeeId: raw.employeeId || employees?.[0]?.id || "",
            date: toDateInputValue(raw.date || new Date()),
            checkIn: raw.checkIn ? toDateTimeLocalValue(raw.checkIn) : makeDateTimeForToday(9, 0),
            checkOut: raw.checkOut ? toDateTimeLocalValue(raw.checkOut) : makeDateTimeForToday(18, 0),
            location: raw.location || "",
            status: raw.status || statusValue(initialData?.empAttendanceStatus || "PRESENT"),
        });
    }, [open, initialData, employees]);

    const workMinutes = useMemo(
        () => calculateWorkMinutes(formData.checkIn, formData.checkOut),
        [formData.checkIn, formData.checkOut]
    );

    const setValue = (name, value) => {
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleUseGps = () => {
        if (!navigator.geolocation) {
            alert("GPS location is not supported by this browser.");
            return;
        }

        setGpsLoading(true);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const latitude = position.coords.latitude.toFixed(6);
                const longitude = position.coords.longitude.toFixed(6);
                setValue("location", `${latitude}, ${longitude}`);
                setGpsLoading(false);
            },
            (error) => {
                console.error("GPS error", error);
                alert("Location permission denied or unavailable.");
                setGpsLoading(false);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 60000,
            }
        );
    };

    const handleSubmit = async () => {
        if (!formData.employeeId) {
            alert("Please select an employee.");
            return;
        }

        if (!formData.date) {
            alert("Please select attendance date.");
            return;
        }

        try {
            setSaving(true);

            await onSubmit({
                employeeId: formData.employeeId,
                date: formData.date,
                checkIn: formData.checkIn || null,
                checkOut: formData.checkOut || null,
                workMinutes,
                location: formData.location || null,
                status: formData.status || "PRESENT",
            });
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto dark:bg-slate-900">
                <DialogHeader>
                    <DialogTitle>{mode === "edit" ? "Edit Attendance" : "Add Attendance"}</DialogTitle>
                    <DialogDescription>
                        {mode === "edit" ? "Update this attendance record." : "Create a new attendance record."}
                    </DialogDescription>
                </DialogHeader>

                <div className="mt-2 space-y-4">
                    <div className="space-y-1">
                        <label className="text-sm font-medium">
                            Employee <span className="text-red-500">*</span>
                        </label>
                        <Select
                            value={formData.employeeId || ""}
                            onValueChange={(value) => setValue("employeeId", value)}
                        >
                            <SelectTrigger className="w-full dark:bg-slate-950">
                                <SelectValue placeholder="Select employee" />
                            </SelectTrigger>
                            <SelectContent>
                                {employees.map((employee) => (
                                    <SelectItem key={employee.id} value={employee.id}>
                                        {employee.fullName} {employee.employeeNo ? `(${employee.employeeNo})` : ""}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-1">
                        <label className="text-sm font-medium">
                            Date <span className="text-red-500">*</span>
                        </label>
                        <Input
                            type="date"
                            value={formData.date || ""}
                            onChange={(event) => setValue("date", event.target.value)}
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1">
                            <label className="text-sm font-medium">Check In</label>
                            <Input
                                type="datetime-local"
                                value={formData.checkIn || ""}
                                onChange={(event) => setValue("checkIn", event.target.value)}
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-sm font-medium">Check Out</label>
                            <Input
                                type="datetime-local"
                                value={formData.checkOut || ""}
                                onChange={(event) => setValue("checkOut", event.target.value)}
                            />
                        </div>
                    </div>

                    <div className="space-y-1">
                        <label className="text-sm font-medium">Work Time</label>
                        <Input value={formatWorkMinutes(workMinutes)} readOnly className="bg-slate-100 dark:bg-slate-950" />
                        <p className="text-xs text-muted-foreground">
                            Work time will be calculated automatically from check in and check out time.
                        </p>
                    </div>

                    <div className="space-y-1">
                        <label className="text-sm font-medium">Location</label>
                        <div className="flex gap-2">
                            <Input
                                value={formData.location || ""}
                                placeholder="Location name or GPS coordinate"
                                onChange={(event) => setValue("location", event.target.value)}
                            />
                            <Button
                                type="button"
                                variant="outline"
                                className="shrink-0 gap-2"
                                onClick={handleUseGps}
                                disabled={gpsLoading}
                            >
                                {gpsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
                                GPS
                            </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Optional. User can type location manually or use GPS permission.
                        </p>
                    </div>

                    <div className="space-y-1">
                        <label className="text-sm font-medium">Status</label>
                        <Select value={formData.status || "PRESENT"} onValueChange={(value) => setValue("status", value)}>
                            <SelectTrigger className="w-full dark:bg-slate-950">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="PRESENT">Present</SelectItem>
                                <SelectItem value="ABSENT">Absent</SelectItem>
                                <SelectItem value="LATE">Late</SelectItem>
                                <SelectItem value="ON_LEAVE">On Leave</SelectItem>
                                <SelectItem value="HALF_DAY">Half Day</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="mt-4 flex justify-end gap-2">
                    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
                        Cancel
                    </Button>
                    <Button onClick={handleSubmit} disabled={saving}>
                        {saving ? "Saving..." : "Save"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function AttendanceViewModal({ open, onOpenChange, data }) {
    const raw = data?.raw || {};
    const location = data?.empLocation || raw.location || "-";

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto dark:bg-slate-900">
                <DialogHeader>
                    <DialogTitle>Attendance details</DialogTitle>
                    <DialogDescription>Quick view of this attendance record.</DialogDescription>
                </DialogHeader>

                <div className="mt-2 rounded-md border bg-slate-50 p-4 dark:bg-slate-950">
                    <div className="flex items-center gap-3">
                        <img
                            src={data?.empImage || fallbackImage(data?.empName)}
                            alt={data?.empName || "Employee"}
                            className="h-12 w-12 rounded-full object-cover"
                        />
                        <div>
                            <h3 className="font-semibold text-slate-900 dark:text-slate-100">{data?.empName || "-"}</h3>
                            <p className="text-sm text-muted-foreground">{data?.empCode || "-"}</p>
                        </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div>
                            <p className="text-muted-foreground">Date</p>
                            <p className="font-medium">{data?.empDate || "-"}</p>
                        </div>
                        <div>
                            <p className="text-muted-foreground">Status</p>
                            <p className="font-medium">{data?.empAttendanceStatus || "-"}</p>
                        </div>
                        <div>
                            <p className="text-muted-foreground">Check In</p>
                            <p className="font-medium">{data?.empCheckIn || "-"}</p>
                        </div>
                        <div>
                            <p className="text-muted-foreground">Check Out</p>
                            <p className="font-medium">{data?.empCheckOut || "-"}</p>
                        </div>
                        <div>
                            <p className="text-muted-foreground">Work Time</p>
                            <p className="font-medium">{data?.empWorkHours || "-"}</p>
                        </div>
                        <div>
                            <p className="text-muted-foreground">Department</p>
                            <p className="font-medium">{data?.empDepartment || "-"}</p>
                        </div>
                    </div>

                    {data?.details && <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        {[["Record state", data.details.state], ["Attendance source", data.details.source],
                            ["Historical shift", data.details.shift], ["Shift timezone", data.details.timeZone || "—"],
                            ["Late", data.details.late], ["Early exit", data.details.early],
                            ["Overtime candidate (not approved)", data.details.overtime],
                            ["Checkout deadline", formatDashboardPunch(data.details.deadline, data.details.timeZone)],
                            ["Check-in device verified", data.details.checkInVerified ? "Yes" : "Not verified"],
                            ["Check-out device verified", data.details.checkOutVerified ? "Yes" : "Not verified"]].map(([label, value]) => (
                                <div key={label}><p className="text-muted-foreground">{label}</p><p className="font-medium break-words">{value}</p></div>
                            ))}
                        {data.details.protected && <p className="col-span-2 text-xs text-muted-foreground">Calculated history is protected. Device verification does not establish physical location.</p>}
                    </div>}
                    <div className="mt-4 text-sm">
                        <p className="text-muted-foreground">Location</p>
                        {isLatLngLocation(location) ? (
                            <a
                                className="font-medium text-blue-600 hover:underline"
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`}
                                target="_blank"
                                rel="noreferrer"
                            >
                                {location}
                            </a>
                        ) : (
                            <p className="font-medium">{location}</p>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

export default function Attendance() {
    const [search, setSearch] = React.useState("");
    const [employeeId, setEmployeeId] = React.useState("all");
    const [status, setStatus] = React.useState("all");
    const [selectedDate, setSelectedDate] = React.useState(toDateInputValue(new Date()));
    const [loading, setLoading] = React.useState(false);
    const [rows, setRows] = React.useState([]);
    const [summary, setSummary] = React.useState({});
    const [dashboardPage, setDashboardPage] = useState(null);
    const [asOf, setAsOf] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [loadedQuery, setLoadedQuery] = useState(null);
    const [reloadVersion, setReloadVersion] = useState(0);
    const requestVersion = React.useRef(0);
    const [pagination, setPagination] = React.useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
    const [employees, setEmployees] = React.useState([]);
    const [deletingId, setDeletingId] = React.useState(null);

    const [selectedItem, setSelectedItem] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [overtimeItem, setOvertimeItem] = useState(null);
    const [addOpen, setAddOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);

    const [isInventoryReportVisible] = useState(true);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);

    const categoryColors = {
        "Store Operations": "bg-blue-100 text-blue-600",
        "POS Operations": "bg-purple-100 text-purple-600",
        Inventory: "bg-emerald-100 text-emerald-700",
        Sales: "bg-sky-100 text-sky-600",
        "Customer Service": "bg-orange-100 text-orange-600",
        Finance: "bg-green-100 text-green-600",
        HR: "bg-rose-100 text-rose-600",
        IT: "bg-indigo-100 text-indigo-600",
    };

    const loadOptions = async () => {
        try {
            const data = await getAttendanceOptions();
            setEmployees(data.employees || []);
        } catch (error) {
            console.error("Failed to load HRM options", error);
        }
    };

    const queryKey = JSON.stringify([search, employeeId, status, selectedDate, page, rowsPerPage, reloadVersion]);
    const loadAttendance = useCallback(async () => {
        const version = ++requestVersion.current;
        try {
            setLoading(true);
            setLoadError(false);
            const data = await getAttendance({
                search,
                employeeId,
                status,
                startDate: selectedDate,
                endDate: selectedDate,
                page,
                limit: rowsPerPage,
            });
            if (version !== requestVersion.current) return;
            setRows((data.attendance || data.items || []).map(mapAttendance));
            setDashboardPage(pageDashboard(data.dashboardPage));
            setAsOf(data.asOf || null);
            setLoadedQuery(queryKey);
            setSummary(data.summary || {});
            setPagination(data.pagination || { total: 0, page, limit: rowsPerPage, totalPages: 1 });
        } catch (error) {
            if (version !== requestVersion.current) return;
            console.error("Failed to load attendance", error);
            setRows([]);
            setSummary({});
            setDashboardPage(null);
            setAsOf(null);
            setLoadedQuery(queryKey);
            setPagination({ total: 0, page, limit: rowsPerPage, totalPages: 1 });
            setLoadError(true);
        } finally {
            if (version === requestVersion.current) setLoading(false);
        }
    }, [search, employeeId, status, selectedDate, page, rowsPerPage, queryKey]);

    useEffect(() => {
        loadOptions();
    }, []);

    const invalidateAttendanceRequest = useCallback(() => {
        requestVersion.current++;
    }, []);

    useEffect(() => {
        const timer = setTimeout(loadAttendance, 250);
        return () => { clearTimeout(timer); invalidateAttendanceRequest(); };
    }, [loadAttendance, invalidateAttendanceRequest]);

    const handleAddSave = async (payload) => {
        if (!can("hrm.attendance.create")) return;
        try {
            await createAttendance(payload);
            setAddOpen(false);
            setReloadVersion(version => version + 1);
        } catch (error) {
            console.error("Failed to create attendance", error);
            alert(error?.response?.data?.message || "Failed to create attendance.");
        }
    };

    const handleEditSave = async (payload) => {
        if (!can("hrm.attendance.update") || !selectedItem?.id || isProtectedAttendance(selectedItem.raw)) return;

        try {
            await updateAttendance(selectedItem.id, payload);
            setEditOpen(false);
            setSelectedItem(null);
            setReloadVersion(version => version + 1);
        } catch (error) {
            console.error("Failed to update attendance", error);
            alert(error?.response?.data?.message || "Failed to update attendance.");
        }
    };

    const handleDelete = async (row) => {
        if (!can("hrm.attendance.delete") || !row?.id || isProtectedAttendance(row.raw)) return;
        if (!window.confirm("Delete this attendance record?")) return;
        try {
            setDeletingId(row.id);
            await deleteAttendance(row.id);
            setReloadVersion(version => version + 1);
        } catch (error) {
            console.error("Failed to delete attendance", error);
        } finally {
            setDeletingId(null);
        }
    };

    const awaitingPage = loading || loadedQuery !== queryKey;
    const exportCurrentPage = () => {
        if (awaitingPage || loadError || !rows.length) return;
        const blob = new Blob(["\uFEFF", attendancePageCsv(rows)], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `attendance-${selectedDate}-page-${pagination.page || page}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const totalPages = Math.max(1, Number(pagination.totalPages || 1));
    const currentPage = Math.min(page, totalPages);
    const paginatedRows = awaitingPage ? [] : rows;

    const makePageList = () => {
        const pages = [];
        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i += 1) pages.push(i);
        } else {
            pages.push(1);
            let start = Math.max(2, currentPage - 1);
            let end = Math.min(totalPages - 1, currentPage + 1);
            if (start > 2) pages.push("ellipsis-start");
            for (let i = start; i <= end; i += 1) pages.push(i);
            if (end < totalPages - 1) pages.push("ellipsis-end");
            pages.push(totalPages);
        }
        return pages;
    };

    const pageItems = makePageList();

    const [selectedIds, setSelectedIds] = useState([]);
    const currentPageIds = paginatedRows.map((r) => r.empID);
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

    return (
        <div className="w-full min-w-0 [contain:inline-size] space-y-4">
            <ProductsDate />

            <div className="w-full">
                <AttendanceHeader
                    attendanceRate={awaitingPage || loadError || !summary.totalEmployees ? null : summary.attendanceRate}
                    rateBasis={awaitingPage || loadError ? undefined : summary.attendanceRateBasis}
                    date={selectedDate}
                    onDateChange={(value) => {
                        setSelectedDate(value);
                        setPage(1);
                    }}
                />
                <EmployeeView summary={awaitingPage || loadError ? {} : summary} />
                <section aria-label="Attendance details current page" className="mb-4 rounded-lg border bg-white p-4 dark:bg-slate-900">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div><h2 className="font-semibold">Attendance details — current page</h2>
                            <p className="text-xs text-muted-foreground">Counts are for this page only. Overtime candidates are not approved overtime.</p></div>
                        <Button variant="outline" size="sm" onClick={loadAttendance} disabled={awaitingPage}>Refresh attendance</Button>
                    </div>
                    {awaitingPage ? <p className="mt-3 text-sm text-muted-foreground">Loading details…</p> : loadError ? <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-300">Unable to load attendance. Please refresh.</p> : dashboardPage ? <>
                        <p className="mt-2 text-xs text-muted-foreground">{`${dashboardPage.records} records · Server snapshot (UTC): ${formatDashboardPunch(asOf, "UTC")}`}</p>
                        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                            {dashboardCards.map(([label, key]) => <div key={key} className="rounded-md bg-slate-50 p-3 dark:bg-slate-800"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-semibold">{dashboardPage[key]}</p></div>)}
                        </div>
                    </> : <p className="mt-3 text-sm text-muted-foreground">Detailed summary unavailable.</p>}
                </section>
            </div>

            <div className="w-full flex flex-col flex-wrap items-center justify-between gap-3 rounded-md border bg-white dark:bg-slate-900">
                <div className="flex w-full flex-wrap items-center p-3 gap-2">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search employee name"
                            className="pl-8"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                        />
                    </div>

                    <div className="ml-auto gap-3 flex flex-wrap">
                        <Select value={employeeId} onValueChange={(value) => { setEmployeeId(value); setPage(1); }}>
                            <SelectTrigger className="w-42.5">
                                <SelectValue placeholder="Employee" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Employee</SelectItem>
                                {employees.map((item) => (
                                    <SelectItem key={item.id} value={item.id}>{item.fullName}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
                            <SelectTrigger className="w-42.5">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="PRESENT">Present</SelectItem>
                                <SelectItem value="ABSENT">Absent</SelectItem>
                                <SelectItem value="LATE">Late</SelectItem>
                                <SelectItem value="ON_LEAVE">On Leave</SelectItem>
                                <SelectItem value="HALF_DAY">Half Day</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <ButtonComponent
                        title="Export current page"
                        onClick={exportCurrentPage}
                        disabled={awaitingPage || loadError || !rows.length}
                        isVisible={isInventoryReportVisible}
                        className="bg-green-600 text-white gap-2 hover:bg-orange-600"
                        icon={<Download size={16} />}
                    >
                        <PlusCircle size={20} />
                    </ButtonComponent>

                    <ButtonComponent
                        title="Mark Attendance"
                        permission="hrm.attendance.create"
                        isVisible={isInventoryReportVisible}
                        className="bg-blue-600 text-white gap-2 hover:bg-orange-600"
                        icon={<Clock size={16} />}
                        onClick={() => {
                            setSelectedItem(null);
                            setAddOpen(true);
                        }}
                    >
                        <PlusCircle size={20} />
                    </ButtonComponent>
                </div>

                <div className="w-full min-w-0">
                    <Table className="min-w-full">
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

                                <TableHead>Employee</TableHead>
                                <TableHead>Employee ID</TableHead>
                                <TableHead>Department</TableHead>
                                <TableHead>Position</TableHead>
                                <TableHead>Check In</TableHead>
                                <TableHead>Check Out</TableHead>
                                <TableHead>Work Hours</TableHead>
                                <TableHead>Shift / Timezone</TableHead>
                                <TableHead>Late / Early exit</TableHead>
                                <TableHead>Overtime candidate</TableHead>
                                <TableHead>Source / Record state</TableHead>
                                <TableHead>Location</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Action</TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            {awaitingPage ? (
                                <TableRow>
                                    <TableCell colSpan={15} className="h-24 text-center">
                                        <div className="inline-flex items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading attendance…
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : paginatedRows.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={15}
                                        className="h-24 text-center text-muted-foreground"
                                    >
                                        {loadError ? "Attendance unavailable" : "No attendance found"}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedRows.map((r) => (
                                    <TableRow key={r.empID}>
                                        <TableCell>
                                            <Checkbox
                                                aria-label={`Select ${r.empName || r.empID}`}
                                                checked={selectedIds.includes(r.empID)}
                                                onCheckedChange={(checked) => handleToggleRow(r.empID, checked)}
                                            />
                                        </TableCell>

                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <div className="h-9 w-9 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center shrink-0">
                                                    <img
                                                        src={r.empImage}
                                                        alt={r.empName}
                                                        className="h-full w-full object-cover"
                                                        loading="lazy"
                                                    />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="font-medium">
                                                        {r.empName}
                                                    </span>
                                                    <span className="text-[11px] text-muted-foreground">{r.empDate}</span>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>{r.empCode}</TableCell>
                                        <TableCell>
                                            <div className={`inline-flex items-center justify-center px-3 py-1 min-w-[120px] h-7 rounded-full text-xs font-medium ${categoryColors[r.empDepartment] || "bg-slate-100 text-slate-700"}`}>
                                                {r.empDepartment}
                                            </div>
                                        </TableCell>
                                        <TableCell>{r.empRole}</TableCell>
                                        <TableCell>
                                            {r.empCheckIn && r.empCheckIn !== "-" ? (
                                                <div className="flex items-center gap-1">
                                                    <Clock className="text-green-500" size={14} />
                                                    {r.empCheckIn}
                                                </div>
                                            ) : <span>-</span>}
                                        </TableCell>

                                        <TableCell>
                                            {r.empCheckOut && r.empCheckOut !== "-" ? (
                                                <div className="flex items-center gap-1">
                                                    <Clock className="text-red-500" size={14} />
                                                    {r.empCheckOut}
                                                </div>
                                            ) : <span>-</span>}
                                        </TableCell>

                                        <TableCell>{r.empWorkHours}</TableCell>
                                        <TableCell><div>{r.details.shift}</div><div className="text-xs text-muted-foreground">{r.details.timeZone || "—"}</div></TableCell>
                                        <TableCell><div>Late: {r.details.late}</div><div className="text-xs text-muted-foreground">Early: {r.details.early}</div></TableCell>
                                        <TableCell>{r.details.overtime}</TableCell>
                                        <TableCell><div className="font-medium">{r.details.source}</div><div className={`text-xs ${["Missing checkout", "Review required"].includes(r.details.state) ? "text-red-600 dark:text-red-300" : "text-muted-foreground"}`}>{r.details.state}</div></TableCell>
                                        <TableCell>
                                            {r.empLocation && r.empLocation !== "-" ? (
                                                <div className="flex items-center gap-1">
                                                    <MapPin className="text-gray-500" size={14} />
                                                    {isLatLngLocation(r.empLocation) ? (
                                                        <a
                                                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.empLocation)}`}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-blue-600 hover:underline"
                                                        >
                                                            GPS Location
                                                        </a>
                                                    ) : (
                                                        r.empLocation
                                                    )}
                                                </div>
                                            ) : <span>-</span>}
                                        </TableCell>
                                        <TableCell>
                                            <div className={`inline-flex items-center justify-center px-3 py-1 min-w-20 h-7 rounded-full text-xs font-medium ${r.empAttendanceStatus === "Present" ? "bg-emerald-500 text-white" : r.empAttendanceStatus === "Late" ? "bg-orange-500 text-white" : r.empAttendanceStatus === "On Leave" ? "bg-blue-400 text-white" : r.empAttendanceStatus === "Half Day" ? "bg-purple-600 text-white" : r.empAttendanceStatus === "Absent" ? "bg-red-600 text-white" : "bg-slate-200 text-slate-700"}`}>
                                                {r.empAttendanceStatus}
                                            </div>
                                        </TableCell>
                                        <TableCell>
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
                                                            setSelectedItem(r);
                                                            setViewOpen(true);
                                                        }}
                                                    >
                                                        <Eye className="h-4 w-4" /> View
                                                    </DropdownMenuItem>
                                                    {r.raw?.dashboard?.state === "COMPLETED" && r.raw.dashboard.overtimeCandidateMinutes > 0 && canAll(REVIEW_READ) && (
                                                        <DropdownMenuItem className="gap-2" onClick={() => setOvertimeItem(r)}><Clock className="h-4 w-4" /> Overtime review</DropdownMenuItem>
                                                    )}
                                                    {can("hrm.attendance.update") && !r.details.protected && (
                                                    <DropdownMenuItem
                                                        className="gap-2"
                                                        onClick={() => {
                                                            setSelectedItem(r);
                                                            setEditOpen(true);
                                                        }}
                                                    >
                                                        <Edit className="h-4 w-4" /> Edit
                                                    </DropdownMenuItem>
                                                    )}
                                                    {can("hrm.attendance.delete") && !r.details.protected && (
                                                    <DropdownMenuItem className="gap-2 text-destructive" disabled={deletingId === r.id} onClick={() => handleDelete(r)}>
                                                        <Trash2 className="h-4 w-4" /> {deletingId === r.id ? "Deleting..." : "Delete"}
                                                    </DropdownMenuItem>
                                                    )}
                                                    {r.details.protected && <DropdownMenuItem disabled>Protected record</DropdownMenuItem>}
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                <div className="flex w-full -mt-3 flex-wrap items-center justify-between gap-3">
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

                    <div className="flex items-center gap-1 pr-3">
                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={awaitingPage || currentPage === 1}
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
                                    disabled={awaitingPage}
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
                            disabled={awaitingPage || currentPage === totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        >
                            Next
                        </Button>
                    </div>
                </div>
            </div>

            {overtimeItem && <OvertimeReviewDialog key={overtimeItem.id} item={overtimeItem} onClose={() => setOvertimeItem(null)} />}

            <AttendanceViewModal
                open={viewOpen}
                onOpenChange={setViewOpen}
                data={selectedItem}
            />

            <AttendanceModal
                open={addOpen}
                onOpenChange={setAddOpen}
                mode="add"
                employees={employees}
                onSubmit={handleAddSave}
            />

            <AttendanceModal
                open={editOpen}
                onOpenChange={setEditOpen}
                mode="edit"
                employees={employees}
                initialData={selectedItem}
                onSubmit={handleEditSave}
            />

            <Footer />
        </div>
    );
}
