import React from "react";
import { Button } from "./button";
import { FileSpreadsheet, FileText, FileType2, Loader2 } from "lucide-react";
import { canUiAction } from "@/utils/permissions";

export default function ReportExportButtons({
  onExportPdf,
  onExportXls,
  onExportCsv,
  loadingFormat = "",
}) {
  const canExport = canUiAction("export");

  if (!canExport) return null;

  const renderIcon = (format, Icon, className) =>
    loadingFormat === format ? (
      <Loader2 className="h-5 w-5 animate-spin text-slate-600" />
    ) : (
      <Icon className={`h-5 w-5 ${className}`} />
    );

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-10 w-10 rounded-md border-slate-200 bg-white shadow-sm hover:bg-slate-50 dark:bg-slate-700"
        onClick={onExportPdf}
        disabled={Boolean(loadingFormat)}
        title="Export filtered report as PDF"
      >
        {renderIcon("pdf", FileText, "text-red-600")}
      </Button>

      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-10 w-10 rounded-md border-slate-200 bg-white shadow-sm hover:bg-slate-50 dark:bg-slate-700"
        onClick={onExportXls}
        disabled={Boolean(loadingFormat)}
        title="Export filtered report as XLSX"
      >
        {renderIcon("xlsx", FileSpreadsheet, "text-green-700")}
      </Button>

      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-10 w-10 rounded-md border-slate-200 bg-white shadow-sm hover:bg-slate-50 dark:bg-slate-700"
        onClick={onExportCsv}
        disabled={Boolean(loadingFormat)}
        title="Export filtered report as CSV"
      >
        {renderIcon("csv", FileType2, "text-blue-700")}
      </Button>
    </div>
  );
}
