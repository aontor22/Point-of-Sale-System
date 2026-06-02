import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { PiTelegramLogo } from "react-icons/pi";
import { LiaQuoteLeftSolid } from "react-icons/lia";
import { Separator } from "@/components/ui/separator";
import {
  ChevronDown,
  ChevronUpCircle,
  CodeXml,
  Info,
  Link,
  List,
  ListOrdered,
  Paperclip,
  Plus,
  Smile,
  Trash2,
  Wand2,
} from "lucide-react";

function Req({ children }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-medium">
      {children}
      <span className="text-red-500">*</span>
    </span>
  );
}

const makeSlug = (text) =>
  text
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");

const optionName = (item) =>
  item?.name ||
  item?.shortName ||
  item?.title ||
  item?.storeName ||
  item?.warehouseName ||
  "Unnamed";

export default function ProductInformationCard({
  values,
  onChange,
  options = {},
  optionsLoading = false,
  onCollapse,
  onGenerateSku,
  onGenerateItemCode,
  onAddCategory,
}) {
  const [collapsed, setCollapsed] = React.useState(false);

  const set = (key, value) => {
    if (key === "name") {
      onChange({
        ...values,
        name: value,
        slug: makeSlug(value),
      });
      return;
    }

    if (key === "categoryId") {
      onChange({
        ...values,
        categoryId: value,
        subCategoryId: "",
      });
      return;
    }

    onChange({ ...values, [key]: value });
  };

  const toggle = () => {
    setCollapsed((v) => !v);
    onCollapse?.();
  };

  const filteredSubCategories = values.categoryId
    ? options.subCategories?.filter(
        (item) => item.categoryId === values.categoryId
      )
    : options.subCategories || [];

  return (
    <div className="rounded-md border bg-white dark:bg-slate-800">
      <div className="flex items-center justify-between px-4 py-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-blue-800">
          <Info size={16} /> Product Information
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5 w-full">
              <Label htmlFor="store">
                <Req>Store</Req>
              </Label>

              <Select
                value={values.storeId}
                onValueChange={(v) => set("storeId", v)}
                disabled={optionsLoading}
              >
                <SelectTrigger id="store" className="h-10 w-full">
                  <SelectValue
                    placeholder={optionsLoading ? "Loading..." : "Select"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {options.stores?.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {optionName(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="warehouse">
                <Req>Warehouse</Req>
              </Label>

              <Select
                value={values.warehouseId}
                onValueChange={(v) => set("warehouseId", v)}
                disabled={optionsLoading}
              >
                <SelectTrigger id="warehouse" className="h-10 w-full">
                  <SelectValue
                    placeholder={optionsLoading ? "Loading..." : "Select"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {options.warehouses?.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {optionName(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">
                <Req>Product Name</Req>
              </Label>
              <Input
                id="name"
                value={values.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="slug">
                <Req>Slug</Req>
              </Label>
              <Input
                id="slug"
                value={values.slug}
                onChange={(e) => set("slug", e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sku">
                <Req>SKU</Req>
              </Label>
              <div className="flex gap-2">
                <Input
                  id="sku"
                  value={values.sku}
                  onChange={(e) => set("sku", e.target.value)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onGenerateSku}
                  className="shrink-0 cursor-pointer"
                >
                  <Wand2 className="mr-2 h-4 w-4" />
                  Generate
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sellingType">
                <Req>Selling Type</Req>
              </Label>
              <Select
                value={values.sellingType}
                onValueChange={(v) => set("sellingType", v)}
              >
                <SelectTrigger id="sellingType" className="h-10 w-full">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="single">Single</SelectItem>
                  <SelectItem value="bundle">Bundle</SelectItem>
                  <SelectItem value="variant">Variant</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="category">
                  <Req>Category</Req>
                </Label>
                <Button
                  type="button"
                  variant="link"
                  className="h-auto p-0 text-sm cursor-pointer"
                  onClick={onAddCategory}
                >
                  <Plus className="mr-1 h-4 w-4" />
                  Add New
                </Button>
              </div>

              <Select
                value={values.categoryId}
                onValueChange={(v) => set("categoryId", v)}
                disabled={optionsLoading}
              >
                <SelectTrigger id="category" className="h-10 w-full">
                  <SelectValue
                    placeholder={optionsLoading ? "Loading..." : "Select"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {options.categories?.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {optionName(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="subCategory">Sub Category</Label>
              <Select
                value={values.subCategoryId}
                onValueChange={(v) => set("subCategoryId", v)}
                disabled={optionsLoading}
              >
                <SelectTrigger id="subCategory" className="h-10 w-full">
                  <SelectValue
                    placeholder={optionsLoading ? "Loading..." : "Select"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {filteredSubCategories?.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {optionName(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="brand">
                <Req>Brand</Req>
              </Label>
              <Select
                value={values.brandId}
                onValueChange={(v) => set("brandId", v)}
                disabled={optionsLoading}
              >
                <SelectTrigger id="brand" className="h-10 w-full">
                  <SelectValue
                    placeholder={optionsLoading ? "Loading..." : "Select"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {options.brands?.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {optionName(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="unit">
                <Req>Unit</Req>
              </Label>

              <Select
                value={values.unitId}
                onValueChange={(v) => set("unitId", v)}
                disabled={optionsLoading}
              >
                <SelectTrigger id="unit" className="h-10 w-full">
                  <SelectValue
                    placeholder={optionsLoading ? "Loading..." : "Select"}
                  />
                </SelectTrigger>

                <SelectContent>
                  {options.units?.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                      {item.shortName ? ` (${item.shortName})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="itemCode">
                <Req>Item Code</Req>
              </Label>
              <div className="flex gap-2">
                <Input
                  id="itemCode"
                  value={values.itemCode}
                  onChange={(e) => set("itemCode", e.target.value)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onGenerateItemCode}
                  className="shrink-0 cursor-pointer"
                >
                  <Wand2 className="mr-2 h-4 w-4" />
                  Generate
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="barcode">
                <Req>Barcode Symbology</Req>
              </Label>
              <Select
                value={values.barcodeSymbology}
                onValueChange={(v) => set("barcodeSymbology", v)}
              >
                <SelectTrigger id="barcode" className="h-10 w-full">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ean13">EAN-13</SelectItem>
                  <SelectItem value="code128">Code 128</SelectItem>
                  <SelectItem value="upca">UPC-A</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="desc">Description</Label>

            <div className="flex-1 items-center rounded-md border bg-white dark:bg-slate-900 text-sm text-slate-600">
              <div className="border-b flex p-4 gap-2">
                <span className="text-lg px-1.5 py-0.5">B</span>
                <span className="text-lg px-1.5 py-0.5 italic">I</span>
                <span className="text-lg px-1.5 py-0.5 underline">U</span>
                <span className="text-lg px-1.5 py-0.5">S</span>
                <span className="text-lg px-1.5 py-0.5">
                  <Link />
                </span>
                <span className="text-lg px-1.5 py-0.5">
                  <ListOrdered />
                </span>
                <span className="text-lg px-1.5 py-0.5">
                  <List />
                </span>
                <span className="text-lg px-1.5 py-0.5">
                  <LiaQuoteLeftSolid size={22} />
                </span>
                <span className="text-lg px-1.5 py-0.5">
                  <CodeXml />
                </span>
              </div>

              <Textarea
                id="desc"
                placeholder="Type your message"
                value={values.description}
                onChange={(e) => set("description", e.target.value)}
                className="mt-4 border-none shadow-none min-h-[110px]"
              />

              <div className="flex p-4 gap-2">
                <div className="flex gap-2 items-center">
                  <span className="text-lg px-1.5 py-0.5">
                    <Paperclip />
                  </span>
                  <span className="text-lg px-1.5 py-0.5">
                    <Smile />
                  </span>
                  <span className="text-lg px-1.5 py-0.5">
                    <Trash2 />
                  </span>
                </div>

                <div className="ml-auto flex gap-2 items-center">
                  <span className="text-lg px-1.5 py-0.5">
                    <PiTelegramLogo />
                  </span>
                  <span className="text-lg border-l px-3 py-0.5">
                    <ChevronDown size={18} />
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-500">Maximum 60 Words</p>
          </div>
        </div>
      )}
    </div>
  );
}