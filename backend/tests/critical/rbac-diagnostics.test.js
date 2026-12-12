'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {permission,hasPermission}=require('../../src/middleware/permission.middleware');
const {settingsPermission,requireSettingsView,requireSettingsUpdate,restrictAggregateSettings,requireRuntimeSettingsView}=require('../../src/modules/settings/settings-access');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const keys=['settings.cloudinary.view','settings.cloudinary.update','settings.health.view'],broad=['*','settings.*','settings.manage'];
const actor=(...grants)=>({id:'u',companyId:'a',roleType:'STAFF',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(path.resolve(__dirname,'../../..',p),'utf8');
const status=(m,user,params={})=>{let code;m({user,params},{status(n){code=n;return this},json(){}},()=>{code=200});return code;};
test('diagnostic grants are independent and only explicit broad permissions imply them',()=>{
 a.deepEqual(require('../../src/modules/role/permission-catalog.diagnostics.v1.json').map(x=>x.key),keys);a.equal(PERMISSION_CATALOG.length,387);a.equal(new Set(PERMISSION_CATALOG.map(x=>x.key)).size,387);
 for(const key of keys){for(const g of [...keys,...broad,'settings.view','settings.update','settings.system.view','settings.system.update','settings.backup.view','settings.email.view'])a.equal(status(permission(key),actor(g)),g===key||broad.includes(g)?200:403);a.equal(status(permission(key),null),401);a.equal(status(permission(key),{...actor(key),companyId:'b'}),403);a.equal(hasPermission(actor(key),'settings.view'),false);}
});
test('Cloudinary page scope is canonical and aggregate/runtime cannot bypass view',()=>{
 for(const [action,m] of [['view',requireSettingsView],['update',requireSettingsUpdate]])for(const page of ['cloudinary-usage',' CLOUDINARY-USAGE! ']){const params={section:'SYSTEM!',page};a.equal(settingsPermission(params.section,page,action),`settings.cloudinary.${action}`);for(const g of keys)a.equal(status(m,actor(g),params),g===`settings.cloudinary.${action}`?200:403);a.equal(status(m,actor(`settings.${action}`),params),403);a.equal(status(m,null,params),401);}
 const where={companyId:'a',section:'system',page:'cloudinary-usage'},excluded=x=>x.section==='system'&&x.page==='cloudinary-usage';a.ok(restrictAggregateSettings(where,actor('settings.view')).NOT.OR.some(excluded));a.ok(!restrictAggregateSettings(where,actor('settings.view',keys[0])).NOT.OR.some(excluded));a.equal(status(requireRuntimeSettingsView,actor('*'),{section:'system',page:'cloudinary-usage'}),404);
});
test('Cloudinary and detailed health routes match generated access; public probes remain public',()=>{
 const docs=require('../../src/docs/route-access.generated.json');a.deepEqual(docs['GET /settings/cloudinary/usage'].allOf,[keys[0]]);a.deepEqual(docs['GET /health/details'].allOf,[keys[2]]);
 for(const route of ['GET /health','GET /health/live','GET /health/ready'])a.equal(docs[route].authentication,'public');
});
test('mock provider: tenant-only assets, no quota call, cross-company denial, platform cache isolation',async()=>{
 let configured=true,quotaCalls=0,scans=0;const root='qa/companies/',prefix=root+'a/';
 const client={api:{resources:async opts=>{scans++;return {resources:[{public_id:opts.prefix+(opts.resource_type==='image'?'products/p':'backups/b'),bytes:12},{public_id:root+'b/products/foreign',bytes:999}]}},usage:async()=>{quotaCalls++;return {plan:'shared',resources:999}}}};
 const stubs={'../../config/prisma':{},'./settings-access':{},'../../config/cloudinary':{configureCloudinary:()=>client,isCloudinaryConfigured:()=>configured,getCloudinaryEnv:()=>({cloudName:'shared-name'}),getMissingCloudinaryEnv:()=>['CLOUDINARY_API_SECRET']},'../../utils/cloudinaryStorage':{getFolderPrefix:()=> 'qa',sanitizePathSegment:x=>x},'../../utils/mailer':{},'../../utils/settingsSecrets':{},'../../utils/settingsPolicy':{}};
 const module={exports:{}};const source=read('backend/src/modules/settings/settings.controller.js');vm.runInNewContext(source,{module,exports:module.exports,require:x=>{a.ok(Object.hasOwn(stubs,x),x);return stubs[x]},process:{env:{}},setTimeout,clearTimeout});
 const call=async(user,query={})=>{let code,body;await module.exports.getCloudinaryUsage({user,query},{status(n){code=n;return this},json(v){body=v;}},e=>{throw e});return {code,data:body.data}};
 const tenant=actor(keys[0]),platform={roleType:'SUPER_ADMIN',companyId:null};
 const first=await call(platform,{companyId:'a'});a.equal(first.code,200);a.equal(first.data.account.plan,'shared');a.equal(quotaCalls,1);
 const own=await call(tenant);a.equal(own.code,200);a.equal(own.data.account,null);a.equal(own.data.cloudName,null);a.equal(own.data.summary.assetCount,2);a.equal(own.data.summary.totalBytes,24);a.equal(own.data.scope.prefix,prefix);a.equal(own.data.cached,false);a.equal(quotaCalls,1);a.equal(scans,4);
 const cached=await call(tenant);a.equal(cached.data.cached,true);a.equal(scans,4);a.equal(cached.data.account,null);
 a.equal((await call(tenant,{companyId:'b'})).code,403);a.equal(scans,4);a.equal((await call({...tenant,companyId:null})).code,403);
 configured=false;const missing=await call(tenant);a.equal(missing.data.configured,false);a.equal(missing.data.cloudName,null);a.equal(missing.data.missingConfiguration.length,0);a.equal((await call(tenant,{companyId:'b'})).code,403);
});
test('diagnostic migration preserves equivalent legacy grants only',()=>{
 const sql=read('backend/prisma/migrations/20261209180000_granular_diagnostics_permissions/migration.sql');for(const k of keys){a.ok(sql.includes(`('${k}', g.keys && ARRAY['settings.${k.endsWith('.update')?'update':'view'}','settings.*','settings.manage','*'])`));a.ok(read('backend/src/scripts/role_permission_seed.sql').includes(`'${k}'`));}a.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING RETURNING "roleId"/);a.doesNotMatch(sql,/DELETE FROM|DROP TABLE|"AppSetting"/i);
});
