require("dotenv/config");

const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");
const { Pool } = require("pg");
const { PrismaPg } = require("@prisma/adapter-pg");
const { ensurePermissionCatalog } = require("../src/modules/role/permission-catalog");

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is missing in .env file");
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const password = await bcrypt.hash("Admin@12345", 10);

  const company = await prisma.company.upsert({
    where: {
      id: "00000000-0000-0000-0000-000000000001",
    },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000001",
      name: "Zensoft Lab",
      email: "admin@zensoftlab.com",
      phone: "+8801000000000",
      domain: "zensoftlab.com",
      address: "Dhaka, Bangladesh",
      status: true,
    },
  });

  const adminRole = await prisma.role.upsert({
    where: {
      companyId_slug: {
        companyId: company.id,
        slug: "admin",
      },
    },
    update: {},
    create: {
      companyId: company.id,
      name: "Admin",
      slug: "admin",
      description: "Full company admin access",
      isSystem: true,
      status: true,
    },
  });

  await ensurePermissionCatalog(prisma);

  // Preserve the original development Admin grants; catalog rows alone are not grants.
  const permissionList = [
    ["dashboard", "view", "dashboard.view"],
    ["users", "view", "users.view"],
    ["users", "create", "users.create"],
    ["users", "update", "users.update"],
    ["users", "delete", "users.delete"],
    ["products", "view", "products.view"],
    ["products", "print.barcode", "products.print.barcode"],
    ["products", "print.qr", "products.print.qr"],
    ["products", "expired.view", "products.expired.view"],
    ["products", "low-stock.view", "products.low-stock.view"],
    ["products", "create", "products.create"],
    ["products", "import", "products.import"],
    ["products", "export", "products.export"],
    ["products", "update", "products.update"],
    ["products", "delete", "products.delete"],
    ["sales", "view", "sales.view"],
    ["sales", "create", "sales.create"],
    ["purchases", "view", "purchases.view"],
    ["purchases", "orders.view", "purchases.orders.view"],
    ["purchases", "returns.view", "purchases.returns.view"],
    ["purchases", "create", "purchases.create"],
    ["purchases", "orders.create", "purchases.orders.create"],
    ["purchases", "returns.create", "purchases.returns.create"],
    ["purchases", "landed-cost.view", "purchases.landed-cost.view"],
    ["purchases", "landed-cost.manage", "purchases.landed-cost.manage"],
    ["purchases", "landed-cost.post", "purchases.landed-cost.post"],
    ["stock", "view", "stock.view"],
    ["stock", "valuation.view", "stock.valuation.view"],
    ["stock", "alerts.view", "stock.alerts.view"],
    ["stock", "alerts.generate", "stock.alerts.generate"],
    ["stock", "transfers.view", "stock.transfers.view"],
    ["stock", "manage.view", "stock.manage.view"],
    ["stock", "manage.update", "stock.manage.update"],
    ["stock", "manage.export", "stock.manage.export"],
    ["stock", "batches.view", "stock.batches.view"],
    ["stock", "adjustments.view", "stock.adjustments.view"],
    ["stock", "adjustments.create", "stock.adjustments.create"],
    ["stock", "adjustments.update", "stock.adjustments.update"],
    ["stock", "adjustments.delete", "stock.adjustments.delete"],
    ["stock", "count.view", "stock.count.view"],
    ["stock", "count.manage", "stock.count.manage"],
    ["stock", "count.approve", "stock.count.approve"],
    ["stock", "count.post", "stock.count.post"],
    ["stock", "count.create", "stock.count.create"],
    ["stock", "count.record", "stock.count.record"],
    ["stock", "count.submit", "stock.count.submit"],
    ["stock", "count.cancel", "stock.count.cancel"],
    ["stock", "count.reopen", "stock.count.reopen"],
    ["stock", "count.export", "stock.count.export"],
    ["manufacturing", "view", "manufacturing.view"],
    ["manufacturing", "bom.manage", "manufacturing.bom.manage"],
    ["manufacturing", "order.manage", "manufacturing.order.manage"],
    ["manufacturing", "complete", "manufacturing.complete"],
    ["manufacturing", "reverse", "manufacturing.reverse"],
    ["manufacturing", "bom.view", "manufacturing.bom.view"],
    ["manufacturing", "bom.create", "manufacturing.bom.create"],
    ["manufacturing", "bom.update", "manufacturing.bom.update"],
    ["manufacturing", "bom.activate", "manufacturing.bom.activate"],
    ["manufacturing", "bom.archive", "manufacturing.bom.archive"],
    ["manufacturing", "bom.delete", "manufacturing.bom.delete"],
    ["manufacturing", "order.view", "manufacturing.order.view"],
    ["manufacturing", "order.create", "manufacturing.order.create"],
    ["manufacturing", "order.release", "manufacturing.order.release"],
    ["manufacturing", "order.replan", "manufacturing.order.replan"],
    ["manufacturing", "order.cancel", "manufacturing.order.cancel"],
    ["manufacturing", "order.delete", "manufacturing.order.delete"],
    ["manufacturing", "order.export", "manufacturing.order.export"],
    ["reports", "view", "reports.view"],
    ["reports", "export", "reports.export"],
    ["reports", "sales.view", "reports.sales.view"],
    ["reports", "sales.export", "reports.sales.export"],
    ["reports", "purchases.view", "reports.purchases.view"],
    ["reports", "purchases.export", "reports.purchases.export"],
    ["reports", "inventory.view", "reports.inventory.view"],
    ["reports", "inventory.export", "reports.inventory.export"],
    ["reports", "invoices.view", "reports.invoices.view"],
    ["reports", "invoices.export", "reports.invoices.export"],
    ["reports", "suppliers.view", "reports.suppliers.view"],
    ["reports", "suppliers.export", "reports.suppliers.export"],
    ["reports", "customers.view", "reports.customers.view"],
    ["reports", "customers.export", "reports.customers.export"],
    ["reports", "products.view", "reports.products.view"],
    ["reports", "products.export", "reports.products.export"],
    ["reports", "expenses.view", "reports.expenses.view"],
    ["reports", "expenses.export", "reports.expenses.export"],
    ["reports", "incomes.view", "reports.incomes.view"],
    ["reports", "incomes.export", "reports.incomes.export"],
    ["reports", "taxes.view", "reports.taxes.view"],
    ["reports", "taxes.export", "reports.taxes.export"],
    ["reports", "profit-loss.view", "reports.profit-loss.view"],
    ["reports", "profit-loss.export", "reports.profit-loss.export"],
    ["reports", "annual.view", "reports.annual.view"],
    ["reports", "annual.export", "reports.annual.export"],
  ];

  permissionList.push(...require("../src/modules/role/permission-catalog.notifications.v1.json").map(r => [r.module,r.action,r.key]));
  permissionList.push(...require("../src/modules/role/permission-catalog.self-service.v1.json").map(r => [r.module,r.action,r.key]));
  for (const [, , key] of permissionList) {
    const permission = await prisma.permission.findUniqueOrThrow({ where: { key } });

    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: adminRole.id,
          permissionId: permission.id,
        },
      },
      update: {},
      create: {
        roleId: adminRole.id,
        permissionId: permission.id,
      },
    });
  }

  await prisma.user.upsert({
    where: {
      email: "admin@zensoftlab.com",
    },
    update: {},
    create: {
      companyId: company.id,
      userNo: "USR-001",
      fullName: "Admin User",
      email: "admin@zensoftlab.com",
      phone: "+8801000000000",
      password,
      roleId: adminRole.id,
      roleType: "ADMIN",
      status: "ACTIVE",
    },
  });

  const store = await prisma.store.upsert({
    where: {
      id: "00000000-0000-0000-0000-000000000101",
    },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000101",
      companyId: company.id,
      name: "Main Store",
      userName: "admin",
      email: "store@zensoftlab.com",
      phone: "+8801000000001",
      address: "Dhaka, Bangladesh",
      status: true,
    },
  });

  const warehouse = await prisma.warehouse.upsert({
    where: {
      id: "00000000-0000-0000-0000-000000000201",
    },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000201",
      companyId: company.id,
      name: "Main Warehouse",
      contactPerson: "Admin User",
      phone: "+8801000000002",
      address: "Dhaka, Bangladesh",
      status: true,
    },
  });

  const category = await prisma.category.upsert({
    where: {
      companyId_slug: {
        companyId: company.id,
        slug: "electronics",
      },
    },
    update: {},
    create: {
      companyId: company.id,
      name: "Electronics",
      slug: "electronics",
      status: true,
    },
  });

  const brand = await prisma.brand.create({
    data: {
      companyId: company.id,
      name: "Apple",
      slug: "apple",
      status: true,
    },
  });

  const unit = await prisma.unit.create({
    data: {
      companyId: company.id,
      name: "Pieces",
      shortName: "Pc",
      status: true,
    },
  });

  await prisma.product.upsert({
    where: {
      companyId_sku: {
        companyId: company.id,
        sku: "PT001",
      },
    },
    update: {},
    create: {
      companyId: company.id,
      storeId: store.id,
      warehouseId: warehouse.id,
      name: "iPhone 14 Pro",
      slug: "iphone-14-pro",
      sku: "PT001",
      sellingType: "Retail",
      categoryId: category.id,
      brandId: brand.id,
      unitId: unit.id,
      itemCode: "ITEM-001",
      barcodeSymbology: "CODE128",
      productType: "SIMPLE",
      quantity: 100,
      quantityAlert: 10,
      costPrice: 500,
      price: 700,
      status: true,
    },
  });

  console.log("Seed completed successfully");
  console.log("Login email: admin@zensoftlab.com");
  console.log("Login password: Admin@12345");
}

main()
  .then(async () => {
    await prisma.$disconnect();
    await pool.end();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    await pool.end();
    process.exit(1);
  });
