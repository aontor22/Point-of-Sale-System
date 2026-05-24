require("dotenv/config");

const prisma = require("../src/config/prisma");

const permissions = [
  {
    module: "warranties",
    action: "view",
    key: "warranties.view",
    description: "View warranties",
  },
  {
    module: "warranties",
    action: "create",
    key: "warranties.create",
    description: "Create warranties",
  },
  {
    module: "warranties",
    action: "update",
    key: "warranties.update",
    description: "Update warranties",
  },
  {
    module: "warranties",
    action: "delete",
    key: "warranties.delete",
    description: "Delete warranties",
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

  console.log("Warranty permissions added to admin role successfully");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });