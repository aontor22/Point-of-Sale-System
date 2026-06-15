const apiDocs = require("../docs/api.docs");

const swaggerSpec = {
  openapi: "3.0.0",
  info: {
    title: "Zensoft POS Backend API",
    version: "1.0.0",
    description: "API documentation for Zensoft POS backend",
  },
  servers: [
    {
      url: "https://point-of-sale-system-production.up.railway.app/api",
      description: "Railway Production Server",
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
    },
  },
  security: [
    {
      bearerAuth: [],
    },
  ],
  paths: apiDocs.paths || {},
};

module.exports = swaggerSpec;
