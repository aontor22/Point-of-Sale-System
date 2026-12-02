"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../../..");
const read = (relativePath) =>
  fs.readFileSync(path.join(root, relativePath), "utf8");

test("user, profile and employee controllers use managed Cloudinary lifecycle", () => {
  const expectations = [
    ["backend/src/modules/user/user.controller.js", "users", "avatar"],
    ["backend/src/modules/profile/profile.controller.js", "users", "avatar"],
    ["backend/src/modules/hrm/hrm.controller.js", "employees", "photo"],
  ];

  for (const [file, entity, field] of expectations) {
    const source = read(file);
    assert.match(source, /cloudinaryEntityImage/);
    assert.match(source, /persistWithManagedImage\s*\(/);
    assert.match(source, new RegExp(`entity:\\s*["']${entity}["']`));
    assert.match(source, new RegExp(`getUploadedFile\\(req, \\[\\s*["']${field}["']`));
  }
});

test("user, profile and employee routes accept in-memory image files", () => {
  const expectations = [
    ["backend/src/modules/user/user.routes.js", "userAvatarUpload"],
    ["backend/src/modules/profile/profile.routes.js", "profileAvatarUpload"],
    ["backend/src/modules/hrm/hrm.routes.js", "employeePhotoUpload"],
  ];

  for (const [file, middleware] of expectations) {
    const source = read(file);
    assert.match(source, /imageUpload\.middleware/);
    assert.match(source, new RegExp(middleware));
  }
});

test("frontend user, profile and employee services send multipart files", () => {
  const expectations = [
    ["frontend/src/services/userService.js", "avatarFile", "avatar"],
    ["frontend/src/services/profileService.js", "avatarFile", "avatar"],
    ["frontend/src/services/hrmService.js", "photoFile", "photo"],
  ];

  for (const [file, fileKey, uploadField] of expectations) {
    const source = read(file);
    assert.match(source, /new FormData\(\)/);
    assert.match(source, new RegExp(fileKey));
    assert.match(source, new RegExp(`append\\(["']${uploadField}["']`));
  }
});

test("new user and employee image selection no longer stores base64 payloads", () => {
  for (const file of [
    "frontend/src/pages/userManagement/Users.jsx",
    "frontend/src/pages/profile/Profile.jsx",
    "frontend/src/components/ui/employee/EmployeePhotoCard.jsx",
  ]) {
    const source = read(file);
    assert.doesNotMatch(source, /toDataURL\(/);
    assert.doesNotMatch(source, /readAsDataURL\(/);
  }
});

test("both maintenance migrations include user avatars and employee photos", () => {
  for (const file of [
    "backend/scripts/migrate-base64-images-to-cloudinary.js",
    "backend/scripts/migrate-external-image-urls-to-cloudinary.js",
  ]) {
    const source = read(file);
    assert.match(source, /delegate:\s*["']user["'][\s\S]*field:\s*["']avatar["']/);
    assert.match(source, /delegate:\s*["']employee["'][\s\S]*field:\s*["']photo["']/);
  }
});
