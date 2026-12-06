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
