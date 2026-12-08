const SYSTEM_PAGES = ["security", "maintenance"];
export const isScopedSettingsSection = (section, page) => ["financial", "general", "website", "app", "other"].includes(section) || (section === "system" && SYSTEM_PAGES.includes(page || "security"));
export const settingsSectionPermission = (section, action, page) => isScopedSettingsSection(section, page) ? `settings.${section}.${action}` : `settings.${action}`;
