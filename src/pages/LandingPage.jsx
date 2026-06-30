import React from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Database,
  FileText,
  Layers3,
  LockKeyhole,
  PackageCheck,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Truck,
  Users,
  Warehouse,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import zensoftLogo from '@/assets/image.png';

export default function LandingPage() {
  const modules = [
    "Inventory",
    "Sales",
    "Purchases",
    "Stock",
    "Warehouses",
    "Suppliers",
    "Customers",
    "Reports",
  ];

  const features = [
    {
      icon: Boxes,
      title: "Inventory Control",
      text: "Manage products, categories, sub-categories, brands, units, warranties, barcodes, and stock movement from one organized system.",
    },
    {
      icon: ShoppingCart,
      title: "Sales & POS",
      text: "Run fast POS operations, create invoices, track sales returns, and keep daily transactions clean and searchable.",
    },
    {
      icon: Warehouse,
      title: "Warehouse Management",
      text: "Control stores, warehouses, stock transfers, stock adjustments, and product availability across multiple locations.",
    },
    {
      icon: Truck,
      title: "Purchase Operations",
      text: "Handle purchases, purchase returns, purchase orders, supplier data, and inventory receiving workflows.",
    },
    {
      icon: Users,
      title: "People Management",
      text: "Manage customers, suppliers, billers, employees, users, and role based access from one secure dashboard.",
    },
    {
      icon: BarChart3,
      title: "Business Reports",
      text: "Track sales, purchases, inventory, invoices, suppliers, customers, stock valuation, expenses, income, and performance reports.",
    },
  ];

  const stats = [
    {
      label: "Monthly Sales",
      value: "$522,430",
      note: "Revenue tracking",
      className: "bg-blue-600",
    },
    {
      label: "Stock Value",
      value: "$113,170",
      note: "Live inventory",
      className: "bg-emerald-600",
    },
    {
      label: "Pending Orders",
      value: "48",
      note: "Need attention",
      className: "bg-orange-500",
    },
  ];

  const productRows = [
    ["Laptop Pro", "Electronics", "120", "Active"],
    ["Office Chair", "Furniture", "76", "Active"],
    ["Smart Watch", "Gadget", "80", "Active"],
    ["Printer X200", "Office", "42", "Active"],
  ];

  const workflowItems = [
    {
      icon: PackageCheck,
      title: "Add Products",
      text: "Create product records with category, brand, unit, warranty, and stock details.",
    },
    {
      icon: ReceiptText,
      title: "Process Sales",
      text: "Generate POS orders, invoices, and transaction history with faster checkout flow.",
    },
    {
      icon: ClipboardList,
      title: "Monitor Reports",
      text: "Review sales, purchases, inventory, supplier, customer, and product reports.",
    },
  ];

  const featureAccents = [
    "from-blue-500 to-cyan-500",
    "from-emerald-500 to-teal-500",
    "from-violet-500 to-blue-500",
    "from-orange-500 to-amber-500",
    "from-pink-500 to-rose-500",
    "from-slate-700 to-blue-700",
  ];

  return (
    <div className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,#eef6ff_0%,#f7faff_38%,#ffffff_100%)] text-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/90 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 md:px-6">
          <div className="flex items-center gap-3">
            <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xl shadow-blue-100 ring-1 ring-slate-100">
              <img src={zensoftLogo} alt="Zensoft Logo" className="h-full w-full object-contain rounded-2xl" />
              <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-orange-500 shadow-sm" />
            </div>

            <div>
              <h1 className="text-lg font-black leading-none tracking-tight">
                Zensoft POS
              </h1>
              <p className="mt-1 text-xs font-medium text-slate-500">
                Enterprise business management system
              </p>
            </div>
          </div>

          <nav className="hidden items-center rounded-full border border-slate-200 bg-slate-50/80 p-1 text-sm font-semibold text-slate-600 lg:flex">
            <a href="#features" className="rounded-full px-4 py-2 transition hover:bg-white hover:text-blue-600 hover:shadow-sm">
              Features
            </a>
            <a href="#modules" className="rounded-full px-4 py-2 transition hover:bg-white hover:text-blue-600 hover:shadow-sm">
              Modules
            </a>
            <a href="#workflow" className="rounded-full px-4 py-2 transition hover:bg-white hover:text-blue-600 hover:shadow-sm">
              Workflow
            </a>
            <a href="#security" className="rounded-full px-4 py-2 transition hover:bg-white hover:text-blue-600 hover:shadow-sm">
              Security
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link to="/login">
              <Button
                variant="outline"
                className="hidden rounded-xl border-slate-300 bg-white px-5 font-semibold text-slate-700 shadow-sm hover:bg-slate-50 md:inline-flex"
              >
                Login
              </Button>
            </Link>

            <Link to="/login">
              <Button className="rounded-xl bg-blue-600 px-5 font-semibold text-white shadow-lg shadow-blue-200 transition hover:-translate-y-0.5 hover:bg-blue-700">
                Access System
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.045)_1px,transparent_1px)] bg-[size:72px_72px] opacity-50" />
        <div className="absolute -right-32 top-0 h-96 w-96 rounded-full bg-blue-300/60 blur-3xl" />
        <div className="absolute -left-32 top-56 h-96 w-96 rounded-full bg-orange-200/80 blur-3xl" />
        <div className="absolute left-1/2 top-10 h-72 w-72 -translate-x-1/2 rounded-full bg-cyan-200/70 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 py-16 md:px-6 md:py-24 lg:grid-cols-[1fr_0.95fr]">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/90 px-4 py-2 text-sm font-bold text-blue-700 shadow-sm shadow-blue-50 backdrop-blur">
              <Sparkles className="h-4 w-4 text-orange-500" />
              Built for retail, wholesale, warehouse, and service businesses
            </div>

            <h2 className="max-w-3xl text-4xl font-black tracking-tight text-slate-950 md:text-6xl md:leading-[1.05]">
              Manage your complete business operation from one secure POS platform
            </h2>

            <p className="mt-6 max-w-2xl text-base leading-8 text-slate-600 md:text-lg">
              Zensoft POS helps businesses manage sales, purchases, inventory,
              stores, warehouses, suppliers, customers, finance, HRM, user access,
              and reports through a clean enterprise-ready dashboard.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/login">
                <Button className="h-12 rounded-xl bg-orange-500 px-7 text-base font-bold text-white shadow-lg shadow-orange-200 transition hover:-translate-y-0.5 hover:bg-orange-600">
                  Login to Continue
                  <ChevronRight className="ml-1 h-5 w-5" />
                </Button>
              </Link>

              <a href="#features">
                <Button
                  variant="outline"
                  className="h-12 rounded-xl border-slate-300 bg-white px-7 text-base font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-50"
                >
                  Explore Features
                </Button>
              </a>
            </div>

            <div className="mt-8 grid max-w-xl gap-3 text-sm font-medium text-slate-600 sm:grid-cols-3">
              <div className="flex items-center gap-2 rounded-full bg-white/80 px-3 py-2 shadow-sm ring-1 ring-slate-100">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Secure login
              </div>
              <div className="flex items-center gap-2 rounded-full bg-white/80 px-3 py-2 shadow-sm ring-1 ring-slate-100">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Role based access
              </div>
              <div className="flex items-center gap-2 rounded-full bg-white/80 px-3 py-2 shadow-sm ring-1 ring-slate-100">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Live business data
              </div>
            </div>
          </div>

          {/* Dashboard Preview */}
          <div className="relative">
            <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-blue-200 via-white to-orange-100 blur-2xl" />
            <div className="absolute -right-4 -top-5 hidden rounded-2xl border border-white/80 bg-white/85 px-4 py-3 text-sm font-bold text-slate-700 shadow-xl shadow-blue-100 backdrop-blur md:block">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Protected & scalable
              </div>
            </div>

            <div className="relative rounded-[2rem] border border-slate-200 bg-white/90 p-4 shadow-2xl shadow-slate-200 backdrop-blur-xl">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-red-400" />
                  <span className="h-3 w-3 rounded-full bg-yellow-400" />
                  <span className="h-3 w-3 rounded-full bg-green-400" />
                </div>

                <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">
                  <LockKeyhole className="h-3.5 w-3.5" />
                  Protected Dashboard
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                {stats.map((item) => (
                  <div
                    key={item.label}
                    className={`${item.className} relative overflow-hidden rounded-2xl p-5 text-white shadow-sm`}
                  >
                    <div className="absolute -right-7 -top-7 h-20 w-20 rounded-full bg-white/15" />
                    <p className="relative text-xs font-semibold uppercase tracking-wide opacity-80">
                      {item.label}
                    </p>
                    <h3 className="relative mt-2 text-2xl font-black">{item.value}</h3>
                    <p className="relative mt-2 text-xs font-medium opacity-80">
                      {item.note}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
                <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                  <p className="text-sm font-bold text-slate-800">
                    Business Modules
                  </p>

                  <div className="mt-4 space-y-2">
                    {modules.slice(0, 6).map((item) => (
                      <div
                        key={item}
                        className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-600 shadow-sm ring-1 ring-slate-100"
                      >
                        <span>{item}</span>
                        <span className="h-2 w-2 rounded-full bg-blue-500 shadow-sm shadow-blue-300" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                  <div className="grid grid-cols-4 bg-slate-100 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <span>Product</span>
                    <span>Category</span>
                    <span>Stock</span>
                    <span>Status</span>
                  </div>

                  {productRows.map((row) => (
                    <div
                      key={row[0]}
                      className="grid grid-cols-4 border-t border-slate-100 px-4 py-3 text-sm transition hover:bg-blue-50/50"
                    >
                      <span className="font-semibold text-slate-800">
                        {row[0]}
                      </span>
                      <span className="text-slate-500">{row[1]}</span>
                      <span className="font-semibold text-slate-700">
                        {row[2]}
                      </span>
                      <span>
                        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                          {row[3]}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 to-cyan-50 p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-100">
                    <Database className="h-5 w-5" />
                  </div>

                  <div>
                    <p className="font-bold text-slate-900">
                      Backend Connected System
                    </p>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      Live API, protected routes, JWT authentication, and
                      database-ready modules for business operations.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Module Strip */}
      <section id="modules" className="border-y border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto max-w-7xl px-5 py-8 md:px-6">
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8">
            {modules.map((item) => (
              <div
                key={item}
                className="group rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4 text-center text-sm font-bold text-slate-700 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:bg-white hover:text-blue-700 hover:shadow-lg hover:shadow-blue-100"
              >
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-5 py-20 md:px-6">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <div className="mb-4 inline-flex rounded-full bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 shadow-sm ring-1 ring-blue-100">
            Complete POS feature suite
          </div>

          <h3 className="text-3xl font-black tracking-tight md:text-5xl">
            Built for real business operations
          </h3>

          <p className="mt-4 text-base leading-7 text-slate-600">
            Designed for businesses that need a clean, scalable, and secure
            system to manage day-to-day operations without scattered tools.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((item, index) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-100"
              >
                <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${featureAccents[index]}`} />
                <div className={`mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${featureAccents[index]} text-white shadow-lg shadow-slate-100 transition group-hover:scale-105`}>
                  <Icon size={25} />
                </div>

                <h4 className="text-xl font-black">{item.title}</h4>
                <p className="mt-3 text-sm leading-7 text-slate-600">
                  {item.text}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Workflow */}
      <section id="workflow" className="relative overflow-hidden bg-slate-950 py-20 text-white">
        <div className="absolute -left-32 top-0 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:80px_80px] opacity-30" />

        <div className="relative mx-auto max-w-7xl px-5 md:px-6">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div>
              <div className="mb-4 inline-flex rounded-full bg-white/10 px-4 py-2 text-sm font-bold text-blue-200 ring-1 ring-white/10">
                Simple operational workflow
              </div>

              <h3 className="text-3xl font-black tracking-tight md:text-5xl">
                From product entry to final business report
              </h3>

              <p className="mt-5 text-base leading-8 text-slate-300">
                Your team can create products, manage stock, complete sales,
                handle purchase records, and monitor reports from a secure
                dashboard environment.
              </p>

              <Link to="/login">
                <Button className="mt-8 h-12 rounded-xl bg-orange-500 px-7 text-base font-bold text-white shadow-lg shadow-orange-950/20 transition hover:-translate-y-0.5 hover:bg-orange-600">
                  Login to Access
                  <ChevronRight className="ml-1 h-5 w-5" />
                </Button>
              </Link>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {workflowItems.map((item, index) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.title}
                    className="rounded-3xl border border-white/10 bg-white/[0.07] p-6 shadow-2xl shadow-black/10 backdrop-blur transition duration-300 hover:-translate-y-1 hover:bg-white/[0.1]"
                  >
                    <div className="mb-5 flex items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-lg shadow-blue-950/20">
                        <Icon className="h-6 w-6" />
                      </div>

                      <span className="text-3xl font-black text-white/10">
                        0{index + 1}
                      </span>
                    </div>

                    <h4 className="text-lg font-black">{item.title}</h4>
                    <p className="mt-3 text-sm leading-7 text-slate-300">
                      {item.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="mx-auto max-w-7xl px-5 py-20 md:px-6">
        <div className="rounded-[2rem] border border-slate-200 bg-white/95 p-8 shadow-xl shadow-slate-100 md:p-12">
          <div className="grid gap-10 lg:grid-cols-[1fr_0.9fr] lg:items-center">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700 ring-1 ring-emerald-100">
                <ShieldCheck className="h-4 w-4" />
                Security first access control
              </div>

              <h3 className="text-3xl font-black tracking-tight md:text-5xl">
                Dashboard pages stay locked until successful login
              </h3>

              <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600">
                The landing page is public, but the dashboard, inventory,
                people, finance, HRM, reports, sales, purchase, and stock
                modules should remain protected behind authenticated access.
              </p>
            </div>

            <div className="rounded-3xl bg-slate-950 p-6 text-white shadow-2xl shadow-slate-200">
              <div className="flex items-center gap-3 border-b border-white/10 pb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 shadow-lg shadow-blue-950/20">
                  <LockKeyhole className="h-6 w-6" />
                </div>

                <div>
                  <p className="text-lg font-black">Protected System</p>
                  <p className="text-sm text-slate-400">JWT based route guard</p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {[
                  "Public landing page only",
                  "Login required for dashboard access",
                  "Invalid token redirects to login",
                  "API requests include secure bearer token",
                ].map((item) => (
                  <div key={item} className="flex items-center gap-3 rounded-2xl bg-white/[0.04] px-3 py-2">
                    <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    <span className="text-sm font-medium text-slate-200">
                      {item}
                    </span>
                  </div>
                ))}
              </div>

              <Link to="/login">
                <Button className="mt-7 h-12 w-full rounded-xl bg-orange-500 text-base font-bold text-white shadow-lg shadow-orange-950/20 hover:bg-orange-600">
                  Login Now
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-5 pb-20 md:px-6">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-blue-700 via-blue-600 to-slate-950 p-8 text-white shadow-2xl shadow-blue-200 md:p-12">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-orange-300/20 blur-2xl" />
          <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.16)_0%,transparent_34%)]" />

          <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-bold text-blue-50 ring-1 ring-white/10">
                <Zap className="h-4 w-4 text-orange-300" />
                Enterprise-ready POS platform
              </div>

              <h3 className="max-w-3xl text-3xl font-black tracking-tight md:text-5xl">
                Ready to manage your business smarter?
              </h3>

              <p className="mt-4 max-w-2xl text-base leading-8 text-blue-100">
                Login to access your secure business dashboard and manage your
                POS system with organized modules, clean data, and protected
                operations.
              </p>
            </div>

            <Link to="/login">
              <Button className="h-12 rounded-xl bg-orange-500 px-8 text-base font-bold text-white shadow-xl shadow-orange-950/20 transition hover:-translate-y-0.5 hover:bg-orange-600">
                Login to System
                <ChevronRight className="ml-1 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-7">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 text-sm text-slate-500 md:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-50 ring-1 ring-slate-100">
              <img src={zensoftLogo} alt="Zensoft Logo" className="h-full w-full object-contain rounded-2xl" />
            </div>

            <p>
              2014-2025 ©{" "}
              <span className="font-bold text-slate-800">Zensoft POS</span>. All
              rights reserved.
            </p>
          </div>

          <p>
            Designed & Developed By{" "}
            <span className="font-bold text-blue-600">Zensoft</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
