require("dotenv/config");

const prisma = require("../src/config/prisma");

const permissions = [
  {
    module: "subCategories",
    action: "view",
    key: "subCategories.view",
    description: "View sub categories",
  },
  {
    module: "subCategories",
    action: "create",
    key: "subCategories.create",
    description: "Create sub categories",
  },
  {
    module: "subCategories",
    action: "update",
    key: "subCategories.update",
    description: "Update sub categories",
  },
  {
    module: "subCategories",
    action: "delete",
    key: "subCategories.delete",
    description: "Delete sub categories",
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

  console.log("Sub category permissions added to admin role successfully");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });