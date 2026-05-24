require("dotenv/config");

const prisma = require("../src/config/prisma");

const permissions = [
  {
    module: "units",
    action: "view",
    key: "units.view",
    description: "View units",
  },
  {
    module: "units",
    action: "create",
    key: "units.create",
    description: "Create units",
  },
  {
    module: "units",
    action: "update",
    key: "units.update",
    description: "Update units",
  },
  {
    module: "units",
    action: "delete",
    key: "units.delete",
    description: "Delete units",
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

  console.log("Unit permissions added to admin role successfully");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });