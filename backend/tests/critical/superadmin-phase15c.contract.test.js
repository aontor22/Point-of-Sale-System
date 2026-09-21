const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const controller = () => read("backend/src/modules/superAdmin/superAdmin.controller.js");

test("company creation atomically provisions a login-ready tenant admin", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const createCompany = async"), source.indexOf("const updateCompany = async"));
  assert.match(block, /prisma\.\$transaction\(async \(tx\) =>/);
  assert.match(block, /tx\.company\.create/);
  assert.match(block, /provisionCompanyOwner/);
  assert.match(block, /generatePasswordWhenMissing: true/);
  assert.match(block, /Company and owner admin created successfully/);
  assert.doesNotMatch(block, /prisma\.company\.create/);
});

test("tenant Admin role receives company permissions but never Super Admin permissions", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const ensureCompanyAdminRole"), source.indexOf("const ensureOwnerEmailAvailable"));
  assert.match(block, /companyId_slug/);
  assert.match(block, /slug: "admin"/);
  assert.match(block, /rolePermission\.deleteMany/);
  assert.match(block, /startsWith: "superadmin\."/);
  assert.match(block, /key: "\*"/);
  assert.match(block, /rolePermission\.createMany/);
  assert.match(block, /Permission catalog is not initialized/);
});

test("owner credentials are policy-checked and passwords are only persisted as bcrypt hashes", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const provisionCompanyOwner"), source.indexOf("const mapCompanyProvisioningError"));
  assert.match(block, /getSecurityPolicy\(companyId, tx\)/);
  assert.match(block, /validatePasswordAgainstPolicy/);
  assert.match(block, /bcrypt\.hash\(plainPassword, 10\)/);
  assert.match(block, /password: hashedPassword/);
  assert.doesNotMatch(block, /password: plainPassword/);
});

test("generated temporary passwords contain all strong-password character classes", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const generateTemporaryPassword"), source.indexOf("const ensureCompanyAdminRole"));
  assert.match(block, /ABCDEFGHJKLMNPQRSTUVWXYZ/);
  assert.match(block, /abcdefghijkmnopqrstuvwxyz/);
  assert.match(block, /23456789/);
  assert.match(block, /!@#\$%\^&\*_-\+=/);
  assert.match(block, /randomBytes/);
});

test("owner email conflicts are mapped to a stable 409 response", () => {
  const source = controller();
  assert.match(source, /Owner email already belongs to an existing user/);
  assert.match(source, /error\?\.code !== "P2002"/);
  assert.match(source, /createHttpError\(409/);
  assert.match(source, /next\(mapCompanyProvisioningError\(error\)\)/);
});

test("company update can maintain, provision or reset the owner account transactionally", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const updateCompany = async"), source.indexOf("const deleteCompany = async"));
  assert.match(block, /getCompanyOwnerInput\(body\)/);
  assert.match(block, /findCompanyOwner/);
  assert.match(block, /existing\.ownerUserId/);
  assert.match(block, /generatePasswordWhenMissing: !existingOwner/);
  assert.match(block, /Owner full name and email are required because this company has no admin account/);
  assert.match(block, /prisma\.\$transaction/);
  assert.match(block, /temporaryPassword/);
});

test("company list and detail responses expose explicit owner account metadata", () => {
  const source = controller();
  const formatter = source.slice(source.indexOf("const formatCompanyForSuperAdmin"), source.indexOf("const getDeletedCompanyIds"));
  assert.match(source, /const COMPANY_OWNER_SELECT/);
  assert.match(source, /const COMPANY_WITH_OWNER_INCLUDE/);
  assert.match(formatter, /ownerEmail/);
  assert.match(formatter, /ownerUserNo/);
  assert.match(formatter, /ownerStatus/);
  assert.match(formatter, /ownerProvisioned/);
});

test("frontend company forms collect owner login details and securely show one-time credentials", () => {
  const companies = read("frontend/src/pages/superadmin/Companies.jsx");
  const modal = read("frontend/src/components/ui/superAdmin/Company/CompanyProvisioningModal.jsx");
  const service = read("frontend/src/services/superAdminService.js");

  assert.match(companies, /name: "ownerName"/);
  assert.match(companies, /name: "ownerEmail"/);
  assert.match(companies, /name: "ownerPassword"/);
  assert.match(companies, /CompanyProvisioningModal/);
  assert.match(companies, /provisioning\?\.temporaryPassword \|\| requestPayload\.ownerPassword/);
  assert.match(modal, /Save the temporary password now/);
  assert.match(modal, /Copy credentials/);
  assert.match(service, /createSuperAdminCompany[\s\S]*?return response\.data\.data;/);
});

test("shared dynamic forms prevent duplicate async submissions", () => {
  const source = read("frontend/src/components/common/DynamicFormModal.jsx");
  assert.match(source, /const \[submitting, setSubmitting\]/);
  assert.match(source, /if \(!onSubmit \|\| submitting\) return/);
  assert.match(source, /disabled=\{submitting\}/);
  assert.match(source, /submitting \? t\("Saving\.\.\."\)/);
});

test("OpenAPI documents owner provisioning, generated passwords and conflicts", () => {
  const docs = read("backend/src/docs/api.docs.js");
  const schema = docs.slice(docs.indexOf('"SuperAdminCompanyPayload"'), docs.indexOf('"SuperAdminDomainPayload"'));
  const routes = docs.slice(docs.indexOf('"/super-admin/companies"'), docs.indexOf('"/super-admin/subscriptions"'));
  assert.match(schema, /"ownerName"/);
  assert.match(schema, /"ownerEmail"/);
  assert.match(schema, /"ownerPassword"/);
  assert.match(schema, /"writeOnly": true/);
  assert.match(routes, /Atomically creates the tenant company/);
  assert.match(routes, /"409"/);
});

test("company owner metadata uses the tenant Admin account and preserves the real company email", () => {
  const source = controller();
  const includeBlock = source.slice(source.indexOf("const COMPANY_WITH_OWNER_INCLUDE"), source.indexOf("const normalizeOptionalText"));
  const formatter = source.slice(source.indexOf("const formatCompanyForSuperAdmin"), source.indexOf("const getDeletedCompanyIds"));
  const companies = read("frontend/src/pages/superadmin/Companies.jsx");

  assert.match(includeBlock, /where: \{ roleType: "ADMIN" \}/);
  assert.match(formatter, /companyEmail: company\.email \|\| ""/);
  assert.match(companies, /email: row\?\.companyEmail \|\| ""/);
});

test("ordinary company edits do not silently reactivate or re-provision an unchanged owner", () => {
  const source = controller();
  const ownerBlock = source.slice(source.indexOf("const provisionCompanyOwner"), source.indexOf("const mapCompanyProvisioningError"));
  const companies = read("frontend/src/pages/superadmin/Companies.jsx");

  assert.match(ownerBlock, /status: existingOwner\.status/);
  assert.match(companies, /const ownerChanged =/);
  assert.match(companies, /delete requestPayload\.ownerName/);
  assert.match(companies, /provisioning[\s\S]*?"Company updated successfully"/);
});

test("generated owner identifiers survive legacy gaps and password policies up to the configured maximum", () => {
  const source = controller();
  const passwordBlock = source.slice(source.indexOf("const generateTemporaryPassword"), source.indexOf("const ensureCompanyAdminRole"));
  const userNoBlock = source.slice(source.indexOf("const generateCompanyUserNo"), source.indexOf("const provisionCompanyOwner"));

  assert.match(passwordBlock, /, 128\)/);
  assert.match(userNoBlock, /findMany/);
  assert.match(userNoBlock, /\^USR-\(\\d\+\)\$/);
  assert.match(userNoBlock, /highestSequence \+ 1/);
  assert.doesNotMatch(userNoBlock, /count\(/);
});
