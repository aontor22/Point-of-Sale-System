"use strict";
const { hasPermission } = require('../../middleware/permission.middleware');
const { freshRoleActor, assertDelegation, roleKeys, isPlatformKey, isConflict } = require('../role/role-security.service');
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const roleInclude = { permissions: { include: { permission: true } } };
const targetInclude = { role: { include: roleInclude }, ownedCompany: { select: { id: true } } };
const platform = actor => actor.roleType === 'SUPER_ADMIN';
const roles = new Set(['ADMIN', 'MANAGER', 'CASHIER', 'STAFF', 'SUPERVISOR']);
const statuses = new Set(['ACTIVE', 'INACTIVE', 'SUSPENDED']);

async function userTransaction(db, requestActor, permission, run) {
  try {
    return await db.$transaction(async tx => run(tx, await freshRoleActor(tx, requestActor, permission)), { isolationLevel: 'Serializable' });
  } catch (error) {
    if (isConflict(error)) fail(409, 'Account changed concurrently or conflicts with an existing record. Refresh and try again.');
    throw error;
  }
}

async function checkedTarget(tx, actor, id) {
  const target = await tx.user.findFirst({ where: { id, companyId: actor.companyId || null }, include: targetInclude });
  if (!target) fail(404, 'User not found');
  if (target.id === actor.id) fail(403, 'Manage your own account through Profile, not User Management.');
  if (target.roleType === 'SUPER_ADMIN' || target.ownedCompany) fail(403, 'Protected accounts must be managed through the authorized account or company management workflow.');
  if (!platform(actor)) {
    if (target.roleType === 'ADMIN' && actor.roleType !== 'ADMIN') fail(403, 'Only an administrator can manage an administrator account.');
    if (target.role && target.role.companyId !== null && target.role.companyId !== actor.companyId) fail(403, 'This account has an invalid role scope.');
    if (target.role) assertDelegation(actor, roleKeys(target.role));
  }
  return target;
}

async function checkedAccountData(tx, actor, data, target = null) {
  const roleType = data.roleType === undefined ? target?.roleType : data.roleType;
  const roleId = data.roleId === undefined ? target?.roleId || null : data.roleId;
  const status = data.status === undefined ? target?.status : data.status;
  if (!roles.has(roleType)) fail(400, 'Invalid or protected role type.');
  if (!statuses.has(status)) fail(400, 'Invalid account status.');
  if (roleType === 'ADMIN' && actor.roleType !== 'ADMIN' && !platform(actor)) fail(403, 'Only an administrator can assign the administrator type.');
  if (!target && !actor.companyId) fail(403, 'Create company users from an authorized company account.');
  const roleChanged = target ? roleId !== (target.roleId || null) || roleType !== target.roleType : Boolean(roleId) || roleType === 'ADMIN';
  const activating = target && target.status !== 'ACTIVE' && status === 'ACTIVE';
  if (target && status !== target.status && !hasPermission(actor, status === 'ACTIVE' ? 'users.status.activate' : 'users.status.deactivate')) fail(403, 'The exact account status permission is required.');
  if (roleChanged && !hasPermission(actor, 'roles.assign')) fail(403, 'Role assignment requires roles.assign.');
  if (roleId && (roleChanged || activating || !target)) {
    if (typeof roleId !== 'string') fail(400, 'Invalid role ID.');
    const role = await tx.role.findFirst({ where: { id: roleId, OR: [{ companyId: actor.companyId || null }, { companyId: null }], status: true }, include: roleInclude });
    if (!role) fail(400, 'Select an active role in the same company or a shared role.');
    const keys = roleKeys(role);
    if (keys.some(isPlatformKey)) fail(403, 'Platform permissions cannot be assigned to ordinary accounts.');
    assertDelegation(actor, keys);
  }
  if (data.departmentId) {
    if (typeof data.departmentId !== 'string' || !actor.companyId || !await tx.department.findFirst({ where: { id: data.departmentId, companyId: actor.companyId }, select: { id: true } })) fail(400, 'Select a department in the same company.');
  }
  return data;
}

function sessionChange(target, data, linkData = {}) {
  const changed = Boolean(linkData.authVersion || data.password || ['email', 'roleId', 'roleType', 'status'].some(key => data[key] !== undefined && data[key] !== target[key]));
  return changed ? { authVersion: { increment: 1 } } : {};
}

async function deactivateAccount(tx, target) {
  if (target.status !== 'INACTIVE') await tx.user.update({ where: { id: target.id }, data: { status: 'INACTIVE', authVersion: { increment: 1 } } });
}

module.exports = { userTransaction, checkedTarget, checkedAccountData, sessionChange, deactivateAccount };
