import React, { useRef, useState } from "react";
import { ProductBulkUploadView } from "@/components/view/BulkView";
import { importProducts } from "@/services/productService";
import { appToast } from "@/components/ui/AppToast";
import { can } from "@/utils/permissions";

export function ProductBulkUpload({ className, onFilesSelected }) {
  const inputRef = useRef(null);
  const canImportProducts = can("products.create");

  const [isDragging, setIsDragging] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);

  const handleFiles = (files) => {
    if (!canImportProducts) {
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

    if (onFilesSelected) {
      onFilesSelected(validFiles);
    }
  };

  const handleUpload = async () => {
    if (!canImportProducts) {
      appToast.error("Forbidden. You do not have permission to import products");
      return;
    }

    if (!selectedFiles.length) {
      appToast.warning("Please select a file first");
      return;
    }

    try {
      setUploading(true);

      const formData = new FormData();
      formData.append("file", selectedFiles[0]);

      const response = await importProducts(formData);
      setResult(response.data);

      appToast.success("Bulk upload processed successfully");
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

  const handleReset = () => {
    setSelectedFiles([]);
    setResult(null);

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

      {!canImportProducts && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          You do not have permission to import products.
        </div>
      )}

      {canImportProducts && selectedFiles.length > 0 && (
        <div className="flex items-center justify-between rounded-md border bg-white p-4 dark:bg-slate-800">
          <div className="text-sm">
            Selected file:{" "}
            <span className="font-semibold">{selectedFiles[0].name}</span>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleReset}
              disabled={uploading}
              className="rounded-md border px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-60"
            >
              Reset
            </button>

            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {uploading ? "Uploading..." : "Upload Products"}
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="rounded-md border bg-slate-50 p-4 text-sm dark:bg-slate-900">
          <p>
            Imported: <strong>{result.imported}</strong>
          </p>
          <p>
            Failed: <strong>{result.failed}</strong>
          </p>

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