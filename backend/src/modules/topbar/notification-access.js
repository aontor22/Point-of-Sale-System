"use strict";
const { hasPermission } = require("../../middleware/permission.middleware");
const categories = require("./notification-categories.json");
const master = user => hasPermission(user, "notifications.view");
const allowedCategory = (user, category, subscription) => master(user) && Object.hasOwn(categories, category) &&
  hasPermission(user, `notifications.${category}.view`) && categories[category].requires.every(key => hasPermission(user,key)) &&
  (!subscription || categories[category].features.every(feature => subscription.entitlements?.features?.includes("all") || subscription.entitlements?.features?.includes(feature)));
const visibleCategories = (user, subscription) => {
  const result = Object.keys(categories).filter(category => allowedCategory(user,category,subscription));
  // Legacy content is unclassified. Do not expose it to ordinary role holders.
  if (master(user) && hasPermission(user,"notifications.legacy.view") &&
      (user.roleType === "SUPER_ADMIN" || (user.companyId && user.company?.ownerUserId === user.id))) result.push("legacy");
  return result;
};
const allows = (user, action) => master(user) && hasPermission(user, `notifications.${action}`);
const canSend = (user, category, targetId, link, subscription) => allowedCategory(user,category,subscription) &&
  allows(user,targetId === user.id ? "send-self" : "send-others") &&
  (link == null || categories[category].links.includes(link));
module.exports = {categories,master,allowedCategory,visibleCategories,allows,canSend};
