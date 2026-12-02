import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { encodeBase64Url, decodeBase64Url, toBrowserOptions, serializeAttendanceCredential,
  supportsAttendancePasskeys, requestAttendanceCredential } from "../../frontend/src/utils/attendanceWebAuthn.js";
const bytes = Uint8Array.of(255, 0, 128, 251);
const encoded = "_wCA-w";
const registration = { challenge: encoded, user: { id: encoded, name: "qa@example.test" },
  authenticatorSelection: { userVerification: "required", authenticatorAttachment: "platform" },
  excludeCredentials: [{ id: encoded, type: "public-key" }], extensions: { credProps: true } };
const assertion = { challenge: encoded, rpId: "example.test", userVerification: "required", allowCredentials: [{ id: encoded, type: "public-key" }] };
const response = { id: encoded, rawId: bytes.buffer, type: "public-key", response: { clientDataJSON: bytes.buffer,
  attestationObject: bytes.buffer, getTransports: () => ["internal"], authenticatorData: bytes.buffer, signature: bytes.buffer, userHandle: null } };
const fakeBrowser = { isSecureContext: true, PublicKeyCredential: class {}, navigator: { credentials: { create: async () => response, get: async () => response } } };

test("base64url round trip including binary and sliced views", () => {
  assert.equal(encodeBase64Url(bytes), encoded);
  assert.deepEqual(decodeBase64Url(encoded), bytes);
  assert.equal(encodeBase64Url(bytes.subarray(1,3)), "AIA");
});
test("malformed and noncanonical base64url rejected", () => {
  for (const value of ["", "a", "AB", "AA=", "a+b", null]) assert.throws(() => decodeBase64Url(value));
});
test("native registration parser receives unchanged options", () => {
  const result = {};
  const Native = { parseCreationOptionsFromJSON(value) { assert.equal(this, Native); assert.equal(value, registration); return result; } };
  assert.equal(toBrowserOptions(registration, true, Native), result);
});
test("fallback registration converts all binary fields without mutation", () => {
  const snapshot = structuredClone(registration);
  const result = toBrowserOptions(registration, true, {});
  assert.deepEqual(result.challenge, bytes); assert.deepEqual(result.user.id, bytes); assert.deepEqual(result.excludeCredentials[0].id, bytes);
  assert.deepEqual(registration, snapshot); assert.equal(result.authenticatorSelection.userVerification,"required");
});
test("native and fallback assertion retain RP, UV and allow-list", () => {
  const native = { parseRequestOptionsFromJSON: value => value };
  assert.equal(toBrowserOptions(assertion,false,native), assertion);
  const result = toBrowserOptions(assertion,false,{});
  assert.equal(result.rpId,"example.test"); assert.deepEqual(result.allowCredentials[0].id,bytes);
  assert.equal(result.userVerification,"required");
});
test("missing UV or allow-list fails closed", () => {
  assert.throws(() => toBrowserOptions({...assertion,userVerification:"preferred"},false,{}));
  assert.throws(() => toBrowserOptions({...assertion,allowCredentials:[]},false,{}));
  assert.throws(() => toBrowserOptions({...registration,authenticatorSelection:{}},true,{}));
  assert.throws(() => toBrowserOptions({...registration,extensions:{unknown:{}}},true,{}));
});
test("registration serializes only expected fields", () => {
  assert.deepEqual(serializeAttendanceCredential(response,true), { id:encoded,rawId:encoded,type:"public-key",clientExtensionResults:{},response:{clientDataJSON:encoded,attestationObject:encoded,transports:["internal"]} });
});
test("assertion supports optional user handle and rejects mismatched ID", () => {
  const result = serializeAttendanceCredential(response,false);
  assert.deepEqual(result.response,{clientDataJSON:encoded,authenticatorData:encoded,signature:encoded});
  assert.equal(serializeAttendanceCredential({...response,response:{...response.response,userHandle:bytes.buffer}},false).response.userHandle,encoded);
  assert.throws(() => serializeAttendanceCredential({...response,id:"AA"},false));
  assert.throws(() => serializeAttendanceCredential(null,false));
});
test("unsupported or insecure browser does not invoke credentials", async () => {
  assert.equal(supportsAttendancePasskeys(fakeBrowser),true);
  assert.equal(supportsAttendancePasskeys({...fakeBrowser,isSecureContext:false}),false);
  await assert.rejects(requestAttendanceCredential(assertion,false,undefined,{}));
});
test("native ceremony is started synchronously and receives cancellation signal", async () => {
  let called = false;
  const signal = new AbortController().signal;
  const browser = {...fakeBrowser,navigator:{credentials:{...fakeBrowser.navigator.credentials,get: async request => {
    called = true; assert.equal(request.signal,signal); assert.deepEqual(request.publicKey.challenge,bytes); return response;
  }}}};
  const result = requestAttendanceCredential(assertion,false,signal,browser);
  assert.equal(called,true); assert.equal((await result).id,encoded);
});
test("six self-service APIs use cookie client and never send employee identity or timestamps", () => {
  const source = readFileSync(new URL("../../frontend/src/services/attendanceSelfService.js",import.meta.url),"utf8");
  for (const path of ["/self/status","/register/options","/register/verify","/punch/options","/punch/verify","/self/revoke"]) assert.ok(source.includes(path));
  assert.match(source,/post\("\/punch\/options", \{ purpose \}, signal\)/);
  assert.doesNotMatch(source,/employeeId|companyId|workDate|localStorage|checkIn|checkOut|Authorization/);
  assert.match(source,/import api from "@\/lib\/api"/);
});
test("portal is lazy and protected, and retains existing admin route", () => {
  const app = readFileSync(new URL("../../frontend/src/App.jsx",import.meta.url),"utf8");
  assert.match(app,/const MyAttendance = lazyPage/);
  assert.ok(app.indexOf('<Route element={<ProtectedRoute />}>') < app.indexOf('path="/hrm/my-attendance"'));
  assert.match(app,/path="\/hrm\/attendance" element=\{withPermission\("hrm.attendance.manage", <Attendance/);
});
