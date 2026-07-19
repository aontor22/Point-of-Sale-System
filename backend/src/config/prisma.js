const { PrismaClient } = require("@prisma/client");
const { Pool } = require("pg");
const { PrismaPg } = require("@prisma/adapter-pg");

const connectionString = process.env.DATABASE_URL;

const positiveInteger = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

if (!connectionString) {
  throw new Error("DATABASE_URL is missing in .env file");
}

const pool = new Pool({
  connectionString,
  max: positiveInteger(process.env.DATABASE_POOL_MAX, 5),
  connectionTimeoutMillis: positiveInteger(
    process.env.DATABASE_CONNECTION_TIMEOUT_MS,
    10000
  ),
  query_timeout: positiveInteger(process.env.DATABASE_QUERY_TIMEOUT_MS, 20000),
  idleTimeoutMillis: positiveInteger(process.env.DATABASE_IDLE_TIMEOUT_MS, 30000),
});
const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({ adapter });

module.exports = prisma;
