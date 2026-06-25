import React from "react";
import { Button } from "./button";
import { ChevronUp, FileSpreadsheet, FileText, RefreshCw } from "lucide-react";
import { canUiAction } from "@/utils/permissions";

export default function ExportsButtons({ onExportPdf, onExportXls, onRefresh }) {
    const canExport = canUiAction("export");

    return (
        <div className="flex items-center gap-2">
            {canExport && (
                <>
                    <Button
                        variant="outline"
                        size="icon"
                        className="h-10 w-10 rounded-md cursor-pointer border-slate-200 bg-white dark:bg-slate-800 shadow-sm hover:bg-slate-50"
                        onClick={onExportPdf}
                        title="Export PDF"
                    >
                        <FileText className="h-5 w-5 text-red-600" />
                    </Button>

                    <Button
                        variant="outline"
                        size="icon"
                        className="h-10 w-10 rounded-md cursor-pointer border-slate-200 bg-white dark:bg-slate-800 shadow-sm hover:bg-slate-50"
                        onClick={onExportXls}
                        title="Export XLSX"
                    >
                        <FileSpreadsheet className="h-5 w-5 text-green-700" />
                    </Button>
                </>
            )}

            <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-md cursor-pointer border-slate-200 bg-white dark:bg-slate-800 shadow-sm hover:bg-slate-50"
                onClick={onRefresh}
                title="Refresh"
            >
                <RefreshCw className="h-5 w-5 text-slate-700 dark:text-slate-300" />
            </Button>

            <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-md cursor-pointer border-slate-200 bg-white dark:bg-slate-800 shadow-sm hover:bg-slate-50"
                title="Collapse"
            >
                <ChevronUp className="h-5 w-5 text-slate-700 dark:text-slate-300" />
            </Button>
        </div>
    );
}
