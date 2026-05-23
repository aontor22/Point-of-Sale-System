require("dotenv").config();

const prisma = require("../src/config/prisma");

const permissions = [
  {
    module: "stores",
    action: "view",
    key: "stores.view",
    description: "View stores",
  },
  {
    module: "stores",
    action: "create",
    key: "stores.create",
    description: "Create stores",
  },
  {
    module: "stores",
    action: "update",
    key: "stores.update",
    description: "Update stores",
  },
  {
    module: "stores",
    action: "delete",
    key: "stores.delete",
    description: "Delete stores",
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
    const createdPermission = await prisma.permission.upsert({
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
          permissionId: createdPermission.id,
        },
      },
      update: {},
      create: {
        roleId: user.roleId,
        permissionId: createdPermission.id,
      },
    });
  }

  console.log("Store permissions added to admin role successfully");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });