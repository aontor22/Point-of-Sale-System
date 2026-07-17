"use strict";

const dns = require("node:dns").promises;
const http = require("node:http");
const https = require("node:https");
const net = require("node:net");
const path = require("node:path");

const DEFAULT_REMOTE_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_REDIRECTS = 3;
const DEFAULT_MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const BLOCKED_HOST_SUFFIXES = Object.freeze([
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home",
  ".test",
  ".invalid",
  ".example",
]);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/bmp",
  "image/svg+xml",
  "image/x-icon",
  "image/vnd.microsoft.icon",
]);

const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const createRemoteImageError = (message, code, statusCode = 400) => {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
};

const normalizeHostname = (hostname) =>
  String(hostname || "")
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "");

const isBlockedHostname = (hostname) => {
  const normalized = normalizeHostname(hostname);
  if (!normalized) return true;
  if (normalized === "localhost") return true;

  return BLOCKED_HOST_SUFFIXES.some(
    (suffix) => normalized === suffix.slice(1) || normalized.endsWith(suffix)
  );
};

const parseIpv4 = (address) => {
  const parts = String(address || "").split(".");
  if (parts.length !== 4) return null;

  const numbers = parts.map((part) => {
    if (!/^\d{1,3}$/.test(part)) return NaN;
    const value = Number(part);
    return value >= 0 && value <= 255 ? value : NaN;
  });

  return numbers.every(Number.isFinite) ? numbers : null;
};

const isPublicIpv4 = (address) => {
  const parts = parseIpv4(address);
  if (!parts) return false;

  const [a, b] = parts;

  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;

  // IETF protocol assignments and documentation ranges.
  if (a === 192 && b === 0) return false;
  if (a === 192 && b === 0 && parts[2] === 2) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 198 && b === 51 && parts[2] === 100) return false;
  if (a === 203 && b === 0 && parts[2] === 113) return false;

  // Multicast, reserved and broadcast space.
  if (a >= 224) return false;

  return true;
};

const parseIpv6ToBigInt = (rawAddress) => {
  let address = String(rawAddress || "")
    .trim()
    .toLowerCase()
    .split("%")[0];

  if (!address || address.split("::").length > 2) return null;

  if (address.includes(".")) {
    const lastColon = address.lastIndexOf(":");
    const ipv4 = parseIpv4(address.slice(lastColon + 1));
    if (!ipv4) return null;

    const high = ((ipv4[0] << 8) | ipv4[1]).toString(16);
    const low = ((ipv4[2] << 8) | ipv4[3]).toString(16);
    address = `${address.slice(0, lastColon)}:${high}:${low}`;
  }

  const [leftRaw, rightRaw = ""] = address.split("::");
  const left = leftRaw ? leftRaw.split(":") : [];
  const right = rightRaw ? rightRaw.split(":") : [];
  const missing = 8 - left.length - right.length;

  if (missing < 0 || (!address.includes("::") && missing !== 0)) return null;

  const groups = [
    ...left,
    ...Array(address.includes("::") ? missing : 0).fill("0"),
    ...right,
  ];

  if (groups.length !== 8) return null;
  if (groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null;

  return groups.reduce(
    (value, group) => (value << 16n) + BigInt(Number.parseInt(group, 16)),
    0n
  );
};

const isIpv6InCidr = (addressValue, networkValue, prefixLength) => {
  const shift = 128n - BigInt(prefixLength);
  return addressValue >> shift === networkValue >> shift;
};

const isPublicIpv6 = (address) => {
  const value = parseIpv6ToBigInt(address);
  if (value === null) return false;

  const mappedPrefix = parseIpv6ToBigInt("::ffff:0:0");
  if (isIpv6InCidr(value, mappedPrefix, 96)) {
    const ipv4Value = Number(value & 0xffffffffn);
    return isPublicIpv4(
      [24, 16, 8, 0]
        .map((shift) => String((ipv4Value >>> shift) & 255))
        .join(".")
    );
  }

  // Only globally routable unicast addresses (2000::/3) are allowed.
  const globalUnicast = parseIpv6ToBigInt("2000::");
  if (!isIpv6InCidr(value, globalUnicast, 3)) return false;

  // Documentation range.
  const documentation = parseIpv6ToBigInt("2001:db8::");
  if (isIpv6InCidr(value, documentation, 32)) return false;

  return true;
};

const isPublicIpAddress = (address) => {
  const version = net.isIP(normalizeHostname(address));
  if (version === 4) return isPublicIpv4(address);
  if (version === 6) return isPublicIpv6(address);
  return false;
};

const normalizeRemoteImageUrl = (value) => {
  let url;
  try {
    url = new URL(String(value || "").trim());
  } catch (_error) {
    throw createRemoteImageError(
      "Image URL is invalid",
      "REMOTE_IMAGE_INVALID_URL"
    );
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw createRemoteImageError(
      "Only HTTP and HTTPS image URLs are supported",
      "REMOTE_IMAGE_INVALID_PROTOCOL"
    );
  }

  if (url.username || url.password) {
    throw createRemoteImageError(
      "Image URLs containing credentials are not allowed",
      "REMOTE_IMAGE_URL_CREDENTIALS_NOT_ALLOWED"
    );
  }

  const hostname = normalizeHostname(url.hostname);
  if (isBlockedHostname(hostname)) {
    throw createRemoteImageError(
      "This image URL host is not allowed",
      "REMOTE_IMAGE_BLOCKED_HOST"
    );
  }

  const defaultPort = url.protocol === "https:" ? "443" : "80";
  if (url.port && url.port !== defaultPort) {
    throw createRemoteImageError(
      "Image URLs must use the standard HTTP or HTTPS port",
      "REMOTE_IMAGE_BLOCKED_PORT"
    );
  }

  url.hash = "";
  return url;
};

const isRemoteHttpImageUrl = (value) => {
  try {
    const url = new URL(String(value || "").trim());
    return ["http:", "https:"].includes(url.protocol);
  } catch (_error) {
    return false;
  }
};

const resolvePublicAddress = async (hostname, resolver = dns.lookup) => {
  const normalized = normalizeHostname(hostname);

  if (net.isIP(normalized)) {
    if (!isPublicIpAddress(normalized)) {
      throw createRemoteImageError(
        "Private, local or reserved image hosts are not allowed",
        "REMOTE_IMAGE_PRIVATE_HOST"
      );
    }

    return {
      address: normalized,
      family: net.isIP(normalized),
    };
  }

  let addresses;
  try {
    addresses = await resolver(normalized, { all: true, verbatim: true });
  } catch (_error) {
    throw createRemoteImageError(
      "Image URL host could not be resolved",
      "REMOTE_IMAGE_DNS_FAILED",
      502
    );
  }

  if (!Array.isArray(addresses) || !addresses.length) {
    throw createRemoteImageError(
      "Image URL host did not resolve to an address",
      "REMOTE_IMAGE_DNS_EMPTY",
      502
    );
  }

  const normalizedAddresses = addresses.map((item) => ({
    address: normalizeHostname(item.address),
    family: Number(item.family || net.isIP(item.address)),
  }));

  if (
    normalizedAddresses.some(
      (item) => ![4, 6].includes(item.family) || !isPublicIpAddress(item.address)
    )
  ) {
    throw createRemoteImageError(
      "Private, local or reserved image hosts are not allowed",
      "REMOTE_IMAGE_PRIVATE_HOST"
    );
  }

  return normalizedAddresses[0];
};

const normalizeMimeType = (value) => {
  const normalized = String(value || "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  if (normalized === "image/jpg") return "image/jpeg";
  if (normalized === "image/x-png") return "image/png";
  if (normalized === "image/ico") return "image/x-icon";
  return normalized;
};

const detectImageMimeType = (buffer) => {
  if (!Buffer.isBuffer(buffer) || !buffer.length) return null;

  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    )
  ) {
    return "image/png";
  }

  const firstSix = buffer.subarray(0, 6).toString("ascii");
  if (firstSix === "GIF87a" || firstSix === "GIF89a") return "image/gif";

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  if (buffer.length >= 2 && buffer.subarray(0, 2).toString("ascii") === "BM") {
    return "image/bmp";
  }

  if (
    buffer.length >= 4 &&
    buffer[0] === 0x00 &&
    buffer[1] === 0x00 &&
    buffer[2] === 0x01 &&
    buffer[3] === 0x00
  ) {
    return "image/x-icon";
  }

  if (
    buffer.length >= 16 &&
    buffer.subarray(4, 8).toString("ascii") === "ftyp" &&
    /avif|avis/.test(buffer.subarray(8, 32).toString("ascii"))
  ) {
    return "image/avif";
  }

  const textPrefix = buffer.subarray(0, Math.min(buffer.length, 2048)).toString("utf8");
  if (/^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[^]*?-->\s*)*<svg(?:\s|>)/i.test(textPrefix)) {
    return "image/svg+xml";
  }

  return null;
};

const assertDownloadedImage = ({ buffer, contentType }) => {
  const declaredMime = normalizeMimeType(contentType);
  if (!ALLOWED_IMAGE_MIME_TYPES.has(declaredMime)) {
    throw createRemoteImageError(
      "Remote URL did not return a supported image content type",
      "REMOTE_IMAGE_INVALID_CONTENT_TYPE",
      422
    );
  }

  const detectedMime = detectImageMimeType(buffer);
  if (!detectedMime) {
    throw createRemoteImageError(
      "Remote URL content is not a recognized image",
      "REMOTE_IMAGE_INVALID_BYTES",
      422
    );
  }

  const iconTypes = new Set(["image/x-icon", "image/vnd.microsoft.icon"]);
  const compatible =
    declaredMime === detectedMime ||
    (iconTypes.has(declaredMime) && iconTypes.has(detectedMime));

  if (!compatible) {
    throw createRemoteImageError(
      "Remote image content type does not match its file data",
      "REMOTE_IMAGE_MIME_MISMATCH",
      422
    );
  }

  return detectedMime;
};

const getRemoteFileName = (url, mimetype) => {
  const extensionByMime = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
    "image/avif": ".avif",
    "image/bmp": ".bmp",
    "image/svg+xml": ".svg",
    "image/x-icon": ".ico",
  };

  let basename = "remote-image";
  try {
    basename = path.basename(decodeURIComponent(url.pathname || "")) || basename;
  } catch (_error) {
    basename = path.basename(url.pathname || "") || basename;
  }

  basename = basename.replace(/[^a-z0-9._-]+/gi, "-").slice(0, 120);
  if (!path.extname(basename)) {
    basename += extensionByMime[mimetype] || "";
  }

  return basename || `remote-image${extensionByMime[mimetype] || ""}`;
};

const requestRemoteUrlOnce = ({ url, address, family, timeoutMs, maxBytes }) =>
  new Promise((resolve, reject) => {
    const transport = url.protocol === "https:" ? https : http;
    let settled = false;

    const finishReject = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    const request = transport.request(
      url,
      {
        method: "GET",
        headers: {
          Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif,image/svg+xml,image/*;q=0.8",
          "User-Agent": "Zensoft-POS-Image-Importer/1.0",
        },
        lookup: (_hostname, options, callback) => {
          if (options?.all) {
            callback(null, [{ address, family }]);
            return;
          }
          callback(null, address, family);
        },
      },
      (response) => {
        const statusCode = Number(response.statusCode || 0);
        const location = response.headers.location;

        if ([301, 302, 303, 307, 308].includes(statusCode)) {
          response.resume();
          settled = true;
          resolve({ redirect: location || null, statusCode });
          return;
        }

        if (statusCode !== 200) {
          response.resume();
          finishReject(
            createRemoteImageError(
              `Remote image request failed with HTTP ${statusCode || "unknown"}`,
              "REMOTE_IMAGE_HTTP_ERROR",
              502
            )
          );
          return;
        }

        const contentLength = Number(response.headers["content-length"] || 0);
        if (contentLength && contentLength > maxBytes) {
          response.resume();
          finishReject(
            createRemoteImageError(
              "Remote image is larger than the allowed limit",
              "REMOTE_IMAGE_TOO_LARGE",
              413
            )
          );
          return;
        }

        const chunks = [];
        let bytes = 0;

        response.on("data", (chunk) => {
          bytes += chunk.length;
          if (bytes > maxBytes) {
            response.destroy(
              createRemoteImageError(
                "Remote image is larger than the allowed limit",
                "REMOTE_IMAGE_TOO_LARGE",
                413
              )
            );
            return;
          }
          chunks.push(chunk);
        });

        response.on("error", finishReject);
        response.on("end", () => {
          if (settled) return;
          settled = true;
          resolve({
            statusCode,
            contentType: response.headers["content-type"] || "",
            buffer: Buffer.concat(chunks),
          });
        });
      }
    );

    request.setTimeout(timeoutMs, () => {
      request.destroy(
        createRemoteImageError(
          "Remote image request timed out",
          "REMOTE_IMAGE_TIMEOUT",
          504
        )
      );
    });

    request.on("error", finishReject);
    request.end();
  });

const downloadRemoteImage = async ({
  imageUrl,
  resolver = dns.lookup,
  requester = requestRemoteUrlOnce,
  timeoutMs = toPositiveInt(
    process.env.CLOUDINARY_REMOTE_IMAGE_TIMEOUT_MS,
    DEFAULT_REMOTE_TIMEOUT_MS
  ),
  maxBytes = toPositiveInt(
    process.env.CLOUDINARY_MAX_IMAGE_BYTES,
    DEFAULT_MAX_IMAGE_BYTES
  ),
  maxRedirects = Math.min(
    toPositiveInt(
      process.env.CLOUDINARY_REMOTE_IMAGE_MAX_REDIRECTS,
      DEFAULT_MAX_REDIRECTS
    ),
    10
  ),
} = {}) => {
  let currentUrl = normalizeRemoteImageUrl(imageUrl);

  for (let redirectCount = 0; redirectCount <= maxRedirects; redirectCount += 1) {
    const resolved = await resolvePublicAddress(currentUrl.hostname, resolver);
    const response = await requester({
      url: currentUrl,
      address: resolved.address,
      family: resolved.family,
      timeoutMs,
      maxBytes,
    });

    if (response.redirect !== undefined) {
      if (!response.redirect) {
        throw createRemoteImageError(
          "Remote image redirect did not include a destination",
          "REMOTE_IMAGE_INVALID_REDIRECT",
          502
        );
      }

      if (redirectCount >= maxRedirects) {
        throw createRemoteImageError(
          "Remote image exceeded the redirect limit",
          "REMOTE_IMAGE_TOO_MANY_REDIRECTS",
          502
        );
      }

      currentUrl = normalizeRemoteImageUrl(
        new URL(response.redirect, currentUrl).toString()
      );
      continue;
    }

    const mimetype = assertDownloadedImage({
      buffer: response.buffer,
      contentType: response.contentType,
    });

    return {
      sourceUrl: currentUrl.toString(),
      file: {
        buffer: response.buffer,
        mimetype,
        originalname: getRemoteFileName(currentUrl, mimetype),
      },
      bytes: response.buffer.length,
    };
  }

  throw createRemoteImageError(
    "Remote image exceeded the redirect limit",
    "REMOTE_IMAGE_TOO_MANY_REDIRECTS",
    502
  );
};

module.exports = {
  ALLOWED_IMAGE_MIME_TYPES,
  assertDownloadedImage,
  detectImageMimeType,
  downloadRemoteImage,
  isBlockedHostname,
  isPublicIpAddress,
  isRemoteHttpImageUrl,
  normalizeRemoteImageUrl,
  requestRemoteUrlOnce,
  resolvePublicAddress,
};
