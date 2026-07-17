"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  assertDownloadedImage,
  detectImageMimeType,
  downloadRemoteImage,
  isPublicIpAddress,
  normalizeRemoteImageUrl,
  resolvePublicAddress,
} = require("../../src/utils/remoteImage");

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64"
);

test("private, loopback, link-local and reserved addresses are blocked", () => {
  for (const address of [
    "127.0.0.1",
    "10.0.0.5",
    "172.16.1.2",
    "192.168.1.2",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "fc00::1",
    "fe80::1",
    "2001:db8::1",
    "::ffff:127.0.0.1",
  ]) {
    assert.equal(isPublicIpAddress(address), false, address);
  }

  assert.equal(isPublicIpAddress("8.8.8.8"), true);
  assert.equal(isPublicIpAddress("2606:4700:4700::1111"), true);
});

test("remote URL validation allows only public HTTP(S) style URLs", () => {
  assert.equal(
    normalizeRemoteImageUrl("https://images.example.org/photo.png#preview").toString(),
    "https://images.example.org/photo.png"
  );

  assert.throws(
    () => normalizeRemoteImageUrl("file:///etc/passwd"),
    (error) => error.code === "REMOTE_IMAGE_INVALID_PROTOCOL"
  );
  assert.throws(
    () => normalizeRemoteImageUrl("http://localhost/image.png"),
    (error) => error.code === "REMOTE_IMAGE_BLOCKED_HOST"
  );
  assert.throws(
    () => normalizeRemoteImageUrl("https://user:pass@example.org/image.png"),
    (error) => error.code === "REMOTE_IMAGE_URL_CREDENTIALS_NOT_ALLOWED"
  );
  assert.throws(
    () => normalizeRemoteImageUrl("https://example.org:8443/image.png"),
    (error) => error.code === "REMOTE_IMAGE_BLOCKED_PORT"
  );
});

test("DNS resolution rejects hosts with any private answer", async () => {
  await assert.rejects(
    resolvePublicAddress("images.example.org", async () => [
      { address: "8.8.8.8", family: 4 },
      { address: "127.0.0.1", family: 4 },
    ]),
    (error) => error.code === "REMOTE_IMAGE_PRIVATE_HOST"
  );

  const resolved = await resolvePublicAddress(
    "images.example.org",
    async () => [{ address: "8.8.8.8", family: 4 }]
  );
  assert.deepEqual(resolved, { address: "8.8.8.8", family: 4 });
});

test("downloaded content must have matching image MIME type and bytes", () => {
  assert.equal(detectImageMimeType(PNG_1X1), "image/png");
  assert.equal(
    assertDownloadedImage({
      buffer: PNG_1X1,
      contentType: "image/png; charset=binary",
    }),
    "image/png"
  );

  assert.throws(
    () =>
      assertDownloadedImage({
        buffer: PNG_1X1,
        contentType: "image/jpeg",
      }),
    (error) => error.code === "REMOTE_IMAGE_MIME_MISMATCH"
  );

  assert.throws(
    () =>
      assertDownloadedImage({
        buffer: Buffer.from("not-an-image"),
        contentType: "image/png",
      }),
    (error) => error.code === "REMOTE_IMAGE_INVALID_BYTES"
  );
});

test("remote downloader validates redirects and returns an in-memory file", async () => {
  const requestedHosts = [];
  const resolver = async () => [{ address: "8.8.8.8", family: 4 }];
  const requester = async ({ url }) => {
    requestedHosts.push(url.hostname);
    if (requestedHosts.length === 1) {
      return {
        redirect: "https://cdn.example.org/final.png",
        statusCode: 302,
      };
    }

    return {
      statusCode: 200,
      contentType: "image/png",
      buffer: PNG_1X1,
    };
  };

  const result = await downloadRemoteImage({
    imageUrl: "https://images.example.org/start.png",
    resolver,
    requester,
  });

  assert.deepEqual(requestedHosts, ["images.example.org", "cdn.example.org"]);
  assert.equal(result.file.mimetype, "image/png");
  assert.equal(result.file.buffer.equals(PNG_1X1), true);
  assert.equal(result.sourceUrl, "https://cdn.example.org/final.png");
});

test("redirects to local hosts are blocked before a second request", async () => {
  let requestCount = 0;

  await assert.rejects(
    downloadRemoteImage({
      imageUrl: "https://images.example.org/start.png",
      resolver: async () => [{ address: "8.8.8.8", family: 4 }],
      requester: async () => {
        requestCount += 1;
        return {
          redirect: "http://127.0.0.1/private.png",
          statusCode: 302,
        };
      },
    }),
    (error) => error.code === "REMOTE_IMAGE_PRIVATE_HOST"
  );

  assert.equal(requestCount, 1);
});
