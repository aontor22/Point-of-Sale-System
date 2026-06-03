import React, { useRef, useState } from "react";
import { Upload, Loader2, FileSpreadsheet } from "lucide-react";
import { importProducts } from "@/services/productService";

export default function ProductBulkUpload() {
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);

  const allowedTypes = [
    "text/csv",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ];

  const handleFile = (selectedFile) => {
    if (!selectedFile) return;

    const ext = selectedFile.name.split(".").pop()?.toLowerCase();

    if (!["csv", "xls", "xlsx"].includes(ext) && !allowedTypes.includes(selectedFile.type)) {
      alert("Only .xls, .xlsx, and .csv files are allowed");
      return;
    }

    setFile(selectedFile);
    setResult(null);
  };

  const handleUpload = async () => {
    if (!file) {
      alert("Please select a file first");
      return;
    }

    try {
      setUploading(true);

      const formData = new FormData();
      formData.append("file", file);

      const response = await importProducts(formData);
      setResult(response.data);

      alert("Bulk upload processed successfully");
    } catch (error) {
      console.error("Bulk upload failed", error);
      alert(error?.response?.data?.message || "Failed to upload products");
    } finally {
      setUploading(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setResult(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="rounded-xl border bg-white p-8 shadow-sm dark:bg-slate-800">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`flex min-h-[260px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${
          dragging
            ? "border-blue-500 bg-blue-50 dark:bg-slate-900"
            : "border-slate-300 bg-white dark:bg-slate-900"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xls,.xlsx,.csv"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-blue-50 text-blue-500">
          <Upload size={40} />
        </div>

        <p className="text-lg font-medium text-slate-900 dark:text-slate-100">
          Drop your file here or click to browse
        </p>

        <p className="mt-2 text-sm text-slate-500">
          Accepted file types: .xls, .xlsx, .csv
        </p>

        {file && (
          <div className="mt-5 flex items-center gap-2 rounded-md border bg-slate-50 px-4 py-2 text-sm dark:bg-slate-800">
            <FileSpreadsheet size={18} />
            <span>{file.name}</span>
          </div>
        )}
      </div>

      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={handleReset}
          disabled={uploading}
          className="rounded-md border px-4 py-2 text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-slate-900"
        >
          Reset
        </button>

        <button
          type="button"
          onClick={handleUpload}
          disabled={!file || uploading}
          className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
          {uploading ? "Uploading..." : "Upload Products"}
        </button>
      </div>

      {result && (
        <div className="mt-6 rounded-md border bg-slate-50 p-4 text-sm dark:bg-slate-900">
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

export { ProductBulkUpload };