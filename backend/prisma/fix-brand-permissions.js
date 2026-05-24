require("dotenv/config");

const prisma = require("../src/config/prisma");

const permissions = [
  {
    module: "brands",
    action: "view",
    key: "brands.view",
    description: "View brands",
  },
  {
    module: "brands",
    action: "create",
    key: "brands.create",
    description: "Create brands",
  },
  {
    module: "brands",
    action: "update",
    key: "brands.update",
    description: "Update brands",
  },
  {
    module: "brands",
    action: "delete",
    key: "brands.delete",
    description: "Delete brands",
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

  console.log("Brand permissions added to admin role successfully");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });