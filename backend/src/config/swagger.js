const apiDocs = require("../docs/api.docs");
const { version } = require("../../package.json");

const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "Zensoft POS Backend API",
    version,
    description: [
      "Complete OpenAPI documentation for the Zensoft POS backend.",
      "Mounted business API operations use the HttpOnly JWT cookie or legacy JWT bearer authentication unless security is explicitly empty. The remote scanner submission uses a session token in its request body, not JWT.",
      "Product, customer, supplier, biller, warehouse, brand and sub-category image inputs support company-scoped Cloudinary file uploads and secure external HTTP/HTTPS URL imports; Base64 image payloads are rejected for these entities.",
      "Operation descriptions and x-route-access show route middleware permission requirements; allOf is AND, each anyOf group is OR, and conditional lists request-dependent gates. Controller-level, tenant, entitlement and state restrictions still apply.",
      "RBAC release reference (12 December 2026): 395 assignable permission keys, 443 documented operations, eleven opt-in role presets and 79 migrations in source.",
      "Platform and company identity are separate. Explicit role grants, session validity, tenant scope, ownership and business state determine access; frontend guards are not a substitute for server authorization.",
      "Audit history, configuration and pruning use independent grants. Messaging uses explicit master/action grants; shared notices may be privately dismissed without changing the shared record.",
      "Selected acceptance: 340 missing-company checks, 58 role-action requests, 72 template API probes, eight browser presets and 280 isolated performance reads passed. Static predicate comparisons (385,506 across both branches) are not HTTP transaction tests. Exhaustive action permutations, hardware, live integrations and production capacity are not certified.",
      "Profile edits and attendance passkey registration/punch require explicit grants; own password changes and passkey revocation remain self-service. Company currency changes require financial settings update rights.",
      "Notifications use explicit master/category/action grants and relevant business rights; private account-security notices remain read-only. See docs/API_DOCUMENTATION.md in the repository for the complete source-derived permission catalog, exact preset grants and verification scope.",
    ].join(" "),
  },
  servers: [
    {
      url: "https://point-of-sale-system-edrw.onrender.com/api",
      description: "Render Production Server",
    },
    {
      url: "http://localhost:5000/api",
      description: "Local Development Server",
    },
  ],
  tags: apiDocs.tags || [],
  components: {
    ...(apiDocs.components || {}),
    securitySchemes: {
      ...((apiDocs.components && apiDocs.components.securitySchemes) || {}),
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: process.env.AUTH_COOKIE_NAME || "zensoft_pos_token",
      },
    },
  },
  security: [
    {
      cookieAuth: [],
    },
    {
      bearerAuth: [],
    },
  ],
  paths: apiDocs.paths || {},
  "x-documentation-audit": apiDocs["x-documentation-audit"] || undefined,
};

module.exports = swaggerSpec;
