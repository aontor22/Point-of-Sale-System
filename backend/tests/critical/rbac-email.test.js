'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {hasPermission,permission}=require('../../src/middleware/permission.middleware');
const {settingsPermission,requireSettingsView,requireSettingsUpdate,restrictAggregateSettings,requireRuntimeSettingsView}=require('../../src/modules/settings/settings-access');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const keys=['view','update','test'].map(x=>`settings.email.${x}`),broad=['*','settings.*','settings.manage'];
const actor=(...grants)=>({id:'u',companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(path.resolve(__dirname,'../../..',p),'utf8');
const status=(m,user,params={})=>{let code;m({user,params},{status(n){code=n;return this},json(){}},()=>{code=200});return code;};
test('SMTP permissions are independent, preserve explicit broad grants, reject unrelated grants and wrong tenant roles',()=>{
 a.deepEqual(require('../../src/modules/role/permission-catalog.email.v1.json').map(x=>x.key),keys);a.equal(PERMISSION_CATALOG.length,395);a.equal(new Set(PERMISSION_CATALOG.map(x=>x.key)).size,395);
 for(const key of keys){for(const g of [...keys,...broad,'settings.view','settings.update','settings.system.view','settings.system.update','settings.backup.view','settings.backup.update'])a.equal(status(permission(key),actor(g)),g===key||broad.includes(g)?200:403);a.equal(status(permission(key),null),401);a.equal(status(permission(key),{...actor(key),companyId:'b'}),403);a.equal(hasPermission(actor(key),'settings.update'),false);}
});
test('SMTP page scope, aggregate exclusion and runtime rejection use normalized page names',()=>{
 for(const [action,m] of [['view',requireSettingsView],['update',requireSettingsUpdate]])for(const [section,page] of [['system','email'],[' SYSTEM! ',' EMAIL! ']]){a.equal(settingsPermission(section,page,action),`settings.email.${action}`);for(const g of keys)a.equal(status(m,actor(g),{section,page}),g===`settings.email.${action}`?200:403);a.equal(status(m,actor(`settings.${action}`),{section,page}),403);a.equal(status(m,null,{section,page}),401);}
 const where={companyId:'a',section:'system',page:'email'};a.ok(restrictAggregateSettings(where,actor('settings.view')).NOT.OR.some(x=>x.section==='system'&&x.page==='email'));a.ok(!restrictAggregateSettings(where,actor('settings.view',keys[0])).NOT.OR.some(x=>x.section==='system'&&x.page==='email'));a.equal(status(requireRuntimeSettingsView,actor('*'),{section:'system',page:'email'}),404);
});
test('SMTP test API is independent and existing masking, encryption and tenant lookup are retained',()=>{
 const routes=read('backend/src/modules/settings/settings.routes.js'),ctrl=read('backend/src/modules/settings/settings.controller.js'),docs=require('../../src/docs/route-access.generated.json');
 a.match(routes,/router.post\("\/system\/email\/test", auth, permission\("settings.email.test"\), emailTestActorLimit, emailTestCompanyLimit, testSettingsEmail\)/);a.deepEqual(docs['POST /settings/system/email/test'].allOf,[keys[2]]);a.match(ctrl,/if \(req.user\?\.companyId\) return req.user.companyId/);a.match(ctrl,/isSecretSetting\(row.key\) && parsedValue\s*\? SECRET_MASK/);a.match(ctrl,/isSecretSetting\(key\) && shouldPreserveSecret\(rawValue\)/);a.match(ctrl,/\? encryptSettingSecret\(rawValue\)/);
});
test('SMTP migration maps only equivalent old rights and leaves existing settings unchanged',()=>{
 const sql=read('backend/prisma/migrations/20261209170000_granular_email_permissions/migration.sql');for(const k of keys){a.ok(sql.includes(`('${k}', g.keys && ARRAY['settings.${k===keys[0]?'view':'update'}','settings.*','settings.manage','*'])`));a.ok(read('backend/src/scripts/role_permission_seed.sql').includes(`'${k}'`));}a.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING RETURNING "roleId"/);a.doesNotMatch(sql,/DELETE FROM|DROP TABLE|"AppSetting"/i);
});
