const SYSTEM_PAGES = ["security", "maintenance", "backup", "email"];
export const isScopedSettingsSection = (section, page) => ["financial", "general", "website", "app", "other"].includes(section) || (section === "system" && SYSTEM_PAGES.includes(page || "security"));
export const settingsSectionPermission = (section, action, page) => section === "system" && page === "email" ? `settings.email.${action}` : section === "system" && page === "backup" ? `settings.backup.${action}` : isScopedSettingsSection(section, page) ? `settings.${section}.${action}` : `settings.${action}`;
