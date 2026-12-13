const prisma = require("../../config/prisma");
const { describePermission, listPermissionCatalog } = require("./permission-catalog");
const { createAuditLog } = require("../../utils/auditLog");
const { roleKeys, checkedPermissions, assertMutableRole, assertRoleStatusChange, roleTransaction } = require("./role-security.service");
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };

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
    role.permissions?.map((item) => {
      const { id, module, action, key, description } = describePermission(item.permission);
      return { id, module, action, key, description };
    }) || [],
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
    const rows = await prisma.permission.findMany({
      orderBy: [{ module: "asc" }, { action: "asc" }],
    });
    const { permissions, grouped } = listPermissionCatalog(rows);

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

// Only validated catalog rows enter the role-permission join table.
const syncRolePermissions = async (tx, roleId, rows) => {
  await tx.rolePermission.deleteMany({ where: { roleId } });
  if (rows.length) await tx.rolePermission.createMany({ data: rows.map(p => ({ roleId, permissionId: p.id })), skipDuplicates: true });
};

const readStatus = value => {
  if (typeof value !== "boolean") fail(400, "Role status must be a boolean");
  return value;
};
const readName = value => {
  if (typeof value !== "string" || !value.trim()) fail(400, "Role name is required");
  return value.trim();
};
const readSlug = value => {
  const result = slugify(value);
  if (!result) fail(400, "Role slug is required");
  return result;
};

const createRole = async (req, res, next) => {
  try {
    const { name, slug, description, status = true, permissions = [] } = req.body;
    const role = await roleTransaction(prisma, req.user, async (tx, actor) => {
      const rows = await checkedPermissions(tx, actor, permissions);
      const finalName = readName(name);
      const finalSlug = readSlug(slug || finalName);
      const scope = { companyId: actor.companyId || null, slug: finalSlug };
      if (await tx.role.findFirst({ where: scope })) fail(409, "Role already exists");
      const created = await tx.role.create({ data: { ...scope, name: finalName, description: description || null, status: readStatus(status), isSystem: false } });
      await syncRolePermissions(tx, created.id, rows);
      return tx.role.findUnique({ where: { id: created.id }, include: roleInclude });
    }, "roles.create");
    await createAuditLog({ req, module: "Roles", action: "Create", entityType: "role", entityId: role.id, description: `Role ${role.name} created`, metadata: { permissionCount: role.permissions.length } });
    return res.status(201).json({ success: true, message: "Role created successfully", data: { role: mapRole(role) } });
  } catch (error) { next(error); }
};

const updateRole = async (req, res, next) => {
  try {
    const { name, slug, description, status, permissions } = req.body;
    const role = await roleTransaction(prisma, req.user, async (tx, actor) => {
      const existing = await tx.role.findFirst({ where: { id: req.params.id, companyId: actor.companyId || null }, include: roleInclude });
      if (!existing) fail(404, "Role not found");
      await assertMutableRole(tx, actor, existing);
      const data = {};
      if (name !== undefined) data.name = readName(name);
      if (slug !== undefined) data.slug = readSlug(slug || name || existing.name);
      if (description !== undefined) data.description = description || null;
      if (status !== undefined) data.status = readStatus(status);
      await assertRoleStatusChange(tx, existing, data.status);
      const rows = permissions === undefined ? null : await checkedPermissions(tx, actor, permissions, roleKeys(existing));
      const previousKeys = new Set(roleKeys(existing));
      const permissionChanged = rows !== null && (rows.length !== previousKeys.size || rows.some(p => !previousKeys.has(p.key)));
      const statusChanged = data.status !== undefined && data.status !== existing.status;
      await tx.role.update({ where: { id: existing.id }, data });
      if (permissionChanged) await syncRolePermissions(tx, existing.id, rows);
      if (permissionChanged || statusChanged) await tx.user.updateMany({ where: { roleId: existing.id }, data: { authVersion: { increment: 1 } } });
      return tx.role.findUnique({ where: { id: existing.id }, include: roleInclude });
    }, "roles.update");
    await createAuditLog({ req, module: "Roles", action: "Update", entityType: "role", entityId: role.id, description: `Role ${role.name} updated`, metadata: { permissionCount: Array.isArray(permissions) ? permissions.length : undefined } });
    return res.status(200).json({ success: true, message: "Role updated successfully", data: { role: mapRole(role) } });
  } catch (error) { next(error); }
};

const cloneRole = async (req, res, next) => {
  try {
    const { cloned, source } = await roleTransaction(prisma, req.user, async (tx, actor) => {
      const source = await tx.role.findFirst({ where: { id: req.params.id, OR: [{ companyId: actor.companyId || null }, { companyId: null }] }, include: roleInclude });
      if (!source) fail(404, "Role not found");
      const rows = (await checkedPermissions(tx, actor, roleKeys(source), roleKeys(source))).filter(row => row.key !== "auditLogs.export");
      const baseName = readName(req.body?.name || `${source.name} Copy`);
      const baseSlug = readSlug(req.body?.slug || baseName);
      let finalSlug = baseSlug;
      let suffix = 1;
      while (await tx.role.findFirst({ where: { companyId: actor.companyId || null, slug: finalSlug }, select: { id: true } })) {
        if (++suffix > 1000) fail(409, "Choose a different role slug");
        finalSlug = `${baseSlug}-${suffix}`;
      }
      const created = await tx.role.create({ data: { companyId: actor.companyId || null, name: baseName, slug: finalSlug, description: req.body?.description || `Cloned from ${source.name}`, status: req.body?.status !== undefined ? readStatus(req.body.status) : source.status, isSystem: false } });
      await syncRolePermissions(tx, created.id, rows);
      return { cloned: await tx.role.findUnique({ where: { id: created.id }, include: roleInclude }), source };
    }, "roles.clone");
    await createAuditLog({ req, module: "Roles", action: "Clone", entityType: "role", entityId: cloned.id, description: `Role ${source.name} cloned to ${cloned.name}`, metadata: { sourceRoleId: source.id, newRoleId: cloned.id, permissionCount: cloned.permissions.length } });
    return res.status(201).json({ success: true, message: "Role cloned successfully", data: { role: mapRole(cloned), omittedDeprecatedPermissions: roleKeys(source).filter(key => key === "auditLogs.export") } });
  } catch (error) { next(error); }
};

const deleteRole = async (req, res, next) => {
  try {
    const role = await roleTransaction(prisma, req.user, async (tx, actor) => {
      const role = await tx.role.findFirst({ where: { id: req.params.id, companyId: actor.companyId || null }, include: roleInclude });
      if (!role) fail(404, "Role not found");
      await assertMutableRole(tx, actor, role);
      if (role.isSystem) fail(403, "System roles cannot be deleted");
      if (role._count?.users > 0) fail(400, "This role is assigned to users and cannot be deleted");
      await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
      await tx.role.delete({ where: { id: role.id } });
      return role;
    }, "roles.delete");
    await createAuditLog({ req, module: "Roles", action: "Delete", entityType: "role", entityId: role.id, description: `Role ${role.name} deleted` });
    return res.status(200).json({ success: true, message: "Role deleted successfully" });
  } catch (error) { next(error); }
};

module.exports = {
  getRoles,
  getRoleById,
  getPermissions,
  createRole,
  updateRole,
  cloneRole,
  deleteRole,
};
