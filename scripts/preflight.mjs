import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const requiredFiles = [
  "package.json",
  "frontend/src/App.jsx",
  "frontend/src/lib/api.js",
  "frontend/src/services/authService.js",
];

const warnings = [];
const errors = [];

const exists = (file) => fs.existsSync(path.join(root, file));

for (const file of requiredFiles) {
  if (!exists(file)) errors.push(`Missing required file: ${file}`);
}

if (exists(".env")) {
  const envText = fs.readFileSync(path.join(root, ".env"), "utf8");
  if (!/VITE_API_URL\s*=/.test(envText)) warnings.push("VITE_API_URL is not found in root .env");
}

if (!exists(".env.example")) {
  warnings.push(".env.example is missing. Keep safe example env values for deployment.");
}

const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const requiredDependencies = ["react", "react-router-dom", "axios", "vite"];
for (const dep of requiredDependencies) {
  if (!packageJson.dependencies?.[dep] && !packageJson.devDependencies?.[dep]) {
    errors.push(`Missing dependency: ${dep}`);
  }
}

if (exists("frontend/src/context/LanguageContext.jsx")) {
  const languageText = fs.readFileSync(path.join(root, "frontend/src/context/LanguageContext.jsx"), "utf8");
  if (/MutationObserver/.test(languageText)) {
    warnings.push("LanguageContext still contains MutationObserver based DOM translation. Prefer key-based t() translations.");
  }
}

if (exists("frontend/src/lib/api.js")) {
  const apiText = fs.readFileSync(path.join(root, "frontend/src/lib/api.js"), "utf8");
  if (!/401/.test(apiText)) warnings.push("API interceptor does not appear to handle 401 responses.");
}

console.log("Frontend preflight check");
console.log("========================");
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
