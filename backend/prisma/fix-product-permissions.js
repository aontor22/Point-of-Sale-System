require("dotenv/config");

const prisma = require("../src/config/prisma");

const permissions = [
  {
    module: "products",
    action: "view",
    key: "products.view",
    description: "View products",
  },
  {
    module: "products",
    action: "create",
    key: "products.create",
    description: "Create products",
  },
  {
    module: "products",
    action: "update",
    key: "products.update",
    description: "Update products",
  },
  {
    module: "products",
    action: "delete",
    key: "products.delete",
    description: "Delete products",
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

  console.log("Product permissions added to admin role successfully");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });