const apiDocs = require("../docs/api.docs");
const { version } = require("../../package.json");

const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "Zensoft POS Backend API",
    version,
    description: [
      "Complete OpenAPI documentation for the Zensoft POS backend.",
      "All business endpoints are mounted below /api and accept the HttpOnly JWT cookie or legacy JWT bearer authentication unless an operation explicitly declares security: [].",
      "Product, customer, supplier, biller, warehouse, brand and sub-category image inputs support company-scoped Cloudinary file uploads and secure external HTTP/HTTPS URL imports; Base64 image payloads are rejected for these entities.",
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
        name: "zensoft_pos_token",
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
