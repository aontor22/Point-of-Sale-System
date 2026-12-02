"use strict";
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { createPunchService } = require("../../src/modules/hrm/attendance-passkey-punch.service");
const origin = "https://attendance.example.test", rpID = "attendance.example.test";
const env = { NODE_ENV: "test", FRONTEND_URL: origin, ATTENDANCE_PASSKEY_ENABLED: "true", ATTENDANCE_PASSKEY_ORIGIN: origin, ATTENDANCE_PASSKEY_RP_ID: rpID };
const session = { id: "qa-user", companyId: "qa-company", employeeId: "qa-employee", authVersion: 0, roleType: "CASHIER" };
const workDate = "2026-12-02";
const shift = { id: "shift-a", companyId: session.companyId, name: "Morning", status: true, startTime: "09:00", endTime: "18:00", breakMinutes: 60,
  lateGraceMinutes: 30, earlyCheckInMinutes: 30, maxLateCheckInMinutes: 120, earlyExitGraceMinutes: 0, maxLateCheckOutMinutes: 120 };
const b64 = v => Buffer.from(v).toString("base64url");
function eq(a,b) { return a instanceof Date && b instanceof Date ? +a===+b : ArrayBuffer.isView(a)&&ArrayBuffer.isView(b) ? Buffer.from(a).equals(Buffer.from(b)) : a===b; }
function matches(row, where) {
  return Object.entries(where).every(([k,v])=> {
    if (v && typeof v === "object" && !(v instanceof Date) && !ArrayBuffer.isView(v)) return Object.entries(v).every(([op,val])=>({in:()=>val.some(x=>eq(row[k],x)),gt:()=>row[k]>val,lt:()=>row[k]<val,gte:()=>row[k]>=val,lte:()=>row[k]<=val,not:()=>!eq(row[k],val)}[op]?.()??false));
    return eq(row[k],v);
  });
}
function fixture({ webauthn, keyOverride = {}, envOverride = env, shiftOverride = {} } = {}) {
  let tick = new Date(`${workDate}T03:31:00Z`), serial = Promise.resolve(), nextId=0, failure=false;
  const account = {...session,status:"ACTIVE",company:{status:true},employee:{companyId:session.companyId,status:"ACTIVE"}};
  const employee = {id:session.employeeId,companyId:session.companyId,status:"ACTIVE",shift:{...shift,...shiftOverride}};
  let timezone="Asia/Dhaka";
  let keys = [{ id:"passkey-a", companyId:session.companyId,userId:session.id,employeeId:session.employeeId,credentialId:b64("test-key"),publicKey:Buffer.from([1,2,3]),signCount:0n,rpId:rpID,deviceType:"singleDevice",backedUp:false,transports:["internal"],revokedAt:null,...keyOverride }];
  let challenges=[], rows=[]; const calls=[], holidays=[], leaves=[];
  const db = {
    $queryRaw:async()=>[{id:"locked"}],
    user:{findFirst:async({where})=>matches(account,where)?account:null},
    employee:{findFirst:async({where})=>matches(employee,where)?employee:null},
    appSetting:{findMany:async()=>[{key:"timezone",value:JSON.stringify(timezone)}]},
    holiday:{findMany:async({where,take})=>holidays.filter(r=>matches(r,where)).slice(0,take)},
    leaveRequest:{findMany:async({where,take})=>leaves.filter(r=>matches(r,where)).slice(0,take)},
    attendancePasskey:{findMany:async({where,take})=>keys.filter(r=>matches(r,where)).slice(0,take),findFirst:async({where})=>structuredClone(keys.find(r=>matches(r,where))||null),updateMany:async({where,data})=>{const records=keys.filter(r=>matches(r,where));records.forEach(r=>Object.assign(r,data));return {count:records.length};}},
    attendancePasskeyChallenge:{findFirst:async({where})=>structuredClone(challenges.find(r=>matches(r,where))||null),count:async({where})=>challenges.filter(r=>matches(r,where)).length,deleteMany:async({where})=>{challenges=challenges.filter(r=>!matches(r,where));},create:async({data})=>{const r={id:`challenge-${++nextId}`,consumedAt:null,...data};challenges.push(r);return r;},updateMany:async({where,data})=>{const records=challenges.filter(r=>matches(r,where));records.forEach(r=>Object.assign(r,data));return {count:records.length};}},
    attendance:{findFirst:async({where})=>rows.find(r=>matches(r,where))||null,findMany:async({where,take})=>rows.filter(r=>matches(r,where)).slice(0,take),create:async({data})=>{if(failure)throw Object.assign(new Error("conflict"),{code:"P2002"}); const r={id:`attendance-${++nextId}`,...data};rows.push(r);return r;},update:async({where,data})=>{if(failure)throw Object.assign(new Error("conflict"),{code:"P2002"}); const r=rows.find(r=>matches(r,where));Object.assign(r,data);return r;}},
    $transaction:(fn,opts)=>{assert.equal(opts.isolationLevel,"Serializable");const result=serial.then(async()=>{const before=structuredClone({keys,challenges,rows});try{return await fn(db);}catch(e){({keys,challenges,rows}=before);throw e;}});serial=result.catch(()=>{});return result;}
  };
  const service=createPunchService({db,env:envOverride,clock:()=>new Date(tick),webauthn:webauthn||{
    generateAuthenticationOptions:async args=>{calls.push(["options",args]);return {challenge:b64(args.challenge),userVerification:args.userVerification,allowCredentials:args.allowCredentials};},
    verifyAuthenticationResponse:async args=>{calls.push(["verify",args]);const client=JSON.parse(Buffer.from(args.response.response.clientDataJSON,"base64url"));assert.equal(args.requireUserVerification,true);assert.equal(args.expectedOrigin,origin);assert.equal(args.expectedRPID,rpID);return {verified:args.expectedChallenge(client.challenge)&&client.origin===origin&&client.valid!==false,authenticationInfo:{newCounter:client.counter??args.credential.counter+1,credentialDeviceType:"singleDevice",credentialBackedUp:false}};}
  }});
  const options=(changes={})=>service.options({session,origin,purpose:"CHECK_IN",workDate,...changes});
  const response=(issued,changes={})=>({id:keys[0].credentialId,rawId:keys[0].credentialId,type:"public-key",response:{clientDataJSON:b64(JSON.stringify({type:"webauthn.get",challenge:issued.options.challenge,origin,crossOrigin:false,...changes})),authenticatorData:b64("data"),signature:b64("signature"),userHandle:createHash("sha256").update(JSON.stringify([session.companyId,session.id,session.employeeId])).digest("base64url")}});
  const verify=(issued,changes={})=>service.verify({session,origin,challengeId:issued.challengeId,response:response(issued),...changes});
  return {options,verify,response,calls,account,employee,db,holidays,leaves, setTime(value){tick=new Date(value);},get now(){return new Date(tick);},setTimezone(value){timezone=value;},setFailure(value){failure=value;},get rows(){return rows;},get challenges(){return challenges;},get keys(){return keys;}};
}
module.exports={fixture,session,origin,rpID,workDate};
