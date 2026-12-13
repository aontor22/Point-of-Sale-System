"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
const {checkedPermissions}=require('../../src/modules/role/role-security.service');
const {createRateLimiter,resetRateLimitStore}=require('../../src/middleware/rateLimit.middleware');
test('deprecated audit export cannot be newly granted; existing grant can be retained or removed',async()=>{
 const actor={roleType:'SUPER_ADMIN',companyId:null}; const tx={permission:{findMany:async({where})=>where.key.in.map(key=>({id:key,key}))}};
 await assert.rejects(checkedPermissions(tx,actor,['auditLogs.export']),e=>e.statusCode===400);
 assert.deepEqual(await checkedPermissions(tx,actor,['auditLogs.export'],['auditLogs.export']),[{id:'auditLogs.export',key:'auditLogs.export'}]);
 assert.deepEqual(await checkedPermissions(tx,actor,[],['auditLogs.export']),[]);
});
test('SMTP actor limiter allows three attempts and blocks fourth, isolates actors',()=>{
 resetRateLimitStore();const gate=createRateLimiter({name:'test-email',windowMs:300000,max:3,keyGenerator:req=>req.user.id});
 const status=id=>{let n=200;gate({user:{id}},{setHeader(){},status(x){n=x;return this},json(){}},()=>{});return n};
 assert.deepEqual([status('a'),status('a'),status('a'),status('a'),status('b')],[200,200,200,429,200]); resetRateLimitStore();
});
test('SMTP test uses configured sender; ordinary delivery retains recipient; failures are sanitized',async()=>{
 const Module=require('node:module'), original=Module._load, mailer=require.resolve('../../src/utils/mailer');let sent=[],fail=false;
 const transport={verify:async()=>{},sendMail:async data=>{if(fail)throw Error('provider secret sample');sent.push(data);return {accepted:[data.to]};},close(){}};
 Module._load=function(request,parent,...rest){if(parent?.filename===mailer){if(request==='nodemailer')return {createTransport:()=>transport};if(request==='./gmailTransport')return {getGmailConfig:()=>null};if(request==='./settingsPolicy')return {clampInteger:(v)=>v,getSettingsValues:async()=>({smtpHost:'localhost',smtpPort:2525,smtpFromEmail:'sender@uat.example'})};}return original.call(this,request,parent,...rest)};
 let send;try{delete require.cache[mailer];send=require(mailer).sendCompanyEmail;}finally{Module._load=original;delete require.cache[mailer];}
 await send({companyId:'a',to:'override@uat.example',verifyFirst:true});assert.equal(sent[0].to,'sender@uat.example');assert.equal(sent[0].disableFileAccess,true);
 await send({companyId:'a',to:'ordinary@uat.example'});assert.equal(sent[1].to,'ordinary@uat.example');
 fail=true;await assert.rejects(send({companyId:'a',verifyFirst:true}),e=>e.statusCode===502&&e.message==='SMTP test delivery failed');
});
