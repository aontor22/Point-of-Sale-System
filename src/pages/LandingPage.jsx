import React from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  Boxes,
  Building2,
  ShieldCheck,
  ShoppingCart,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { isAuthenticated } from "@/services/authService";

export default function LandingPage() {
  const loggedIn = isAuthenticated();

  return (
    <div className="min-h-screen bg-[#f8fbff] text-slate-900">
      <header className="sticky top-0 z-40 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white shadow">
              ZL
            </div>

            <div>
              <h1 className="text-lg font-bold leading-none">Zensoft POS</h1>
              <p className="text-xs text-slate-500">
                Smart business management system
              </p>
            </div>
          </div>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="hover:text-blue-600">
              Features
            </a>
            <a href="#modules" className="hover:text-blue-600">
              Modules
            </a>
            <a href="#security" className="hover:text-blue-600">
              Security
            </a>
          </nav>

          <Link to={loggedIn ? "/dashboard/admin" : "/login"}>
            <Button className="bg-blue-600 text-white hover:bg-blue-700">
              {loggedIn ? "Go to Dashboard" : "Login"}
            </Button>
          </Link>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute right-0 top-0 h-72 w-72 rounded-full bg-blue-200 blur-3xl" />
        <div className="absolute left-0 top-40 h-72 w-72 rounded-full bg-orange-100 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-2">
          <div>
            <div className="mb-5 inline-flex rounded-full border bg-white px-4 py-2 text-sm font-medium text-blue-700 shadow-sm">
              Inventory • Sales • Purchase • Accounts • Reports
            </div>

            <h2 className="max-w-2xl text-4xl font-bold tracking-tight text-slate-950 md:text-6xl">
              Manage your complete POS business from one clean dashboard
            </h2>

            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
              Zensoft POS helps businesses manage products, stores, warehouses,
              suppliers, customers, purchases, sales, expenses, income, and
              reports with secure role based access.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link to={loggedIn ? "/dashboard/admin" : "/login"}>
                <Button className="h-12 rounded-xl bg-orange-500 px-7 text-white hover:bg-orange-600">
                  {loggedIn ? "Open Dashboard" : "Start Now"}
                </Button>
              </Link>

              <a href="#features">
                <Button
                  variant="outline"
                  className="h-12 rounded-xl border-slate-300 px-7"
                >
                  Explore Features
                </Button>
              </a>
            </div>
          </div>

          <div className="rounded-3xl border bg-white p-4 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-4">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-red-400" />
                <span className="h-3 w-3 rounded-full bg-yellow-400" />
                <span className="h-3 w-3 rounded-full bg-green-400" />
              </div>
              <div className="h-8 w-40 rounded-lg bg-slate-100" />
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl bg-blue-600 p-5 text-white">
                <p className="text-sm opacity-80">Total Sales</p>
                <h3 className="mt-2 text-3xl font-bold">$522,430</h3>
                <p className="mt-2 text-sm opacity-80">This Month</p>
              </div>

              <div className="rounded-2xl bg-green-600 p-5 text-white">
                <p className="text-sm opacity-80">Stock Value</p>
                <h3 className="mt-2 text-3xl font-bold">$113,170</h3>
                <p className="mt-2 text-sm opacity-80">Active Items</p>
              </div>

              <div className="rounded-2xl bg-orange-500 p-5 text-white">
                <p className="text-sm opacity-80">Pending</p>
                <h3 className="mt-2 text-3xl font-bold">48</h3>
                <p className="mt-2 text-sm opacity-80">Transactions</p>
              </div>
            </div>

            <div className="mt-5 overflow-hidden rounded-2xl border">
              <div className="grid grid-cols-4 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-600">
                <span>Product</span>
                <span>Category</span>
                <span>Stock</span>
                <span>Status</span>
              </div>

              {[
                ["Laptop Pro", "Electronics", "120", "Active"],
                ["Office Chair", "Furniture", "76", "Active"],
                ["Smart Watch", "Gadget", "80", "Active"],
              ].map((row) => (
                <div
                  key={row[0]}
                  className="grid grid-cols-4 border-t px-4 py-3 text-sm"
                >
                  <span>{row[0]}</span>
                  <span className="text-slate-500">{row[1]}</span>
                  <span>{row[2]}</span>
                  <span>
                    <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                      {row[3]}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-6 py-16">
        <div className="mb-10 max-w-2xl">
          <h3 className="text-3xl font-bold">
            Built for real business operations
          </h3>
          <p className="mt-3 text-slate-600">
            A clean POS platform inspired by your current admin interface.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Boxes,
              title: "Inventory Control",
              text: "Manage products, categories, brands, units, stock, barcode, and low stock alerts.",
            },
            {
              icon: ShoppingCart,
              title: "Sales & POS",
              text: "Handle invoices, quotations, sales returns, and POS transactions from one place.",
            },
            {
              icon: Building2,
              title: "Stores & Warehouses",
              text: "Control multiple stores and warehouses with clean stock movement tracking.",
            },
            {
              icon: Users,
              title: "People Management",
              text: "Manage customers, suppliers, billers, employees, and system users.",
            },
            {
              icon: BarChart3,
              title: "Reports",
              text: "Track sales, purchases, inventory, income, expense, tax, and profit reports.",
            },
            {
              icon: ShieldCheck,
              title: "Secure Access",
              text: "JWT login and protected dashboard routes keep private pages hidden from public users.",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="rounded-3xl border bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                  <Icon size={24} />
                </div>

                <h4 className="text-lg font-semibold">{item.title}</h4>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {item.text}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="security" className="mx-auto max-w-7xl px-6 pb-20">
        <div className="rounded-3xl bg-slate-950 p-10 text-white md:p-14">
          <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <h3 className="text-3xl font-bold">
                Ready to manage your business smarter?
              </h3>
              <p className="mt-3 max-w-2xl text-slate-300">
                Login to access your secure dashboard and continue managing your
                POS system.
              </p>
            </div>

            <Link to={loggedIn ? "/dashboard/admin" : "/login"}>
              <Button className="h-12 rounded-xl bg-orange-500 px-8 text-white hover:bg-orange-600">
                {loggedIn ? "Go to Dashboard" : "Login Now"}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 text-sm text-slate-500">
          <p>2014-2025 © ZensoftPOS. All Right Reserved</p>
          <p>
            Designed & Developed By{" "}
            <span className="font-semibold text-blue-600">Zensoft</span>
          </p>
        </div>
      </footer>
    </div>
  );
}