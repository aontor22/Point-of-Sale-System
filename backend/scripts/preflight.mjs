import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];
const warnings = [];

const exists = (file) => fs.existsSync(path.join(root, file));

const requiredFiles = [
  "package.json",
  "src/server.js",
  "src/app.js",
  "src/config/prisma.js",
  "prisma/schema.prisma",
];

for (const file of requiredFiles) {
  if (!exists(file)) errors.push(`Missing required file: ${file}`);
}

if (!process.env.DATABASE_URL) {
  warnings.push("DATABASE_URL is not set in this shell. Prisma commands may fail unless .env provides it.");
}

if (!process.env.JWT_SECRET) {
  warnings.push("JWT_SECRET is not set in this shell. Production login/session security requires it.");
}

if (exists("prisma/schema.prisma")) {
  const schema = fs.readFileSync(path.join(root, "prisma/schema.prisma"), "utf8");
  ["User", "Product", "Sale", "AppSetting"].forEach((model) => {
    if (!new RegExp(`model\\s+${model}\\s+{`).test(schema)) {
      warnings.push(`Prisma model not found: ${model}`);
    }
  });
}

const routesIndex = exists("src/routes/index.js")
  ? fs.readFileSync(path.join(root, "src/routes/index.js"), "utf8")
  : "";

["/auth", "/products", "/pos", "/settings", "/health"].forEach((route) => {
  if (!routesIndex.includes(route)) warnings.push(`Route not found in src/routes/index.js: ${route}`);
});

console.log("Backend preflight check");
console.log("=======================");
if (warnings.length) {
  console.log("\nWarnings:");
  warnings.forEach((warning) => console.log(`- ${warning}`));
}
if (errors.length) {
  console.error("\nErrors:");
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

console.log("\nPreflight passed.");
