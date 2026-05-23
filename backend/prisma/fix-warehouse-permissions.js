require("dotenv/config");

const prisma = require("../src/config/prisma");

const permissions = [
  {
    module: "warehouses",
    action: "view",
    key: "warehouses.view",
    description: "View warehouses",
  },
  {
    module: "warehouses",
    action: "create",
    key: "warehouses.create",
    description: "Create warehouses",
  },
  {
    module: "warehouses",
    action: "update",
    key: "warehouses.update",
    description: "Update warehouses",
  },
  {
    module: "warehouses",
    action: "delete",
    key: "warehouses.delete",
    description: "Delete warehouses",
  },
];

async function main() {
  const user = await prisma.user.findUnique({
    where: {
      email: "admin@zensoftlab.com",
    },
  });

  if (!user || !user.roleId) {
    throw new Error("Admin user or roleId not found");
  }

  for (const item of permissions) {
    const permission = await prisma.permission.upsert({
      where: {
        key: item.key,
      },
      update: {
        module: item.module,
        action: item.action,
        description: item.description,
      },
      create: item,
    });

    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: user.roleId,
          permissionId: permission.id,
        },
      },
      update: {},
      create: {
        roleId: user.roleId,
        permissionId: permission.id,
      },
    });
  }

  console.log("Warehouse permissions added to admin role successfully");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });