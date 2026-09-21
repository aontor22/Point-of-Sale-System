import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];
const notes = [];

const read = (relativePath) =>
  fs.readFileSync(path.join(root, relativePath), "utf8");
const exists = (relativePath) => fs.existsSync(path.join(root, relativePath));

const walk = (directory) => {
  const absolute = path.join(root, directory);
  if (!fs.existsSync(absolute)) return [];
  return fs.readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    const relative = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(relative) : [relative];
  });
};

const sourceFiles = [
  ...walk("frontend/src"),
  ...walk("backend/src"),
  ...walk("scripts"),
  ...walk("backend/scripts"),
].filter((file) => /\.(?:js|jsx|mjs|cjs|json|prisma|sql)$/i.test(file));

const conflictMarker = /^(?:<<<<<<<|=======|>>>>>>>)(?:\s|$)/m;
for (const file of sourceFiles) {
  const text = read(file);
  if (conflictMarker.test(text)) {
    errors.push(`Merge-conflict marker found in ${file}`);
  }
}
notes.push(`Conflict-marker scan checked ${sourceFiles.length} source/config files`);

const runtimeDdl = walk("backend/src").filter((file) => /\.js$/i.test(file)).filter((file) =>
  /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS/i.test(read(file))
);
if (runtimeDdl.length) {
  errors.push(
    `Runtime CREATE TABLE remains in backend source: ${runtimeDdl.join(", ")}. Schema changes must be migration-managed.`
  );
} else {
  notes.push("No runtime CREATE TABLE statements remain in backend application source");
}

const authService = read("frontend/src/services/authService.js");
if (/localStorage\.setItem\(\s*TOKEN_KEY/i.test(authService)) {
  errors.push("Frontend authService stores the authentication token in localStorage");
} else {
  notes.push("Authentication token is not persisted in frontend localStorage");
}

const envFiles = fs.readdirSync(root).filter((name) => /^\.env(?:\.|$)/.test(name));
const unsafeEnvFiles = envFiles.filter((name) => name !== ".env.example");
if (unsafeEnvFiles.length) {
  errors.push(`Environment files must not be included in releases: ${unsafeEnvFiles.join(", ")}`);
} else {
  notes.push("No real .env file is included in the release tree");
}

if (exists(".env.example")) {
  const envExample = read(".env.example");
  const exposedViteSecrets = [...envExample.matchAll(/^\s*(VITE_[A-Z0-9_]*(?:SECRET|PASSWORD|TOKEN|PRIVATE_KEY|API_KEY)[A-Z0-9_]*)\s*=/gim)]
    .map((match) => match[1]);
  if (exposedViteSecrets.length) {
    errors.push(`Secret-like variables use the public VITE_ prefix: ${exposedViteSecrets.join(", ")}`);
  } else {
    notes.push("No secret-like environment variable uses the public VITE_ prefix");
  }
}

const backendPackage = JSON.parse(read("backend/package.json"));
if (backendPackage.scripts?.prestart) {
  errors.push("backend/package.json must not run database migrations from prestart");
} else {
  notes.push("Backend start path does not run migrations before opening the HTTP port");
}

const serverSource = read("backend/src/server.js");
if (!/assertProductionSecurityConfig/.test(serverSource)) {
  errors.push("Backend server does not validate production security configuration at startup");
}
if (!/["']0\.0\.0\.0["']/.test(serverSource)) {
  errors.push("Backend server does not default to binding on 0.0.0.0");
}
if (!/SIGTERM/.test(serverSource) || !/\$disconnect/.test(serverSource)) {
  errors.push("Backend server does not implement graceful SIGTERM database shutdown");
} else {
  notes.push("Backend graceful shutdown and database disconnect are configured");
}

const appSource = read("backend/src/app.js");
if (/morgan\(\s*["']dev["']/.test(appSource)) {
  errors.push("Backend access logging still uses Morgan dev format with raw query strings");
}
if (!/safe-url/.test(appSource)) {
  errors.push("Backend access logging does not use a query-string-free URL token");
} else {
  notes.push("Hosted access logs omit URL query strings");
}

if (!exists("vercel.json")) {
  errors.push("vercel.json security headers are missing");
} else {
  const vercel = read("vercel.json");
  for (const header of [
    "X-Content-Type-Options",
    "X-Frame-Options",
    "Referrer-Policy",
    "Content-Security-Policy",
    "Strict-Transport-Security",
  ]) {
    if (!vercel.includes(header)) errors.push(`Vercel security header missing: ${header}`);
  }
  if (!/"rewrites"/.test(vercel) || !/"destination"\s*:\s*"\/index\.html"/.test(vercel)) {
    errors.push("Vercel SPA rewrite to /index.html is missing");
  }
  if (!/"buildCommand"\s*:\s*"npm run build"/.test(vercel)) {
    errors.push("Vercel build command is not pinned to npm run build");
  }
  if (!/"outputDirectory"\s*:\s*"dist"/.test(vercel)) {
    errors.push("Vercel output directory is not pinned to dist");
  }
  notes.push("Frontend deployment security headers, build command, output directory, and SPA rewrite are present");
}

console.log("Production security check");
console.log("=========================");
for (const note of notes) console.log(`✓ ${note}`);

if (errors.length) {
  console.error("\nSecurity checks failed");
  console.error("======================");
  for (const error of errors) console.error(`✗ ${error}`);
  process.exit(1);
}

console.log("\n✓ All production security checks passed.");
