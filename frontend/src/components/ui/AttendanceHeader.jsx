import { useEffect, useState } from "react";
import { format } from "date-fns";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const pad = (num) => String(num).padStart(2, "0");

const toInputValue = (value) => {
    const date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) return "";

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const fromInputValue = (value) => {
    if (!value) return new Date();
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
};

export function AttendanceHeader({ attendanceRate = null, rateBasis, date: controlledDate, onDateChange }) {
    const [localDate, setLocalDate] = useState(controlledDate ? fromInputValue(controlledDate) : new Date());

    useEffect(() => {
        if (!controlledDate) return;
        setLocalDate(fromInputValue(controlledDate));
    }, [controlledDate]);

    const date = controlledDate ? fromInputValue(controlledDate) : localDate;

    const updateDate = (nextDate) => {
        const inputValue = toInputValue(nextDate);
        setLocalDate(nextDate);
        onDateChange?.(inputValue);
    };

    const handlePrevDay = () => {
        const d = new Date(date);
        d.setDate(d.getDate() - 1);
        updateDate(d);
    };

    const handleNextDay = () => {
        const d = new Date(date);
        d.setDate(d.getDate() + 1);
        updateDate(d);
    };

    const handleToday = () => updateDate(new Date());

    const handleChange = (e) => {
        const value = e.target.value;
        if (!value) return;
        updateDate(fromInputValue(value));
    };

    const inputValue = toInputValue(date);
    const formattedDate = format(date, "EEEE, MMMM d, yyyy");
    const safeAttendanceRate = typeof attendanceRate === "number" && Number.isFinite(attendanceRate) && attendanceRate >= 0 && attendanceRate <= 1 ? attendanceRate : null;

    return (
        <div className="w-full mb-6">
            <Card className="rounded-2xl shadow-md border border-slate-100 bg-white dark:bg-slate-800">
                <CardContent className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between py-4 px-3 sm:px-6">
                    <div className="flex flex-wrap min-w-0 items-center gap-3">
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="rounded-full h-9 w-9 shadow-sm"
                            onClick={handlePrevDay}
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>

                        <div className="flex items-center gap-2 px-4 py-1.5 rounded-full border bg-white shadow-sm relative dark:bg-slate-900">
                            <CalendarIcon className="h-4 w-4 text-slate-500" />
                            <div className="relative">
                                <input
                                    type="date"
                                    value={inputValue}
                                    onChange={handleChange}
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                />

                                <span className="text-sm text-slate-700 pointer-events-none whitespace-nowrap dark:text-slate-200">
                                    {formattedDate}
                                </span>
                            </div>
                        </div>

                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="rounded-full h-9 w-9 shadow-sm"
                            onClick={handleNextDay}
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>

                        <Button
                            type="button"
                            className="h-9 rounded-full px-5 bg-blue-600 hover:bg-blue-700 text-white shadow-md"
                            onClick={handleToday}
                        >
                            Today
                        </Button>
                    </div>

                    <div className="text-right">
                        <p className="text-xs font-medium text-slate-500">Attendance Rate</p>
                        <p className="text-2xl font-semibold text-emerald-500">
                            {safeAttendanceRate == null ? "—" : `${(safeAttendanceRate * 100).toFixed(1)}%`}
                        </p>
                        {rateBasis === "MATCHED_STAFF_RECORDED_ATTENDANCE" && <p className="text-xs text-slate-500">Recorded presence / matched staff</p>}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
