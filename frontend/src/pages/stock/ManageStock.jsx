import React, { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import {
  MoreHorizontal,
  Search,
  Loader2,
  Edit,
  Eye,
  Trash2,
} from "lucide-react";

import ProductHeader from "@/components/ui/ProductHeader";
import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ExportsButtons from "@/components/ui/ExportsButtons";
import AddImport from "@/components/ui/AddImport";

import DynamicViewModal from "@/components/common/DynamicViewModal";
import DynamicFormModal from "@/components/common/DynamicFormModal";

import { getManageStockOptions } from "@/services/stockService";
import { hasPermission } from "@/utils/permissions";

import {
  useManageStock,
  MANAGE_STOCK_VIEW_FIELDS,
  MANAGE_STOCK_FORM_FIELDS,
} from "./logic/useManageStock";

export { MANAGE_STOCK_VIEW_FIELDS, MANAGE_STOCK_FORM_FIELDS };

const ProductImage = ({ src, name }) => {
  const [failed, setFailed] = React.useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        className="h-6 w-6 object-contain"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span className="text-xs font-semibold text-slate-600">
      {name?.slice(0, 2)?.toUpperCase() || "PR"}
    </span>
  );
};

export default function ManageStock() {
  const canCreate = hasPermission("products.create");
  const canUpdate = hasPermission("products.update") && hasPermission("stock.manage.update");
  const canDelete = hasPermission("products.delete");
  const [options, setOptions] = useState({
    warehouses: [],
    stores: [],
    categories: [],
  });

  const {
    search,
    setSearch,
    store,
    setStore,
    warehouse,
    setWarehouse,
    loading,
    filtered,

    rowsPerPage,
    setRowsPerPage,
    currentPage,
    totalPages,
    paginatedRows,
    pageItems,
    setPage,

    selectedSkus,
    setSelectedSkus,
    allSelectedOnPage,
    someSelectedOnPage,

    selectedItem,
    setSelectedItem,
    viewOpen,
    setViewOpen,
    editOpen,
    setEditOpen,
    addOpen,
    setAddOpen,

    viewFields,
    formFields,
    handleEditSave,
    handleAddSave,

    handleExportPdf,
    handleExportXls,
    handleRefresh,

    fileInputRef,
    handleImportButtonClick,
    handleFileChange,
    handleDelete,
    deletingId,
  } = useManageStock(options);

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const data = await getManageStockOptions();

        setOptions({
          warehouses: data.warehouses || [],
          stores: data.stores || [],
          categories: data.categories || [],
        });
      } catch (error) {
        console.error("Failed to load manage stock filters", error);
      }
    };

    loadOptions();
  }, []);

  return (
    <div className="space-y-4">
      <ProductsDate />

      <div className="flex">
        <ProductHeader
          title="Manage Stock"
          breadcrumbs={[
            { label: "Dashboard" },
            { label: "Manage Stock", active: true },
          ]}
        />

        <div className="flex gap-2">
          <ExportsButtons
            onExportPdf={handleExportPdf}
            onExportXls={handleExportXls}
            onRefresh={handleRefresh}
          />

          <AddImport
            onAddClick={() => {
              if (!hasPermission("products.create")) return;
              setSelectedItem(null);
              setAddOpen(true);
            }}
            onImportClick={handleImportButtonClick}
          />
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.xls,.xlsx"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-white p-3 dark:bg-slate-800">
        <div className="flex min-w-[260px] flex-1 items-center gap-2">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search product, SKU, brand"
              className="bg-slate-100 pl-8 dark:bg-slate-900"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="ml-auto flex gap-3">
            <Select
              value={warehouse}
              onValueChange={(value) => {
                setWarehouse(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-42.5 dark:bg-slate-900">
                <SelectValue placeholder="Warehouse" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Warehouse</SelectItem>
                {options.warehouses.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={store}
              onValueChange={(value) => {
                setStore(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-42.5 dark:bg-slate-900">
                <SelectValue placeholder="Store" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Store</SelectItem>
                {options.stores.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-200 dark:bg-slate-800">
              <TableHead className="w-10">
                <Checkbox
                  checked={
                    allSelectedOnPage
                      ? true
                      : someSelectedOnPage
                      ? "indeterminate"
                      : false
                  }
                  onCheckedChange={(checked) => {
                    if (checked) {
                      const pageSkus = paginatedRows.map((r) => r.sku);
                      setSelectedSkus((prev) =>
                        Array.from(new Set([...prev, ...pageSkus]))
                      );
                    } else {
                      const pageSet = new Set(paginatedRows.map((r) => r.sku));
                      setSelectedSkus((prev) =>
                        prev.filter((sku) => !pageSet.has(sku))
                      );
                    }
                  }}
                />
              </TableHead>

              <TableHead>Warehouse</TableHead>
              <TableHead>Store</TableHead>
              <TableHead>Product Name</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Person Name</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead className="w-15 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={10} className="h-24 text-center">
                  <div className="inline-flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading products…
                  </div>
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={10}
                  className="h-24 text-center text-muted-foreground"
                >
                  No products found
                </TableCell>
              </TableRow>
            ) : (
              paginatedRows.map((r) => (
                <TableRow key={r.id || r.sku}>
                  <TableCell>
                    <Checkbox
                      checked={selectedSkus.includes(r.sku)}
                      onCheckedChange={(checked) => {
                        setSelectedSkus((prev) => {
                          if (checked) {
                            if (prev.includes(r.sku)) return prev;
                            return [...prev, r.sku];
                          }

                          return prev.filter((sku) => sku !== r.sku);
                        });
                      }}
                    />
                  </TableCell>

                  <TableCell className="font-medium">{r.warehouse}</TableCell>

                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium">{r.store}</span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-7.5 w-7.5 items-center justify-center rounded-sm bg-slate-100">
                        <ProductImage src={r.image} name={r.name} />
                      </div>
                      <span className="text-sm text-slate-800 dark:text-slate-400">
                        {r.name}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell>{r.manufacturedDate}</TableCell>

                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Avatar className="h-7 w-7">
                        <AvatarImage src={r.personImg} alt={r.person} onError={(event) => { event.currentTarget.style.display = "none"; }} />
                        <AvatarFallback>
                          {r.person
                            ? r.person
                                .split(" ")
                                .map((w) => w[0])
                                .join("")
                                .slice(0, 2)
                            : "UN"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col leading-tight">
                        <span className="text-sm">{r.person}</span>
                        {r.personRole ? (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {r.personRole}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </TableCell>

                  <TableCell>{r.qty}</TableCell>

                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>

                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="gap-2"
                          onClick={() => {
                            setSelectedItem(r);
                            setViewOpen(true);
                          }}
                        >
                          <Eye className="h-4 w-4" /> View
                        </DropdownMenuItem>

                        {canUpdate && <DropdownMenuItem
                          className="gap-2"
                          onClick={() => {
                            if (!hasPermission("products.update") || !hasPermission("stock.manage.update")) return;
                            setSelectedItem(r);
                            setEditOpen(true);
                          }}
                        >
                          <Edit className="h-4 w-4" /> Edit
                        </DropdownMenuItem>}

                        {canDelete && <DropdownMenuItem
                          className="gap-2 text-destructive"
                          onClick={() => handleDelete(r.id, r.name)}
                          disabled={deletingId === r.id || deletingId === r.sku}
                        >
                          <Trash2 className="h-4 w-4" />
                          {deletingId === r.id || deletingId === r.sku
                            ? "Deleting..."
                            : "Delete"}
                        </DropdownMenuItem>}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center text-sm text-muted-foreground">
          <span>Row per page:</span>

          <Select
            value={String(rowsPerPage)}
            onValueChange={(value) => {
              setRowsPerPage(Number(value));
              setPage(1);
            }}
          >
            <SelectTrigger className="ml-2 inline-flex h-8 w-[72px]">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="25">25</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={currentPage === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Prev
          </Button>

          {pageItems.map((item, idx) =>
            typeof item === "number" ? (
              <Button
                key={idx}
                className={
                  item === currentPage
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "bg-white text-slate-800 hover:bg-gray-200 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600"
                }
                size="sm"
                onClick={() => setPage(item)}
              >
                {item}
              </Button>
            ) : (
              <Button key={idx} variant="ghost" size="sm" disabled>
                …
              </Button>
            )
          )}

          <Button
            variant="ghost"
            size="sm"
            disabled={currentPage === totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </Button>
        </div>
      </div>

      <DynamicViewModal
        open={viewOpen}
        onOpenChange={setViewOpen}
        title="Manage stock details"
        description="Quick view of the manage stock information."
        data={selectedItem}
        fields={viewFields}
        imageSrc={selectedItem?.image}
        imageAlt={selectedItem?.name}
      />

      <DynamicFormModal
        open={addOpen && canCreate}
        onOpenChange={setAddOpen}
        title="Add manage stock"
        description="Create a new manage stock entry."
        initialData={{}}
        fields={formFields}
        onSubmit={handleAddSave}
      />

      <DynamicFormModal
        open={editOpen && canUpdate}
        onOpenChange={setEditOpen}
        title="Edit manage stock"
        description="Update the manage stock information."
        initialData={selectedItem || {}}
        fields={formFields}
        onSubmit={handleEditSave}
      />

      <Footer />
    </div>
  );
}
