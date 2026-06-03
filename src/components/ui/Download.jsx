import React from "react";
import { Button } from "./button";
import { Download } from "lucide-react";

const DownloadFile = ({ onDownload }) => {
  const handleDownload = () => {
    if (onDownload) {
      onDownload();
      return;
    }

    const headers = [
      "Name",
      "SKU",
      "Price",
      "Category",
      "Quantity",
      "Quantity Alert",
      "Cost Price",
      "Store",
      "Warehouse",
      "Brand",
      "Unit",
      "Warranty",
      "Item Code",
      "Manufacturer",
      "Manufactured Date",
      "Expiry Date",
      "Status",
    ];

    const sampleRow = [
      "Test Product 1",
      "TP-001",
      "500",
      "Computers",
      "20",
      "5",
      "350",
      "Main Store",
      "Main Warehouse",
      "Apple",
      "Pc",
      "No Warranty",
      "ITM-001",
      "Zensoft",
      "2025-01-01",
      "2026-01-01",
      "ACTIVE",
    ];

    const csv = `${headers.join(",")}\n${sampleRow.join(",")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "product-upload-sample.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  return (
    <div className="items-center">
      <Button
        size="sm"
        className="h-10 cursor-pointer rounded-md bg-blue-500 px-4 font-semibold text-white hover:bg-blue-800"
        onClick={handleDownload}
      >
        <Download className="mr-2 h-4 w-4" />
        Download Sample File
      </Button>
    </div>
  );
};

export default DownloadFile;