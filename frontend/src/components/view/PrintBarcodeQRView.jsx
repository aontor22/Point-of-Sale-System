import React, { useEffect, useMemo, useState } from "react";
import Barcode from "react-barcode";
import { QRCodeCanvas } from "qrcode.react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  ChevronUpCircle,
  Info,
  Printer,
  QrCode,
  RotateCcw,
  Search,
} from "lucide-react";

import {
  getBarcodeQrOptions,
  getBarcodeQrProducts,
} from "@/services/productService";
import { can } from "@/utils/permissions";
import {
  mergeRuntimeSettings,
  toSettingBoolean,
} from "@/utils/runtimeSettings";

const DEFAULT_BARCODE_SETTINGS = {
  barcodeType: "CODE128",
  barcodePrefix: "SKU",
  showSkuOnBarcode: true,
  qrCodeEnabled: true,
};

function Req({ children }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-medium">
      {children}
      <span className="text-red-500">*</span>
    </span>
  );
}

export default function BarcodeGeneratorCard({
  mode = "barcode",
  onCollapse,
  onGenerateQr,
  onResetBarcode,
  onPrintBarcode,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const [showStoreName, setShowStoreName] = useState(true);
  const [showProductName, setShowProductName] = useState(true);
  const [showPrice, setShowPrice] = useState(true);

  const [warehouseId, setWarehouseId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [paperSize, setPaperSize] = useState("a4");
  const [search, setSearch] = useState("");

  const [options, setOptions] = useState({
    warehouses: [],
    stores: [],
    paperSizes: [],
  });

  const [products, setProducts] = useState([]);
  const [selectedProducts, setSelectedProducts] = useState([]);

  const [optionsLoading, setOptionsLoading] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [barcodeSettings, setBarcodeSettings] = useState(DEFAULT_BARCODE_SETTINGS);

  const isQrMode = mode === "qr";
  const printPermission = isQrMode ? "products.print.qr" : "products.print.barcode";
  const [settingsReady, setSettingsReady] = useState(false);

  useEffect(() => {
    let active = true;
    const loadOptions = async () => {
      if (!can(printPermission)) return;
      try {
        setOptionsLoading(true);
        setSettingsReady(false);
        const data = await getBarcodeQrOptions(mode);
        if (!active || !can(printPermission)) return;
        setOptions({
          warehouses: data?.warehouses || [],
          stores: data?.stores || [],
          paperSizes: data?.paperSizes || [
            { label: "A4", value: "a4" },
            { label: "A5", value: "a5" },
            { label: "Label Sheet", value: "label" },
          ],
        });
        // New backend supplies only the four print settings. Fail closed if unavailable.
        if (!data?.barcodeSettings) return;
        const merged = mergeRuntimeSettings(data.barcodeSettings, DEFAULT_BARCODE_SETTINGS);
        setBarcodeSettings({
          ...merged,
          showSkuOnBarcode: toSettingBoolean(merged.showSkuOnBarcode, true),
          qrCodeEnabled: toSettingBoolean(merged.qrCodeEnabled, true),
        });
        setSettingsReady(true);
      } catch (error) {
        console.error("Failed to fetch barcode QR options", error);
      } finally {
        if (active) setOptionsLoading(false);
      }
    };
    const handleRefresh = event => {
      if (event.detail?.section === "other" && event.detail?.page === "barcode") loadOptions();
    };
    loadOptions();
    window.addEventListener("zensoft:settings-refresh", handleRefresh);
    return () => {
      active = false;
      window.removeEventListener("zensoft:settings-refresh", handleRefresh);
    };
  }, [mode, printPermission]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (!can(printPermission)) return;
      try {
        setProductsLoading(true);

        const data = await getBarcodeQrProducts({
          mode,
          search,
          warehouseId,
          storeId,
          limit: 20,
        });

        if (active && can(printPermission)) setProducts(data?.products || []);
      } catch (error) {
        console.error("Failed to fetch barcode QR products", error);
      } finally {
        if (active) setProductsLoading(false);
      }
    }, 300);

    return () => { active = false; clearTimeout(timer); };
  }, [search, warehouseId, storeId, mode, printPermission]);

  useEffect(() => {
    setGenerated(false);
  }, [
    mode,
    selectedProducts,
    showStoreName,
    showProductName,
    showPrice,
    paperSize,
  ]);

  const toggle = () => {
    setCollapsed((v) => !v);
    onCollapse?.();
  };

  const handleAddProduct = (product) => {
    if (!can(printPermission)) return;
    const exists = selectedProducts.some((item) => item.id === product.id);
    if (exists) return;

    setSelectedProducts((prev) => [...prev, { ...product, printQty: 1 }]);
  };

  const handleRemoveProduct = (productId) => {
    setSelectedProducts((prev) => prev.filter((item) => item.id !== productId));
  };

  const handleQtyChange = (productId, value) => {
    setSelectedProducts((prev) =>
      prev.map((item) =>
        item.id === productId
          ? { ...item, printQty: Math.max(Number(value || 1), 1) }
          : item
      )
    );
  };

  const handleGenerate = () => {
    if (!can(printPermission) || !settingsReady || (isQrMode && !barcodeSettings.qrCodeEnabled) || !selectedProducts.length) return;
    setGenerated(true);
    onGenerateQr?.();
  };

  const handleReset = () => {
    setWarehouseId("");
    setStoreId("");
    setPaperSize("a4");
    setSearch("");
    setProducts([]);
    setSelectedProducts([]);
    setGenerated(false);
    onResetBarcode?.();
  };

  const handlePrint = () => {
    if (!can(printPermission) || !settingsReady || (isQrMode && !barcodeSettings.qrCodeEnabled) || !selectedProducts.length) return;
    if (!generated) {
      setGenerated(true);
      setTimeout(() => {
        if (!can(printPermission)) return;
        onPrintBarcode?.();
        window.print();
      }, 150);
      return;
    }

    onPrintBarcode?.();
    window.print();
  };

  const printableItems = useMemo(() => {
    return selectedProducts.flatMap((product) =>
      Array.from({ length: Number(product.printQty || 1) }, () => product)
    );
  }, [selectedProducts]);

  const getProductScanValue = (product) =>
    String(product.itemCode || product.sku || product.id || "0").trim();

  const hasValidGs1CheckDigit = (value, bodyLength) => {
    if (!new RegExp(`^\\d{${bodyLength + 1}}$`).test(value)) return false;

    const body = value.slice(0, bodyLength);
    const expected = Number(value.at(-1));
    let sum = 0;

    for (let index = body.length - 1, offset = 0; index >= 0; index -= 1, offset += 1) {
      sum += Number(body[index]) * (offset % 2 === 0 ? 3 : 1);
    }

    return (10 - (sum % 10)) % 10 === expected;
  };

  const generateCodeValue = (product) => {
    // Always encode the exact stored product identifier. Generating/padding a new
    // number here makes the scanner read a value that does not exist on the product.
    return getProductScanValue(product);
  };

  const getBarcodeRenderFormat = (product) => {
    const value = generateCodeValue(product);
    const requested = String(barcodeSettings.barcodeType || "CODE128").toUpperCase();

    if (requested === "EAN13" && hasValidGs1CheckDigit(value, 12)) return "EAN13";
    if (requested === "UPC" && hasValidGs1CheckDigit(value, 11)) return "UPC";

    // Product SKUs/item codes are commonly alphanumeric. CODE128 preserves the
    // identifier exactly and therefore remains scan-compatible.
    return "CODE128";
  };

  const generateCodeDisplayValue = (product) => {
    const value = generateCodeValue(product);
    const prefix = String(barcodeSettings.barcodePrefix || "").trim();

    return prefix ? `${prefix}: ${value}` : value;
  };

  const generateQrValue = (product) => getProductScanValue(product);

  return (
    <div className="rounded-md border bg-white shadow-sm dark:bg-slate-800">
      <div className="flex items-center justify-between px-4 py-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-blue-800">
          <Info size={16} />
          {isQrMode ? "QR Code Generator" : "Barcode Generator"}
        </p>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 cursor-pointer"
          onClick={toggle}
        >
          <ChevronUpCircle
            className={`h-4 w-4 transition-transform ${
              collapsed ? "rotate-180" : ""
            }`}
          />
        </Button>
      </div>

      <Separator />

      {!collapsed && (
        <div className="space-y-4 p-4">
          {isQrMode && !barcodeSettings.qrCodeEnabled && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              QR code generation is disabled in Barcode Settings.
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="warehouse">
                <Req>Warehouse</Req>
              </Label>

              <Select
                value={warehouseId}
                onValueChange={setWarehouseId}
                disabled={optionsLoading}
              >
                <SelectTrigger id="warehouse" className="h-10 w-full">
                  <SelectValue
                    placeholder={optionsLoading ? "Loading..." : "Select"}
                  />
                </SelectTrigger>

                <SelectContent>
                  {options.warehouses.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="store">
                <Req>Store</Req>
              </Label>

              <Select
                value={storeId}
                onValueChange={setStoreId}
                disabled={optionsLoading}
              >
                <SelectTrigger id="store" className="h-10 w-full">
                  <SelectValue
                    placeholder={optionsLoading ? "Loading..." : "Select"}
                  />
                </SelectTrigger>

                <SelectContent>
                  {options.stores.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="product">
              <Req>Product</Req>
            </Label>

            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
                <Search size={16} />
              </span>

              <Input
                id="product"
                placeholder="Search Product by Code / SKU / Name"
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="rounded bg-slate-50 p-5 dark:bg-slate-900">
            <div className="overflow-hidden rounded-md border border-slate-200 bg-slate-50 dark:border-slate-800/20 dark:bg-slate-800/20">
              <div className="grid grid-cols-5 border-b border-slate-200 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/20 dark:text-slate-400">
                <div>Product</div>
                <div>SKU</div>
                <div>Code</div>
                <div>Qty</div>
                <div>Action</div>
              </div>

              {productsLoading ? (
                <div className="flex flex-col items-center justify-center bg-white px-4 py-8 text-xs text-slate-400 dark:bg-slate-700/50">
                  Loading products...
                </div>
              ) : products.length > 0 ? (
                <div className="divide-y bg-white dark:bg-slate-700/50">
                  {products.map((product) => {
                    const exists = selectedProducts.some(
                      (item) => item.id === product.id
                    );

                    return (
                      <div
                        key={product.id}
                        className="grid grid-cols-5 items-center px-4 py-2 text-xs"
                      >
                        <div className="font-medium text-slate-700 dark:text-slate-200">
                          {product.name}
                        </div>
                        <div>{product.sku || "-"}</div>
                        <div>{product.itemCode || "-"}</div>
                        <div>{product.quantity || 0}</div>
                        <div>
                          <Button
                            type="button"
                            size="sm"
                            variant={exists ? "secondary" : "outline"}
                            className="h-7 cursor-pointer text-xs"
                            onClick={() => handleAddProduct(product)}
                            disabled={exists}
                          >
                            {exists ? "Added" : "Add"}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center bg-white px-4 py-8 text-xs text-slate-400 dark:bg-slate-700/50">
                  <span className="mb-1 text-lg" role="img" aria-label="no-data">
                    📄
                  </span>
                  <span>No Data Available</span>
                </div>
              )}
            </div>
          </div>

          {selectedProducts.length > 0 && (
            <div className="overflow-hidden rounded-md border">
              <div className="grid grid-cols-5 border-b bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-600">
                <div>Selected Product</div>
                <div>SKU</div>
                <div>Code</div>
                <div>Print Qty</div>
                <div>Action</div>
              </div>

              <div className="divide-y">
                {selectedProducts.map((product) => (
                  <div
                    key={product.id}
                    className="grid grid-cols-5 items-center px-4 py-2 text-xs"
                  >
                    <div>{product.name}</div>
                    <div>{product.sku || "-"}</div>
                    <div>{product.itemCode || "-"}</div>

                    <Input
                      type="number"
                      min="1"
                      className="h-8 w-24"
                      value={product.printQty}
                      onChange={(e) =>
                        handleQtyChange(product.id, e.target.value)
                      }
                    />

                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 w-fit cursor-pointer text-xs text-red-600"
                      onClick={() => handleRemoveProduct(product.id)}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-2">
            <Label htmlFor="paperSize">
              <Req>Paper Size</Req>
            </Label>

            <div className="mt-1 flex flex-wrap items-center justify-around gap-6">
              <div className="w-full max-w-md">
                <Select value={paperSize} onValueChange={setPaperSize}>
                  <SelectTrigger id="paperSize" className="h-10 w-full">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>

                  <SelectContent>
                    {options.paperSizes.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-wrap items-center gap-8">
                <ToggleInline
                  label="Show Store Name"
                  checked={showStoreName}
                  onCheckedChange={setShowStoreName}
                />
                <ToggleInline
                  label="Show Product Name"
                  checked={showProductName}
                  onCheckedChange={setShowProductName}
                />
                <ToggleInline
                  label="Show Price"
                  checked={showPrice}
                  onCheckedChange={setShowPrice}
                />
              </div>
            </div>
          </div>

          {generated && printableItems.length > 0 && (
            <div className="barcode-print-only rounded-md border bg-white p-4">
              <div className="barcode-print-grid">
                {printableItems.map((product, index) => {
                  const codeValue = generateCodeValue(product);

                  return (
                    <div
                      key={`${product.id}-${index}`}
                      className={
                        isQrMode
                          ? "barcode-print-card qr-print-card"
                          : "barcode-print-card barcode-label-card"
                      }
                    >
                      <div className="label-top-text">
                        {showStoreName && (
                          <div className="store-name">
                            {product.store?.name || ""}
                          </div>
                        )}

                        {showProductName && (
                          <div className="product-name">{product.name}</div>
                        )}
                      </div>

                      <div className="code-box">
                        {isQrMode ? (
                          <QRCodeCanvas
                            value={generateQrValue(product)}
                            size={160}
                            level="M"
                            includeMargin
                          />
                        ) : (
                          <Barcode
                            value={codeValue}
                            format={getBarcodeRenderFormat(product)}
                            width={1}
                            height={42}
                            displayValue={false}
                            margin={0}
                          />
                        )}
                      </div>

                      {!isQrMode && barcodeSettings.showSkuOnBarcode && (
                        <div className="code-value">{generateCodeDisplayValue(product)}</div>
                      )}

                      {isQrMode && (
                        <div className="code-value">{generateQrValue(product)}</div>
                      )}

                      {showPrice && (
                        <div className="price-text">Price: {product.price}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleGenerate}
              disabled={
                !can(printPermission) || !settingsReady || selectedProducts.length === 0 ||
                (isQrMode && !barcodeSettings.qrCodeEnabled)
              }
              className="flex cursor-pointer items-center gap-2"
            >
              <QrCode className="h-4 w-4" />
              {isQrMode ? "Generate QR Code" : "Generate Barcode"}
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={handleReset}
              className="flex cursor-pointer items-center gap-2 bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
            >
              <RotateCcw className="h-4 w-4" />
              Reset {isQrMode ? "QR Code" : "Barcode"}
            </Button>

            <Button
              type="button"
              onClick={handlePrint}
              disabled={
                !can(printPermission) || !settingsReady || selectedProducts.length === 0 ||
                (isQrMode && !barcodeSettings.qrCodeEnabled)
              }
              className="flex cursor-pointer items-center gap-2 bg-blue-600 text-white hover:bg-blue-700"
            >
              <Printer className="h-4 w-4" />
              Print {isQrMode ? "QR Code" : "Barcode"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ToggleInline({ label, checked, onCheckedChange }) {
  return (
    <div className="flex items-center gap-2 text-xs md:text-sm">
      <span className="whitespace-nowrap text-slate-700 dark:text-slate-300">
        {label}
      </span>

      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="cursor-pointer data-[state=checked]:bg-green-700"
      />
    </div>
  );
}
