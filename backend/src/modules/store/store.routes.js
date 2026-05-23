const express = require("express");
const {
  getStores,
  getStoreById,
  createStore,
  updateStore,
  deleteStore,
} = require("./store.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("stores.view"), getStores);
router.get("/:id", auth, permission("stores.view"), getStoreById);
router.post("/", auth, permission("stores.create"), createStore);
router.put("/:id", auth, permission("stores.update"), updateStore);
router.delete("/:id", auth, permission("stores.delete"), deleteStore);

module.exports = router;