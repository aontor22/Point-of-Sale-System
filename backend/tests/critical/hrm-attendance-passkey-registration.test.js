"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createRegistrationService } = require("../../src/modules/hrm/attendance-passkey-registration.service");
const { digestAttendanceChallenge } = require("../../src/modules/hrm/attendance-passkey-foundation.service");
const origin = "https://attendance.example.test";
const env = { NODE_ENV: "test", FRONTEND_URL: origin, ATTENDANCE_PASSKEY_ENABLED: "true", ATTENDANCE_PASSKEY_ORIGIN: origin, ATTENDANCE_PASSKEY_RP_ID: "attendance.example.test" };
const session = { id: "user-a", companyId: "company-a", employeeId: "employee-a", authVersion: 0, roleType: "CASHIER" };
const now = new Date("2026-12-02T03:00:00Z");
const credentialId = Buffer.from("qa-credential").toString("base64url");
const encode = s => Buffer.from(s).toString("base64url");
function matches(row, where) {
  return Object.entries(where).every(([k,v]) => {
    if (v && typeof v === "object" && !(v instanceof Date)) return Object.entries(v).every(([op,val]) => op === "gt" ? row[k] > val : op === "lte" ? row[k] <= val : false);
    return row[k] === v;
  });
}
function fixture(overrides = {}) {
  let tick = now, account = { ...session, email: "qa@example.test", fullName: "QA", password: "hash", status: "ACTIVE", company: { status: true }, employee: { companyId: session.companyId, status: "ACTIVE" } };
  let challenges = [], credentials = [], serial = Promise.resolve();
  let calls = [], nextId = 0, rejectCreate = false;
  const db = {
    $queryRaw: async () => [{ id: session.id }],
    user: { findFirst: async ({where}) => matches(account, where) ? account : null },
    attendancePasskey: {
      findMany: async ({where,take}) => credentials.filter(r=>matches(r,where)).slice(0,take),
      count: async ({where}) => credentials.filter(r=>matches(r,where)).length,
      create: async ({data,select}) => { if (rejectCreate || credentials.some(c=>c.credentialId === data.credentialId)) throw Object.assign(new Error("conflict"), {code:"P2002"}); const row = {id:`key-${++nextId}`,revokedAt:null,...data}; credentials.push(row); return Object.fromEntries(Object.keys(select).map(k=>[k,row[k]])); },
    },
    attendancePasskeyChallenge: {
      findFirst: async ({where}) => challenges.find(r=>matches(r,where)) || null,
      count: async ({where}) => challenges.filter(r=>matches(r,where)).length,
      deleteMany: async ({where}) => { challenges = challenges.filter(r=>!matches(r,where)); },
      create: async ({data}) => { const row = {id:`challenge-${++nextId}`,consumedAt:null,...data}; challenges.push(row); return row; },
      updateMany: async ({where,data}) => { const rows = challenges.filter(r=>matches(r,where)); rows.forEach(r=>Object.assign(r,data)); return {count:rows.length}; },
    },
    $transaction: (fn, opts) => {
      assert.equal(opts.isolationLevel,"Serializable");
      const result = serial.then(async()=>{ const before = structuredClone({challenges,credentials}); try{return await fn(db);}catch(e){({challenges,credentials}=before);throw e;} });
      serial = result.catch(()=>{}); return result;
    },
  };
  const webauthn = overrides.webauthn || {
    generateRegistrationOptions: async args => {calls.push(["options", args]); return {challenge:Buffer.from(args.challenge).toString("base64url"), authenticatorSelection: args.authenticatorSelection};},
    verifyRegistrationResponse: async args => {
      calls.push(["verify",args]); const data = JSON.parse(Buffer.from(args.response.response.clientDataJSON,"base64url"));
      assert.equal(args.requireUserVerification,true); assert.equal(args.expectedOrigin,origin); assert.equal(args.expectedRPID,env.ATTENDANCE_PASSKEY_RP_ID);
      return {verified: args.expectedChallenge(data.challenge) && data.origin === origin, registrationInfo:{credential:{id:args.response.id,publicKey:Uint8Array.of(1,2,3),counter:0},credentialDeviceType:"singleDevice",credentialBackedUp:false}};
    },
  };
  const service = createRegistrationService({db,webauthn,comparePassword:async(p,h)=>p==="correct"&&h==="hash",env:overrides.env||env,clock:()=>new Date(tick)});
  const options = (change={}) => service.options({session,origin,password:"correct",...change});
  const response = (issued, change={}) => ({id:credentialId,rawId:credentialId,type:"public-key",response:{clientDataJSON:encode(JSON.stringify({type:"webauthn.create",challenge:issued.options.challenge,origin,crossOrigin:false,...change})),attestationObject:encode("fixture"),transports:["internal","unknown","internal"]}});
  const verify = (issued, change={}) => service.verify({session,origin,challengeId:issued.challengeId,response:response(issued),...change});
  return {options,response,verify,calls,get challenges(){return challenges;},get credentials(){return credentials;},account,advance(ms){tick=new Date(tick.getTime()+ms);},rejectCreate(){rejectCreate=true;}};
}
const denied = (fn,status) => assert.rejects(fn, e=>e.statusCode===status);
test("registration disabled by default and origin strictly enforced", async()=>{
  await denied(()=>fixture({env:{}}).options(),404);
  await denied(()=>fixture().options({origin:"https://other.example.test"}),403);
});
test("registration requires current password and linked active employee", async()=>{
  const f=fixture(); await denied(()=>f.options({password:"wrong"}),403); await denied(()=>f.options({session:{...session,employeeId:null}}),403); await denied(()=>f.options({session:{...session,roleType:"SUPER_ADMIN"}}),403); f.account.employee.status="INACTIVE"; await denied(()=>f.options(),403); assert.equal(f.challenges.length,0);
});
test("registration issues bounded platform options with digest-only storage", async()=>{
  const f=fixture(), a=await f.options(); const r=f.challenges[0], args=f.calls[0][1];
  assert.equal(r.challengeDigest,digestAttendanceChallenge(a.options.challenge)); assert.equal(r.challenge,undefined); assert.equal(r.purpose,"REGISTER"); assert.equal(r.expiresAt-r.createdAt,300000); assert.equal(args.authenticatorSelection.authenticatorAttachment,"platform"); assert.equal(args.authenticatorSelection.userVerification,"required"); assert.deepEqual(args.supportedAlgorithmIDs,[-7]); assert.equal(args.userID.length,32);
});
test("successful registration stores verified metadata and never returns key or counter",async()=>{
  const f=fixture(), a=await f.options(), result=await f.verify(a); assert.equal(f.credentials.length,1); assert.equal(f.challenges[0].consumedAt.getTime(),now.getTime()); assert.equal(f.credentials[0].signCount,0n); assert.deepEqual(f.credentials[0].transports,["internal"]); assert.deepEqual(Object.keys(result).sort(),["backedUp","createdAt","deviceType","id"]); await denied(()=>f.verify(a),409);
});
test("foreign or stale authentication context cannot consume registration challenge",async()=>{
  const f=fixture(), a=await f.options(); for(const change of [{companyId:"other"},{employeeId:"other"},{authVersion:1},{id:"other"}]) await denied(()=>f.verify(a,{session:{...session,...change}}),403); assert.equal(f.challenges[0].consumedAt,null); assert.equal(f.credentials.length,0);
});
test("expired and other-purpose challenges are rejected before crypto verification",async()=>{
  const f=fixture(), a=await f.options(); f.challenges[0].purpose="CHECK_IN"; await denied(()=>f.verify(a),409); f.challenges[0].purpose="REGISTER"; f.advance(300000); await denied(()=>f.verify(a),409); assert.equal(f.calls.filter(c=>c[0]==="verify").length,0);
});
test("wrong challenge, cross-origin and malformed registration response never persist",async()=>{
  const f=fixture(), a=await f.options(); for(const change of [{challenge:"bad"},{crossOrigin:true},{topOrigin:origin},{origin:"https://other.example.test"}]) await denied(()=>f.verify(a,{response:f.response(a,change)}),400); await denied(()=>f.verify(a,{response:{}}),400); assert.equal(f.credentials.length,0); assert.equal(f.challenges[0].consumedAt,null);
});
test("concurrent verification consumes one challenge exactly once in transaction model",async()=>{
  const f=fixture(), a=await f.options(); const results=await Promise.allSettled([f.verify(a),f.verify(a)]); assert.equal(results.filter(r=>r.status==="fulfilled").length,1); assert.equal(results.find(r=>r.status==="rejected").reason.statusCode,409); assert.equal(f.credentials.length,1);
});
test("credential insert failure rolls back challenge consumption in transaction model",async()=>{
  const f=fixture(), a=await f.options(); f.rejectCreate(); await denied(()=>f.verify(a),409); assert.equal(f.challenges[0].consumedAt,null); assert.equal(f.credentials.length,0);
});
test("issuance is bounded and expired registration challenges are cleaned",async()=>{
  const f=fixture(); for(let i=0;i<5;i++)await f.options(); await denied(()=>f.options(),429); f.advance(300000); await f.options(); assert.equal(f.challenges.length,1);
});
test("active credential cap prevents further registration",async()=>{
  const f=fixture(), a=await f.options(); for(let i=0;i<5;i++) f.credentials.push({companyId:session.companyId,userId:session.id,employeeId:session.employeeId,revokedAt:null,credentialId:`credential-${i}`}); await denied(()=>f.options(),409); await denied(()=>f.verify(a),409); assert.equal(f.challenges[0].consumedAt,null);
});
