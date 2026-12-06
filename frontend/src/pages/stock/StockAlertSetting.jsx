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

import {
  MoreHorizontal,
  Search,
  Loader2,
  Edit,
  Eye,
  RefreshCcw,
  BellRing,
} from "lucide-react";

import ProductHeader from "@/components/ui/ProductHeader";
import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";

import DynamicViewModal from "@/components/common/DynamicViewModal";
import DynamicFormModal from "@/components/common/DynamicFormModal";

import { getStockAlertOptions } from "@/services/stockAlertService";
import { can } from "@/utils/permissions";

import {
  useStockAlertSetting,
  STOCK_ALERT_VIEW_FIELDS,
  STOCK_ALERT_FORM_FIELDS,
} from "./logic/useStockAlertSetting";

export { STOCK_ALERT_VIEW_FIELDS, STOCK_ALERT_FORM_FIELDS };

export default function StockAlertSetting() {
  const {
    search,
    setSearch,
    warehouse,
    setWarehouse,
    store,
    setStore,
    alertStatus,
    setAlertStatus,

    loading,
    generatingAlerts,
    filtered,
    summary,

    rowsPerPage,
    setRowsPerPage,
    currentPage,
    totalPages,
    paginatedRows,
    pageItems,
    setPage,

    selectedIds,
    allSelectedOnPage,
    someSelectedOnPage,
    handleToggleAllOnPage,
    handleToggleRow,

    selectedItem,
    setSelectedItem,
    viewOpen,
    setViewOpen,
    editOpen,
    setEditOpen,

    viewFields,
    formFields,
    handleEditSave,
    handleGenerateAlerts,
    handleRefresh,
  } = useStockAlertSetting();

  const canUpdate = can("stock.alerts.update");
  const canGenerate = can("stock.alerts.generate");

  const [options, setOptions] = useState({
    warehouses: [],
    stores: [],
  });

  useEffect(() => {
    const loadOptions = async () => {
      try {
        if (!can("stock.alerts.view")) return;
        const data = await getStockAlertOptions();

        setOptions({
          warehouses: data.warehouses || [],
          stores: data.stores || [],
        });
      } catch (error) {
        console.error("Failed to load stock alert filters", error);
      }
    };

    loadOptions();
  }, []);

  return (
    <div className="space-y-4">
      <ProductsDate />

      <div className="flex">
        <ProductHeader
          title="Stock Alert Settings"
          breadcrumbs={[
            { label: "Dashboard" },
            { label: "Stock Alert Settings", active: true },
          ]}
        />

        <div className="flex gap-2">
          {canGenerate && <Button
            type="button"
            onClick={handleGenerateAlerts}
            disabled={generatingAlerts}
            className="mt-2.5 h-10 cursor-pointer gap-2 bg-blue-600 text-white hover:bg-blue-700"
          >
            {generatingAlerts ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <BellRing className="h-4 w-4" />
            )}
            Generate Alerts
          </Button>}

          <Button
            type="button"
            variant="outline"
            onClick={handleRefresh}
            className="mt-2.5 h-10 cursor-pointer gap-2"
          >
            <RefreshCcw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-md border bg-white p-4 shadow-sm dark:bg-slate-800">
          <p className="text-sm text-muted-foreground">Total Products</p>
          <p className="text-2xl font-bold">{summary.totalProducts}</p>
        </div>

        <div className="rounded-md border bg-white p-4 shadow-sm dark:bg-slate-800">
          <p className="text-sm text-muted-foreground">Low Stock Products</p>
          <p className="text-2xl font-bold text-red-600">
            {summary.lowStockProducts}
          </p>
        </div>

        <div className="rounded-md border bg-white p-4 shadow-sm dark:bg-slate-800">
          <p className="text-sm text-muted-foreground">Normal Products</p>
          <p className="text-2xl font-bold text-green-600">
            {summary.normalProducts}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-white p-3 dark:bg-slate-800">
        <div className="flex w-full flex-1 items-center gap-2">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search product, SKU, item code"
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

            <Select
              value={alertStatus}
              onValueChange={(value) => {
                setAlertStatus(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-42.5 dark:bg-slate-900">
                <SelectValue placeholder="Alert Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="low">Low Stock</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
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
                  onCheckedChange={handleToggleAllOnPage}
                />
              </TableHead>

              <TableHead>Product Name</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Warehouse</TableHead>
              <TableHead>Store</TableHead>
              <TableHead>Current Qty</TableHead>
              <TableHead>Alert Qty</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={10} className="h-24 text-center">
                  <div className="inline-flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading stock alerts…
                  </div>
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={10}
                  className="h-24 text-center text-muted-foreground"
                >
                  No stock alert settings found
                </TableCell>
              </TableRow>
            ) : (
              paginatedRows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.includes(r.id)}
                      onCheckedChange={(checked) =>
                        handleToggleRow(r.id, checked)
                      }
                    />
                  </TableCell>

                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-slate-100">
                        {r.image ? (
                          <img
                            src={r.image}
                            alt={r.name}
                            className="h-7 w-7 object-contain"
                            loading="lazy"
                            onError={(event) => {
                              event.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <span className="text-xs font-semibold">
                            {r.name?.slice(0, 2)?.toUpperCase() || "PR"}
                          </span>
                        )}
                      </div>
                      <span className="text-sm font-medium">{r.name}</span>
                    </div>
                  </TableCell>

                  <TableCell>{r.sku}</TableCell>
                  <TableCell>{r.warehouse}</TableCell>
                  <TableCell>{r.store}</TableCell>
                  <TableCell>{r.qty}</TableCell>
                  <TableCell>{r.quantityAlert}</TableCell>
                  <TableCell>
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${
                        r.alertStatus === "Low Stock"
                          ? "bg-red-100 text-red-700"
                          : "bg-green-100 text-green-700"
                      }`}
                    >
                      {r.alertStatus}
                    </span>
                  </TableCell>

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
                            if (!can("stock.alerts.view") || !can("stock.alerts.update")) return;
                            setSelectedItem(r);
                            setEditOpen(true);
                          }}
                        >
                          <Edit className="h-4 w-4" /> Edit Alert Qty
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
          <span className="p-4">Row per page:</span>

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
        title="Stock alert details"
        description="Quick view of the stock alert setting."
        data={selectedItem}
        fields={viewFields}
        imageSrc={selectedItem?.image}
        imageAlt={selectedItem?.name}
      />

      <DynamicFormModal
        open={editOpen && canUpdate && can("stock.alerts.view")}
        onOpenChange={setEditOpen}
        title="Edit stock alert"
        description="Update product alert quantity."
        initialData={selectedItem || {}}
        fields={formFields}
        onSubmit={handleEditSave}
      />

      <Footer />
    </div>
  );
}
