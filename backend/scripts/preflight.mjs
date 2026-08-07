import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { getProductionSecurityReport } = require("../src/config/security.js");

const root = process.cwd();
const errors = [];
const warnings = [];

const exists = (file) => fs.existsSync(path.join(root, file));

const requiredFiles = [
  "package.json",
  "src/server.js",
  "src/app.js",
  "src/config/prisma.js",
  "src/config/security.js",
  "src/config/cloudinary.js",
  "src/utils/cloudinaryStorage.js",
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

const parseBoolean = (value, fallback = false) => {
  if (value === undefined || value === null || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(String(value).trim().toLowerCase());
};

const cloudinaryVariables = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];
const configuredCloudinaryVariables = cloudinaryVariables.filter(
  (name) => String(process.env[name] || "").trim()
);
const missingCloudinaryVariables = cloudinaryVariables.filter(
  (name) => !String(process.env[name] || "").trim()
);
const cloudinaryRequired = parseBoolean(process.env.CLOUDINARY_REQUIRED, false);

if (configuredCloudinaryVariables.length > 0 && missingCloudinaryVariables.length > 0) {
  errors.push(
    `Cloudinary configuration is incomplete. Missing: ${missingCloudinaryVariables.join(", ")}`
  );
} else if (cloudinaryRequired && missingCloudinaryVariables.length > 0) {
  errors.push(
    `Cloudinary is required but not configured. Missing: ${missingCloudinaryVariables.join(", ")}`
  );
} else if (missingCloudinaryVariables.length === cloudinaryVariables.length) {
  warnings.push(
    "Cloudinary is not configured in this shell. Image upload endpoints will reject uploads until the server credentials are available."
  );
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

const securityReport = getProductionSecurityReport();
errors.push(...securityReport.errors);
warnings.push(...securityReport.warnings);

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
