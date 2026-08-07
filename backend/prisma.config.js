require("dotenv/config");

const { defineConfig } = require("prisma/config");

const datasourceUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;

if (!datasourceUrl) {
  throw new Error("DIRECT_URL or DATABASE_URL must be configured for Prisma CLI commands");
}

module.exports = defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.js",
  },
  datasource: {
    // Prisma CLI/migrations prefer the direct database connection when available.
    // Runtime Prisma Client continues to use DATABASE_URL in src/config/prisma.js.
    url: datasourceUrl,
  },
});
