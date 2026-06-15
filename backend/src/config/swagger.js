const path = require("path");
const swaggerJsdoc = require("swagger-jsdoc");

const swaggerSpec = swaggerJsdoc({
  definition: {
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
    components: {
      securitySchemes: {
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
  },
  apis: [path.join(__dirname, "../docs/*.js")],
});

module.exports = swaggerSpec;
