import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {canAccessPath,canAccessSidebarItem,hasPermission,getPermissionForUiAction,AUDIT_HISTORY_VIEW_PERMISSIONS,AUDIT_HISTORY_DELETE_PERMISSIONS} from '../../frontend/src/utils/permissions.js';
import {createAuditHistoryGuard} from '../../frontend/src/utils/auditHistoryAccess.js';
const backend=createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware');
const actor=(...grants)=>({id:'u',companyId:'a',authVersion:1,roleType:'STAFF',permissions:grants,role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
const history='/settings/system/audit-history', config='/settings/system/audit-log';
const view=['auditLogs.view'];
const del=['auditLogs.delete'];
const grants=['auditLogs.view','auditLogs.delete','auditLogs.prune','auditLogs.export','auditLogs.*','auditLogs.manage','settings.view','settings.update','settings.manage','settings.*','settings.system.view','settings.system.update','settings.other.view','superadmin.view','superadmin.manage','*','dashboard.view'];
test('audit history route and sidebar align with existing API, while audit configuration remains independent',()=>{
 for(const u of [actor(),...grants.map(g=>actor(g)),actor('auditLogs.view','auditLogs.delete'),{...actor(),roleType:'SUPER_ADMIN',companyId:null}]){
  const v=view.some(k=>backend.hasPermission(u,k));const d=del.some(k=>backend.hasPermission(u,k));
  assert.equal(canAccessPath(history,u),v);assert.equal(canAccessPath(history+'/',u),v);assert.equal(canAccessSidebarItem({path:history},u),v);
  assert.equal(canAccessPath(config,u),backend.hasPermission(u,'settings.audit.view'));
  assert.equal(hasPermission(AUDIT_HISTORY_DELETE_PERMISSIONS,u),d);
  assert.equal(createAuditHistoryGuard(()=>u)('delete'),v&&d);
  assert.equal(hasPermission(getPermissionForUiAction('view',history),u),v);
  assert.equal(hasPermission(getPermissionForUiAction('delete',history),u),d);
 }
 assert.deepEqual(AUDIT_HISTORY_VIEW_PERMISSIONS,view);
 assert.equal(canAccessPath('/settings/system/security',actor('auditLogs.view')),false);
 assert.equal(canAccessPath(history,null),false);
});
test('audit history guard rechecks original identity and current view/delete grants',()=>{
 let u=actor('auditLogs.view','auditLogs.delete');const guard=createAuditHistoryGuard(()=>u);
 assert.equal(guard('delete'),true);u=actor('auditLogs.view');assert.equal(guard('delete'),false);assert.equal(guard('view'),true);
 u=actor('auditLogs.delete');assert.equal(guard('view'),false);assert.equal(guard('delete'),false);
 for(const x of [{id:'other'},{companyId:'other'},{authVersion:2}]){u={...actor('auditLogs.view','auditLogs.delete'),...x};assert.equal(guard('view'),false);assert.equal(guard('delete'),false);}
 u=null;assert.equal(guard('view'),false);
});
test('separate history route mounts existing viewer and guards server-bound requests',()=>{
 const app=read('frontend/src/App.jsx'), page=read('frontend/src/pages/settings/AuditLog.jsx'),sidebar=read('frontend/src/data/SidebarData.js'), routes=read('backend/src/modules/auditLog/auditLog.routes.js');
 assert.match(app,/path="\/settings\/system\/audit-history" element=\{<AuditHistoryPage \/>\}/);assert.match(app,/permission=\{AUDIT_HISTORY_VIEW_PERMISSIONS\}/);assert.match(app,/<AuditLog key=\{identity\}/);
 assert.match(sidebar,/name: "Audit History", path: "\/settings\/system\/audit-history"/);assert.match(sidebar,/name: "Audit Log", path: "\/settings\/system\/audit-log"/);
 assert.match(page,/if \(!allowed\("view"\)\) return;\s*setLoading/);assert.match(page,/await getAuditLogs\(params\);\s*if \(!allowed\("view"\)\) return;/);assert.equal((page.match(/!allowed\("delete"\) \|\| !window.confirm\([^\n]+\) \|\| !allowed\("delete"\)/g)||[]).length,1);
 assert.match(routes,/permission\("auditLogs.view"\)/);
});

test('pruning, single deletion and config are independent; changed actor fails closed',()=>{
 let u=actor('auditLogs.view','auditLogs.prune');const guard=createAuditHistoryGuard(()=>u);assert.equal(guard('prune'),true);assert.equal(guard('delete'),false);assert.equal(hasPermission(getPermissionForUiAction('Prune 90d+',history),u),true);assert.equal(canAccessPath(config,u),false);u=actor('auditLogs.view','auditLogs.delete');assert.equal(guard('prune'),false);assert.equal(guard('delete'),true);assert.equal(canAccessPath(config,actor('settings.audit.view')),true);assert.equal(canAccessPath(history,actor('settings.audit.view')),false);
});
