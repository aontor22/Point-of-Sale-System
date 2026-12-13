"use strict";
const { hasPermission, getUserPermissionKeys } = require('../../middleware/permission.middleware');
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const include = { permissions: { include: { permission: true } } };
const platform = actor => actor.roleType === 'SUPER_ADMIN';
const roleKeys = role => (role.permissions || []).map(p => p.permission.key);
const isPlatformKey = key => key === '*' || key === 'all' || key === 'superadmin' || key.startsWith('superadmin.');

function validateKeys(value) {
  if (!Array.isArray(value) || value.length > 2000 || value.some(k => typeof k !== 'string' || !k || k !== k.trim() || k.length > 200))
    fail(400, 'Permissions must be an array of valid permission keys.');
  return [...new Set(value)];
}

// Delegation must not turn an implied right into a broader future grant.
// Exact possession is required for wildcard and manage keys; ordinary keys
// follow the existing backend effective-permission semantics.
function assertDelegation(actor, keys) {
  const own = getUserPermissionKeys(actor);
  for (const key of keys) {
    if (isPlatformKey(key) && (!platform(actor) || actor.companyId)) fail(403, 'Platform permissions cannot be delegated to company roles.');
    if (!platform(actor) && (!hasPermission(actor, key) || ((key.endsWith('.manage') || key.includes('*')) && !own.includes(key))))
      fail(403, 'You cannot delegate permissions outside your own authority.');
  }
}

async function freshRoleActor(tx, requestActor, requiredPermission = 'roles.manage') {
  const actor = await tx.user.findUnique({ where: { id: requestActor.id }, include: { role: { include }, company: true } });
  if (!actor || actor.status !== 'ACTIVE' || (actor.companyId || null) !== (requestActor.companyId || null) || actor.roleType !== requestActor.roleType || (actor.roleId || null) !== (requestActor.roleId || null) || Number(actor.authVersion || 0) !== Number(requestActor.authVersion || 0))
    fail(401, 'Your account context changed. Sign in again.');
  if ((!actor.companyId && !platform(actor)) || (actor.companyId && actor.company?.status !== true) || !hasPermission(actor, requiredPermission)) fail(403, 'You do not have permission to perform this action.');
  return actor;
}

async function checkedPermissions(tx, actor, value, retainedKeys = []) {
  const keys = validateKeys(value);
  if (keys.includes("auditLogs.export") && !retainedKeys.includes("auditLogs.export"))
    fail(400, "auditLogs.export is deprecated; no audit export operation exists.");
  assertDelegation(actor, keys);
  const rows = keys.length ? await tx.permission.findMany({ where: { key: { in: keys } }, select: { id: true, key: true } }) : [];
  if (rows.length !== keys.length) fail(400, 'One or more permissions are unknown. Refresh the permission catalog.');
  return rows;
}

async function assertMutableRole(tx, actor, role) {
  if (role.companyId !== (actor.companyId || null)) fail(404, 'Role not found');
  if (!platform(actor)) {
    if (role.isSystem || actor.roleId === role.id) fail(403, 'System roles and your own role cannot be modified.');
    assertDelegation(actor, roleKeys(role));
    if (await tx.user.findFirst({ where: { roleId: role.id, OR: [{ roleType: 'SUPER_ADMIN' }, { ownedCompany: { isNot: null } }] }, select: { id: true } }))
      fail(403, 'A protected account uses this role.');
  }
}

async function assertRoleStatusChange(tx, role, status) {
  if (status !== false) return;
  if (await tx.user.findFirst({ where: { roleId: role.id, OR: [{ roleType: 'SUPER_ADMIN' }, { ownedCompany: { isNot: null } }] }, select: { id: true } }))
    fail(403, 'A protected account uses this role.');
}

function isConflict(error) {
  if (['P2034', 'P2002', 'P2003', '40001', '40P01', '23505', '23503'].includes(error?.code)) return true;
  const adapter = error?.code === 'P2010' ? error.meta?.driverAdapterError : error;
  const states = ['40001', '40P01', '23505', '23503'];
  return (error?.code === 'P2010' && states.includes(error.meta?.code)) ||
    ((adapter?.name === 'DriverAdapterError' || error?.code === 'P2010') &&
      (states.includes(adapter?.cause?.originalCode) || states.includes(adapter?.cause?.code) || adapter?.cause?.kind === 'TransactionWriteConflict' || (adapter?.name === 'DriverAdapterError' && adapter.message === 'TransactionWriteConflict')));
}

async function roleTransaction(db, requestActor, run, requiredPermission = 'roles.manage') {
  try {
    return await db.$transaction(async tx => run(tx, await freshRoleActor(tx, requestActor, requiredPermission)), { isolationLevel: 'Serializable' });
  } catch (error) {
    if (isConflict(error)) fail(409, 'Role changed concurrently. Refresh and try again.');
    throw error;
  }
}
module.exports = { roleKeys, validateKeys, assertDelegation, checkedPermissions, assertMutableRole, assertRoleStatusChange, roleTransaction, freshRoleActor, isConflict, isPlatformKey };
