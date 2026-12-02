// Only convert WebAuthn JSON/BufferSource fields. All cryptographic verification
// and attendance authorization remain on the server.
export function decodeBase64Url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) {
    throw new Error("Invalid passkey options. Refresh and try again.");
  }
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")), c => c.charCodeAt(0));
  if (encodeBase64Url(bytes) !== value) throw new Error("Invalid passkey options.");
  return bytes;
}

export function encodeBase64Url(value) {
  const bytes = value instanceof ArrayBuffer ? new Uint8Array(value) : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function supportsAttendancePasskeys(browser = globalThis) {
  return browser.isSecureContext === true && typeof browser.PublicKeyCredential === "function" &&
    typeof browser.navigator?.credentials?.create === "function" && typeof browser.navigator?.credentials?.get === "function";
}

export function toBrowserOptions(options, registration, credentialClass = globalThis.PublicKeyCredential) {
  if (!options || (registration ? options.authenticatorSelection?.userVerification : options.userVerification) !== "required") {
    throw new Error("Secure device verification options are unavailable.");
  }
  if (!registration && (!Array.isArray(options.allowCredentials) || options.allowCredentials.length === 0)) {
    throw new Error("No registered passkey is available.");
  }
  const parser = registration ? credentialClass?.parseCreationOptionsFromJSON : credentialClass?.parseRequestOptionsFromJSON;
  if (typeof parser === "function") return parser.call(credentialClass, options);
  // Fallback for older mobile browsers, limited to the server's current options.
  const descriptors = values => values.map(value => ({ ...value, id: decodeBase64Url(value.id) }));
  const converted = { ...options, challenge: decodeBase64Url(options.challenge) };
  if (registration) {
    converted.user = { ...options.user, id: decodeBase64Url(options.user.id) };
    if (options.excludeCredentials) converted.excludeCredentials = descriptors(options.excludeCredentials);
  } else {
    converted.allowCredentials = descriptors(options.allowCredentials);
  }
  // Current server only uses scalar extension inputs (e.g. credProps).
  if (Object.values(options.extensions || {}).some(value => typeof value !== "boolean")) {
    throw new Error("Update your browser to use these passkey options.");
  }
  return converted;
}

export function serializeAttendanceCredential(credential, registration) {
  if (!credential || credential.type !== "public-key" || !credential.response) throw new Error("Device verification did not return a passkey.");
  const rawId = encodeBase64Url(credential.rawId);
  if (rawId !== credential.id) throw new Error("Invalid passkey returned by device.");
  const r = credential.response;
  const response = { clientDataJSON: encodeBase64Url(r.clientDataJSON) };
  if (registration) {
    response.attestationObject = encodeBase64Url(r.attestationObject);
    response.transports = typeof r.getTransports === "function" ? r.getTransports() : [];
  } else {
    response.authenticatorData = encodeBase64Url(r.authenticatorData);
    response.signature = encodeBase64Url(r.signature);
    if (r.userHandle != null) response.userHandle = encodeBase64Url(r.userHandle);
  }
  return { id: rawId, rawId, type: "public-key", clientExtensionResults: {}, response };
}

export async function requestAttendanceCredential(options, registration, signal, browser = globalThis) {
  if (!supportsAttendancePasskeys(browser)) throw new Error("Use a supported browser over HTTPS to verify your device.");
  const publicKey = toBrowserOptions(options, registration, browser.PublicKeyCredential);
  // Call immediately in a click handler, without awaiting an API request first.
  const credential = await browser.navigator.credentials[registration ? "create" : "get"]({ publicKey, signal });
  return serializeAttendanceCredential(credential, registration);
}
