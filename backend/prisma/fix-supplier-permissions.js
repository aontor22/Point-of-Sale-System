require("dotenv/config");

const prisma = require("../src/config/prisma");

const permissions = [
  {
    module: "suppliers",
    action: "view",
    key: "suppliers.view",
    description: "View suppliers",
  },
  {
    module: "suppliers",
    action: "create",
    key: "suppliers.create",
    description: "Create suppliers",
  },
  {
    module: "suppliers",
    action: "update",
    key: "suppliers.update",
    description: "Update suppliers",
  },
  {
    module: "suppliers",
    action: "delete",
    key: "suppliers.delete",
    description: "Delete suppliers",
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

  console.log("Supplier permissions added to admin role successfully");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });