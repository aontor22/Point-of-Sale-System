const prisma = require("../../config/prisma");

const slugify = (value = "") =>
  String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const mapRole = (role) => ({
  id: role.id,
  companyId: role.companyId,
  name: role.name,
  slug: role.slug,
  description: role.description,
  isSystem: role.isSystem,
  status: role.status,
  createdAt: role.createdAt,
  updatedAt: role.updatedAt,
  permissions:
    role.permissions?.map((item) => ({
      id: item.permission.id,
      module: item.permission.module,
      action: item.permission.action,
      key: item.permission.key,
      description: item.permission.description,
    })) || [],
});

const roleInclude = {
  permissions: {
    include: {
      permission: true,
    },
  },
  _count: {
    select: {
      users: true,
    },
  },
};

const getRoles = async (req, res, next) => {
  try {
    const { search, status } = req.query;

    const where = {
      OR: [
        { companyId: req.user.companyId || null },
        { companyId: null },
      ],
      ...(status && status !== "all" && { status: status === "true" || status === "active" }),
      ...(search && {
        AND: [
          {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { slug: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          },
        ],
      }),
    };

    const roles = await prisma.role.findMany({
      where,
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
      include: roleInclude,
    });

    return res.status(200).json({
      success: true,
      message: "Roles fetched successfully",
      data: {
        roles: roles.map((role) => ({
          ...mapRole(role),
          usersCount: role._count?.users || 0,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getRoleById = async (req, res, next) => {
  try {
    const role = await prisma.role.findFirst({
      where: {
        id: req.params.id,
        OR: [{ companyId: req.user.companyId || null }, { companyId: null }],
      },
      include: roleInclude,
    });

    if (!role) {
      return res.status(404).json({
        success: false,
        message: "Role not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Role fetched successfully",
      data: {
        role: {
          ...mapRole(role),
          usersCount: role._count?.users || 0,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getPermissions = async (req, res, next) => {
  try {
    const permissions = await prisma.permission.findMany({
      orderBy: [{ module: "asc" }, { action: "asc" }],
    });

    const grouped = permissions.reduce((acc, item) => {
      if (!acc[item.module]) acc[item.module] = [];
      acc[item.module].push(item);
      return acc;
    }, {});

    return res.status(200).json({
      success: true,
      message: "Permissions fetched successfully",
      data: {
        permissions,
        grouped,
      },
    });
  } catch (error) {
    next(error);
  }
};

const syncRolePermissions = async (tx, roleId, permissionKeys = []) => {
  const keys = Array.from(new Set((permissionKeys || []).filter(Boolean)));

  await tx.rolePermission.deleteMany({
    where: { roleId },
  });

  if (!keys.length) return;

  const permissions = await tx.permission.findMany({
    where: {
      key: { in: keys },
    },
    select: { id: true },
  });

  if (!permissions.length) return;

  await tx.rolePermission.createMany({
    data: permissions.map((permission) => ({
      roleId,
      permissionId: permission.id,
    })),
    skipDuplicates: true,
  });
};

const createRole = async (req, res, next) => {
  try {
    const {
      name,
      slug,
      description,
      status = true,
      permissions = [],
    } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Role name is required",
      });
    }

    const finalSlug = slugify(slug || name);

    const existing = await prisma.role.findFirst({
      where: {
        companyId: req.user.companyId || null,
        slug: finalSlug,
      },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Role already exists",
      });
    }

    const role = await prisma.$transaction(async (tx) => {
      const created = await tx.role.create({
        data: {
          companyId: req.user.companyId || null,
          name,
          slug: finalSlug,
          description: description || null,
          status: Boolean(status),
          isSystem: false,
        },
      });

      await syncRolePermissions(tx, created.id, permissions);

      return tx.role.findUnique({
        where: { id: created.id },
        include: roleInclude,
      });
    });

    return res.status(201).json({
      success: true,
      message: "Role created successfully",
      data: { role: mapRole(role) },
    });
  } catch (error) {
    next(error);
  }
};

const updateRole = async (req, res, next) => {
  try {
    const {
      name,
      slug,
      description,
      status,
      permissions,
    } = req.body;

    const existing = await prisma.role.findFirst({
      where: {
        id: req.params.id,
        companyId: req.user.companyId || null,
      },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Role not found",
      });
    }

    if (existing.isSystem && req.user.roleType !== "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "System roles cannot be modified",
      });
    }

    const data = {};

    if (name !== undefined) data.name = name;
    if (slug !== undefined) data.slug = slugify(slug || name || existing.name);
    if (description !== undefined) data.description = description || null;
    if (status !== undefined) data.status = Boolean(status);

    const role = await prisma.$transaction(async (tx) => {
      await tx.role.update({
        where: { id: existing.id },
        data,
      });

      if (Array.isArray(permissions)) {
        await syncRolePermissions(tx, existing.id, permissions);
      }

      return tx.role.findUnique({
        where: { id: existing.id },
        include: roleInclude,
      });
    });

    return res.status(200).json({
      success: true,
      message: "Role updated successfully",
      data: { role: mapRole(role) },
    });
  } catch (error) {
    next(error);
  }
};

const deleteRole = async (req, res, next) => {
  try {
    const role = await prisma.role.findFirst({
      where: {
        id: req.params.id,
        companyId: req.user.companyId || null,
      },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });

    if (!role) {
      return res.status(404).json({
        success: false,
        message: "Role not found",
      });
    }

    if (role.isSystem) {
      return res.status(403).json({
        success: false,
        message: "System roles cannot be deleted",
      });
    }

    if (role._count?.users > 0) {
      return res.status(400).json({
        success: false,
        message: "This role is assigned to users and cannot be deleted",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
      await tx.role.delete({ where: { id: role.id } });
    });

    return res.status(200).json({
      success: true,
      message: "Role deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getRoles,
  getRoleById,
  getPermissions,
  createRole,
  updateRole,
  deleteRole,
};
