import React, { useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, XCircle } from "lucide-react";
import { ProductBulkUploadView } from "@/components/view/BulkView";
import {
  downloadProductImportErrorReport,
  downloadProductImportTemplate,
  importProducts,
  previewProductImport,
} from "@/services/productService";
import { appToast } from "@/components/ui/AppToast";
import { can } from "@/utils/permissions";

const downloadBlob = (blob, fileName) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

const buildUploadFormData = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return formData;
};

export function ProductBulkUpload({ className, onFilesSelected }) {
  const inputRef = useRef(null);
  const canImportProducts = can("products.import");

  const [isDragging, setIsDragging] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState(null);

  const selectedFile = selectedFiles[0] || null;

  const invalidPreviewRows = useMemo(
    () => (preview?.rows || []).filter((row) => row.valid === false),
    [preview]
  );

  const warningPreviewRows = useMemo(
    () => (preview?.rows || []).filter((row) => row.warnings?.length),
    [preview]
  );

  const canImportValidRows = !preview || Number(preview.validRows || 0) > 0;

  const handleFiles = (files) => {
    if (!can("products.import")) {
      appToast.error("Forbidden. You do not have permission to import products");
      return;
    }

    if (!files) return;

    const validFiles = Array.from(files).filter((file) =>
      /\.(xlsx?|csv)$/i.test(file.name)
    );

    if (!validFiles.length) {
      appToast.warning("Only .xls, .xlsx, and .csv files are allowed");
      return;
    }

    setSelectedFiles(validFiles);
    setResult(null);
    setPreview(null);

    if (onFilesSelected) {
      onFilesSelected(validFiles);
    }
  };

  const handleDownloadTemplate = async () => {
    if (!can("products.import")) {
      appToast.error("Forbidden. You do not have permission to import products");
      return;
    }

    try {
      setDownloading(true);
      const blob = await downloadProductImportTemplate();
      downloadBlob(blob, "product-import-template.xlsx");
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to download template");
    } finally {
      setDownloading(false);
    }
  };

  const handlePreview = async () => {
    if (!can("products.import")) {
      appToast.error("Forbidden. You do not have permission to import products");
      return;
    }

    if (!selectedFile) {
      appToast.warning("Please select a file first");
      return;
    }

    try {
      setPreviewing(true);
      setResult(null);
      const data = await previewProductImport(buildUploadFormData(selectedFile));
      setPreview(data);

      if (data.invalidRows > 0) {
        appToast.warning(`${data.invalidRows} row(s) need fixing before import`);
      } else {
        appToast.success("File validation passed");
      }
    } catch (error) {
      appToast.error(error?.response?.data?.message || error?.message || "Failed to preview file");
    } finally {
      setPreviewing(false);
    }
  };

  const handleUpload = async () => {
    if (!can("products.import")) {
      appToast.error("Forbidden. You do not have permission to import products");
      return;
    }

    if (!selectedFile) {
      appToast.warning("Please select a file first");
      return;
    }

    if (!canImportValidRows) {
      appToast.warning("No valid rows found to import");
      return;
    }

    try {
      setUploading(true);

      const response = await importProducts(buildUploadFormData(selectedFile));
      setResult(response.data);

      if (response.data?.failed > 0) {
        appToast.warning(`Imported ${response.data.imported} row(s), ${response.data.failed} row(s) failed`);
      } else {
        appToast.success("Bulk upload processed successfully");
      }
    } catch (error) {
      console.error("Bulk upload failed", {
        message: error.message,
        code: error.code,
        status: error?.response?.status,
        data: error?.response?.data,
        request: error?.request,
      });

      appToast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to upload products"
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadErrors = async () => {
    if (!can("products.import")) {
      appToast.error("Forbidden. You do not have permission to import products");
      return;
    }

    const failedRows = result?.failedRows || [];
    const previewRows = [...invalidPreviewRows, ...warningPreviewRows];

    if (!failedRows.length && !previewRows.length) {
      appToast.warning("No failed or warning rows found");
      return;
    }

    try {
      setDownloading(true);
      const blob = await downloadProductImportErrorReport({
        failedRows,
        rows: previewRows,
      });
      downloadBlob(blob, "product-import-error-report.xlsx");
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to download error report");
    } finally {
      setDownloading(false);
    }
  };

  const handleReset = () => {
    setSelectedFiles([]);
    setResult(null);
    setPreview(null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleInputChange = (e) => {
    handleFiles(e.target.files);
  };

  return (
    <div className="space-y-4">
      <ProductBulkUploadView
        className={className}
        isDragging={isDragging}
        inputRef={inputRef}
        selectedFiles={selectedFiles}
        uploading={uploading}
        result={result}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onInputChange={canImportProducts ? handleInputChange : undefined}
        onUpload={handleUpload}
        onReset={handleReset}
      />

      <div className="rounded-lg border bg-white p-4 shadow-sm dark:bg-slate-800">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
              <FileSpreadsheet className="h-5 w-5 text-blue-600" />
              Product Import Validation
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Download the template, preview rows, fix invalid data, then import valid products.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              disabled={!canImportProducts || downloading}
              className="inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              Template
            </button>

            <button
              type="button"
              onClick={handlePreview}
              disabled={!canImportProducts || !selectedFile || previewing || uploading}
              className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {previewing ? "Checking..." : "Preview & Validate"}
            </button>
          </div>
        </div>
      </div>

      {!canImportProducts && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          You do not have permission to import products.
        </div>
      )}

      {canImportProducts && selectedFiles.length > 0 && (
        <div className="flex flex-col gap-3 rounded-md border bg-white p-4 dark:bg-slate-800 lg:flex-row lg:items-center lg:justify-between">
          <div className="text-sm">
            Selected file:{" "}
            <span className="font-semibold">{selectedFile.name}</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleReset}
              disabled={uploading || previewing}
              className="rounded-md border px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-60"
            >
              Reset
            </button>

            {(result?.failedRows?.length > 0 || invalidPreviewRows.length > 0 || warningPreviewRows.length > 0) && (
              <button
                type="button"
                onClick={handleDownloadErrors}
                disabled={downloading}
                className="rounded-md border border-red-200 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-60"
              >
                Download Error Excel
              </button>
            )}

            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading || previewing || !canImportValidRows}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {uploading ? "Importing..." : "Import Valid Rows"}
            </button>
          </div>
        </div>
      )}

      {preview && (
        <div className="space-y-4 rounded-md border bg-white p-4 text-sm dark:bg-slate-900">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="rounded-md border bg-slate-50 p-3">
              <p className="text-xs text-slate-500">Total Rows</p>
              <p className="text-xl font-bold">{preview.totalRows}</p>
            </div>
            <div className="rounded-md border border-green-100 bg-green-50 p-3">
              <p className="text-xs text-green-700">Valid Rows</p>
              <p className="text-xl font-bold text-green-700">{preview.validRows}</p>
            </div>
            <div className="rounded-md border border-red-100 bg-red-50 p-3">
              <p className="text-xs text-red-700">Invalid Rows</p>
              <p className="text-xl font-bold text-red-700">{preview.invalidRows}</p>
            </div>
            <div className="rounded-md border border-amber-100 bg-amber-50 p-3">
              <p className="text-xs text-amber-700">Warning Rows</p>
              <p className="text-xl font-bold text-amber-700">{preview.warningRows}</p>
            </div>
          </div>

          <div className="max-h-96 overflow-auto rounded-md border">
            <table className="min-w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2">SKU</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Price</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Message</th>
                </tr>
              </thead>
              <tbody>
                {(preview.rows || []).slice(0, 100).map((row) => (
                  <tr key={row.row} className="border-t">
                    <td className="px-3 py-2">{row.row}</td>
                    <td className="px-3 py-2">{row.productName || "-"}</td>
                    <td className="px-3 py-2">{row.sku || "-"}</td>
                    <td className="px-3 py-2">{row.category || "-"}</td>
                    <td className="px-3 py-2">{row.price ?? "-"}</td>
                    <td className="px-3 py-2">
                      {row.valid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-1 text-xs font-semibold text-green-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Valid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">
                          <XCircle className="h-3 w-3" />
                          Invalid
                        </span>
                      )}
                    </td>
                    <td className="max-w-sm px-3 py-2">
                      {row.errors?.length > 0 && (
                        <p className="text-red-600">{row.errors.join("; ")}</p>
                      )}
                      {row.warnings?.length > 0 && (
                        <p className="mt-1 flex gap-1 text-amber-600">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                          <span>{row.warnings.join("; ")}</span>
                        </p>
                      )}
                      {!row.errors?.length && !row.warnings?.length && "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {(preview.rows || []).length > 100 && (
            <p className="text-xs text-slate-500">Showing first 100 rows only. Full validation is still applied during import.</p>
          )}
        </div>
      )}

      {result && (
        <div className="rounded-md border bg-slate-50 p-4 text-sm dark:bg-slate-900">
          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">Imported</p>
              <p className="text-xl font-bold text-green-700">{result.imported}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Failed</p>
              <p className="text-xl font-bold text-red-700">{result.failed}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Rows</p>
              <p className="text-xl font-bold">{result.totalRows ?? result.imported + result.failed}</p>
            </div>
          </div>

          {result.failedRows?.length > 0 && (
            <div className="mt-3">
              <p className="mb-2 font-semibold text-red-600">Failed rows:</p>
              <ul className="list-disc space-y-1 pl-5">
                {result.failedRows.map((item, index) => (
                  <li key={index}>
                    Row {item.row}: {item.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ProductBulkUpload;
