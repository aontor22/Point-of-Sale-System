import EmployeeView from '@/components/view/EmployeeView'
import React, { useCallback, useEffect, useRef, useState } from 'react'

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
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { appToast } from "@/components/ui/AppToast";
import { hasPermission } from "@/utils/permissions";

import {
    Loader2,
    Search,
    PlusCircle,
    Download,
    Plus,
    Mail,
    PhoneCall,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ButtonComponent from '@/components/ui/ChangeButton'
import { useNavigate } from 'react-router-dom';
import { getEmployees, getEmployeeOptions, updateEmployee } from '@/services/hrmService';
import { resolveAssetUrl } from "@/lib/api";

const formatDate = (value) => {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

const statusLabel = (value = "") => {
    const map = {
        ACTIVE: "Active",
        INACTIVE: "Inactive",
        TERMINATED: "Terminated",
    };
    return map[value] || value || "-";
};

const fallbackImage = (name = "Employee") => {
    const initials = String(name || "E").trim().split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "E";
    return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect width='96' height='96' rx='48' fill='%23dbeafe'/%3E%3Ctext x='50%25' y='54%25' text-anchor='middle' font-family='Arial' font-size='30' font-weight='700' fill='%232563eb'%3E${encodeURIComponent(initials)}%3C/text%3E%3C/svg%3E`;
};

const mapEmployee = (item) => ({
    id: item.id,
    empID: item.id,
    empImage: resolveAssetUrl(item.photo || item.avatar || item.image || "", fallbackImage(item.fullName), "employees"),
    empName: item.fullName || "-",
    empEmail: item.email || "-",
    empPhone: item.phone || "-",
    empCode: item.employeeNo || "-",
    empDepartment: item.department?.name || "-",
    empRole: item.position?.title || "-",
    empHireDate: formatDate(item.startDate),
    empStatus: statusLabel(item.status),
    raw: item,
});

export default function Employee() {
    const [search, setSearch] = React.useState("");
    const [departmentId, setDepartmentId] = React.useState("all");
    const [status, setStatus] = React.useState("all");
    const [loading, setLoading] = React.useState(false);
    const [rows, setRows] = React.useState([]);
    const [summary, setSummary] = React.useState({});
    const [pagination, setPagination] = React.useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
    const [departments, setDepartments] = React.useState([]);
    const [shifts, setShifts] = useState([]);
    const [shiftOptionsReady, setShiftOptionsReady] = useState(false);
    const [shiftEmployee, setShiftEmployee] = useState(null);
    const [selectedShiftId, setSelectedShiftId] = useState("none");
    const [savingShift, setSavingShift] = useState(false);
    const shiftSaveLock = useRef(false);
    const canUpdateShift = hasPermission("hrm.employees.update");

    const [isInventoryReportVisible] = useState(true);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);

    const navigate = useNavigate();

    const handleAddEmployeeClick = () => {
        if (!hasPermission("hrm.employees.create")) return;
        navigate("/hrm/employees/add");
    };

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
            const data = await getEmployeeOptions();
            setDepartments(data.departments || []);
            setShifts((data.shifts || []).filter((shift) => shift.status === true && Number.isInteger(shift.lateGraceMinutes)));
            setShiftOptionsReady(true);
        } catch (error) {
            console.error("Failed to load HRM options", error);
        }
    };

    const loadEmployees = useCallback(async () => {
        try {
            setLoading(true);
            const data = await getEmployees({
                search,
                departmentId,
                status,
                page,
                limit: rowsPerPage,
            });
            setRows((data.employees || data.items || []).map(mapEmployee));
            setSummary(data.summary || {});
            setPagination(data.pagination || { total: 0, page, limit: rowsPerPage, totalPages: 1 });
        } catch (error) {
            console.error("Failed to load employees", error);
            setRows([]);
        } finally {
            setLoading(false);
        }
    }, [search, departmentId, status, page, rowsPerPage]);

    useEffect(() => {
        loadOptions();
    }, []);

    useEffect(() => {
        const timer = setTimeout(loadEmployees, 250);
        return () => clearTimeout(timer);
    }, [loadEmployees]);

    const openShiftEditor = (employee) => {
        if (!canUpdateShift || !shiftOptionsReady || shiftSaveLock.current) return;
        setShiftEmployee(employee);
        setSelectedShiftId(employee.raw.shiftId || "none");
    };

    const closeShiftEditor = () => {
        if (!shiftSaveLock.current) setShiftEmployee(null);
    };

    const saveEmployeeShift = async () => {
        if (!shiftEmployee || !hasPermission("hrm.employees.update") || shiftSaveLock.current) return;
        const shiftId = selectedShiftId === "none" ? null : selectedShiftId;
        if (shiftId === (shiftEmployee.raw.shiftId || null)) return;
        if (shiftId && !shifts.some((shift) => shift.id === shiftId)) return;
        shiftSaveLock.current = true;
        setSavingShift(true);
        try {
            const updated = await updateEmployee(shiftEmployee.empID, { shiftId });
            if (!updated || updated.shiftId !== shiftId) {
                throw new Error("Shift assignment was not confirmed by the server");
            }
            setRows((previous) => previous.map((row) => row.empID === updated.id ? mapEmployee(updated) : row));
            setShiftEmployee(null);
            appToast.success("Employee shift updated successfully");
            await loadEmployees();
        } catch (error) {
            appToast.error(error?.response?.data?.message || error?.message || "Failed to update employee shift");
        } finally {
            shiftSaveLock.current = false;
            setSavingShift(false);
        }
    };

    const totalPages = Math.max(1, Number(pagination.totalPages || 1));
    const currentPage = Math.min(page, totalPages);
    const paginatedRows = rows;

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
        <div className="space-y-4">
            <ProductsDate />
            <EmployeeView summary={summary} />

            <div className="flex-1 flex-wrap items-center justify-between gap-3 rounded-md border bg-white dark:bg-slate-900">
                <div className="flex w-full items-center p-3 gap-2">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search employee name, ID, email, phone"
                            className="pl-8"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                        />
                    </div>

                    <div className="ml-auto gap-3 flex">
                        <Select value={departmentId} onValueChange={(value) => { setDepartmentId(value); setPage(1); }}>
                            <SelectTrigger className="w-42.5">
                                <SelectValue placeholder="Department" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Department</SelectItem>
                                {departments.map((dept) => (
                                    <SelectItem key={dept.id} value={dept.id}>{dept.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
                            <SelectTrigger className="w-42.5">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="ACTIVE">Active</SelectItem>
                                <SelectItem value="INACTIVE">Inactive</SelectItem>
                                <SelectItem value="TERMINATED">Terminated</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <ButtonComponent
                        title="Export"
                        isVisible={isInventoryReportVisible}
                        className="bg-green-600 text-white gap-2 hover:bg-orange-600"
                        icon={<Download size={16} />}
                    ><PlusCircle size={20} /></ButtonComponent>

                    <ButtonComponent
                        title="Add Employee"
                        permission="hrm.employees.create"
                        isVisible={isInventoryReportVisible}
                        onClick={handleAddEmployeeClick}
                        className="bg-blue-600 text-white gap-2 hover:bg-orange-600"
                        icon={<Plus size={16} />}
                    ><PlusCircle size={20} /></ButtonComponent>
                </div>

                <div className="overflow-hidden">
                    <Table>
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
                                <TableHead>Shift</TableHead>
                                <TableHead>Contact</TableHead>
                                <TableHead>Join Date</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead></TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={10} className="h-24 text-center">
                                        <div className="inline-flex items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading employees…
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : paginatedRows.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={10}
                                        className="h-24 text-center text-muted-foreground"
                                    >
                                        No employees found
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
                                                    <span className="font-medium">{r.empName}</span>
                                                    <span className="text-xs text-muted-foreground">
                                                        {r.empEmail}
                                                    </span>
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
                                            {r.raw.shift ? (
                                                <div className="flex flex-col">
                                                    <span className="font-medium">{r.raw.shift.name}</span>
                                                    <span className="text-xs text-muted-foreground">{r.raw.shift.startTime} – {r.raw.shift.endTime}{r.raw.shift.status === false ? " (Inactive)" : ""}</span>
                                                </div>
                                            ) : (
                                                <span className="text-xs text-muted-foreground">No Shift Assigned</span>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col text-slate-600">
                                                <span className="flex items-center font-medium text-muted-foreground gap-1"><Mail size={14} />{r.empEmail}</span>
                                                <span className="flex items-center text-xs text-muted-foreground gap-1 "><PhoneCall size={12} /> {r.empPhone}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>{r.empHireDate}</TableCell>
                                        <TableCell>
                                            <div className={`inline-flex items-center justify-center px-3 py-1 min-w-20 h-7 rounded-full text-xs font-medium ${r.empStatus === "Active" ? "bg-emerald-500 text-white" : r.empStatus === "Inactive" ? "bg-gray-500 text-white" : r.empStatus === "Terminated" ? "bg-red-500 text-white" : "bg-slate-200 text-slate-700"}`}>
                                                {r.empStatus}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            {canUpdateShift && Object.hasOwn(r.raw, "shiftId") && (
                                                <Button type="button" variant="outline" size="sm" disabled={!shiftOptionsReady || savingShift} onClick={() => openShiftEditor(r)}>
                                                    {r.raw.shiftId ? "Change Shift" : "Assign Shift"}
                                                </Button>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center text-sm text-muted-foreground">
                        <span className='p-4'>Row per page:</span>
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
                            disabled={currentPage === 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                            Prev
                        </Button>

                        {pageItems.map((item, idx) =>
                            typeof item === "number" ? (
                                <Button
                                    key={idx}
                                    className={item === currentPage
                                        ? "bg-blue-600 text-white hover:bg-blue-700"
                                        : "bg-white dark:bg-slate-700 dark:text-white hover:bg-gray-200 dark:hover:bg-slate-600 text-slate-800"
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
            </div>

            <Dialog open={Boolean(shiftEmployee)} onOpenChange={(open) => { if (!open) closeShiftEditor(); }}>
                <DialogContent showCloseButton={!savingShift}>
                    <DialogHeader>
                        <DialogTitle>Assign Employee Shift</DialogTitle>
                        <DialogDescription>{shiftEmployee?.empName} — {shiftEmployee?.empCode}</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                        <Label htmlFor="assigned-shift">Assigned Shift</Label>
                        <Select value={selectedShiftId} onValueChange={setSelectedShiftId} disabled={savingShift}>
                            <SelectTrigger id="assigned-shift" className="w-full">
                                <SelectValue placeholder="Select shift" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">No Shift Assigned</SelectItem>
                                {shiftEmployee?.raw.shiftId && !shifts.some((shift) => shift.id === shiftEmployee.raw.shiftId) && (
                                    <SelectItem value={shiftEmployee.raw.shiftId} disabled>
                                        {shiftEmployee.raw.shift?.name || "Current shift"} (Unavailable)
                                    </SelectItem>
                                )}
                                {shifts.map((shift) => (
                                    <SelectItem key={shift.id} value={shift.id}>{shift.name} ({shift.startTime} – {shift.endTime})</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">Select No Shift Assigned to remove the current assignment.</p>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={closeShiftEditor} disabled={savingShift}>Cancel</Button>
                        <Button type="button" onClick={saveEmployeeShift} disabled={savingShift || !shiftEmployee || selectedShiftId === (shiftEmployee.raw.shiftId || "none")}>
                            {savingShift ? "Saving..." : "Save Shift"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Footer />
        </div>
    );
}
