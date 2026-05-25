const express = require("express");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const {
    getBillers,
    getBillerById,
    createBiller,
    updateBiller,
    deleteBiller,
} = require("./biller.controller");

const router = express.Router();

router.get("/", auth, permission("billers.view"), getBillers);
router.get("/:id", auth, permission("billers.view"), getBillerById);
router.post("/", auth, permission("billers.create"), createBiller);
router.put("/:id", auth, permission("billers.update"), updateBiller);
router.delete("/:id", auth, permission("billers.delete"), deleteBiller);

module.exports = router;