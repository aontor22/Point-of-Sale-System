require("dotenv/config");

const prisma = require("../src/config/prisma");

const permissions = [
  {
    module: "billers",
    action: "view",
    key: "billers.view",
    description: "View billers",
  },
  {
    module: "billers",
    action: "create",
    key: "billers.create",
    description: "Create billers",
  },
  {
    module: "billers",
    action: "update",
    key: "billers.update",
    description: "Update billers",
  },
  {
    module: "billers",
    action: "delete",
    key: "billers.delete",
    description: "Delete billers",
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

  console.log("Biller permissions added to admin role successfully");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });