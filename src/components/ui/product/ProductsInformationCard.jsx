import React from "react";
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
  const [editorFocused, setEditorFocused] = React.useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = React.useState(false);
  const editorRef = React.useRef(null);
  const attachmentInputRef = React.useRef(null);

  React.useEffect(() => {
    const editor = editorRef.current;
    const nextValue = values.description || "";

    if (editor && document.activeElement !== editor && editor.innerHTML !== nextValue) {
      editor.innerHTML = nextValue;
    }
  }, [values.description]);

  const syncDescriptionFromEditor = () => {
    const html = editorRef.current?.innerHTML || "";
    set("description", html);
  };

  const runEditorCommand = (command, value = null) => {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    document.execCommand(command, false, value);
    syncDescriptionFromEditor();
  };

  const insertEditorHtml = (html) => {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    document.execCommand("insertHTML", false, html);
    syncDescriptionFromEditor();
  };

  const handleAddLink = () => {
    const url = window.prompt("Enter URL");
    if (!url) return;

    runEditorCommand("createLink", url);
  };

  const handleAttachmentChange = (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    const attachmentText = files
      .map((file) => `<span data-attachment="${file.name}">📎 ${file.name}</span>`)
      .join("&nbsp;");

    insertEditorHtml(`${attachmentText}&nbsp;`);
    event.target.value = "";
  };

  const clearDescription = () => {
    if (editorRef.current) editorRef.current.innerHTML = "";
    set("description", "");
  };

  const editorActions = [
    { label: "Bold", icon: <span className="text-sm font-bold">B</span>, action: () => runEditorCommand("bold") },
    { label: "Italic", icon: <span className="text-sm italic">I</span>, action: () => runEditorCommand("italic") },
    { label: "Underline", icon: <span className="text-sm underline">U</span>, action: () => runEditorCommand("underline") },
    { label: "Strike", icon: <span className="text-sm line-through">S</span>, action: () => runEditorCommand("strikeThrough") },
    { label: "Link", icon: <Link className="h-4 w-4" />, action: handleAddLink },
    { label: "Numbered List", icon: <ListOrdered className="h-4 w-4" />, action: () => runEditorCommand("insertOrderedList") },
    { label: "Bullet List", icon: <List className="h-4 w-4" />, action: () => runEditorCommand("insertUnorderedList") },
    { label: "Quote", icon: <LiaQuoteLeftSolid size={18} />, action: () => runEditorCommand("formatBlock", "blockquote") },
    { label: "Code", icon: <CodeXml className="h-4 w-4" />, action: () => runEditorCommand("formatBlock", "pre") },
  ];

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
              <div className="flex flex-wrap gap-1 border-b p-3">
                {editorActions.map((item) => (
                  <Button
                    key={item.label}
                    type="button"
                    variant="ghost"
                    size="icon"
                    title={item.label}
                    aria-label={item.label}
                    onClick={item.action}
                    className="h-8 w-8 cursor-pointer rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {item.icon}
                  </Button>
                ))}
              </div>

              <div className="relative">
                {!values.description && !editorFocused && (
                  <span className="pointer-events-none absolute left-3 top-3 text-sm text-slate-400">
                    Type your message
                  </span>
                )}

                <div
                  id="desc"
                  ref={editorRef}
                  role="textbox"
                  aria-multiline="true"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={syncDescriptionFromEditor}
                  onFocus={() => setEditorFocused(true)}
                  onBlur={() => setEditorFocused(false)}
                  className="min-h-[110px] w-full p-3 text-sm outline-none [&_a]:text-blue-600 [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-3 [&_ol]:ml-5 [&_ol]:list-decimal [&_pre]:rounded-md [&_pre]:bg-slate-100 [&_pre]:p-2 [&_pre]:text-slate-700 [&_ul]:ml-5 [&_ul]:list-disc dark:[&_pre]:bg-slate-800"
                />
              </div>

              <div className="flex gap-2 border-t p-3">
                <div className="flex items-center gap-1">
                  <input
                    ref={attachmentInputRef}
                    type="file"
                    className="hidden"
                    multiple
                    onChange={handleAttachmentChange}
                  />

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Attach file"
                    aria-label="Attach file"
                    onClick={() => attachmentInputRef.current?.click()}
                    className="h-8 w-8 cursor-pointer rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Paperclip className="h-4 w-4" />
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Insert emoji"
                    aria-label="Insert emoji"
                    onClick={() => insertEditorHtml("😊")}
                    className="h-8 w-8 cursor-pointer rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Smile className="h-4 w-4" />
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Clear description"
                    aria-label="Clear description"
                    onClick={clearDescription}
                    className="h-8 w-8 cursor-pointer rounded-md text-slate-600 hover:bg-red-50 hover:text-red-600 dark:text-slate-300 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                <div className="relative ml-auto flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Save description text"
                    aria-label="Save description text"
                    onClick={syncDescriptionFromEditor}
                    className="h-8 w-8 cursor-pointer rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <PiTelegramLogo className="h-4 w-4" />
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Quick insert"
                    aria-label="Quick insert"
                    onClick={() => setQuickMenuOpen((prev) => !prev)}
                    className="h-8 w-8 cursor-pointer rounded-md border-l text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <ChevronDown size={18} />
                  </Button>

                  {quickMenuOpen && (
                    <div className="absolute bottom-10 right-0 z-10 flex gap-1 rounded-md border bg-white p-2 shadow-lg dark:bg-slate-900">
                      {["😊", "✅", "🔥", "⭐", "📦"].map((emoji) => (
                        <Button
                          key={emoji}
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            insertEditorHtml(emoji);
                            setQuickMenuOpen(false);
                          }}
                          className="h-8 w-8 cursor-pointer"
                        >
                          {emoji}
                        </Button>
                      ))}
                    </div>
                  )}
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
