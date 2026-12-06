const express = require("express");
const multer = require("multer");
const {
  getCustomerOptions,
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} = require("./customer.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");


const peopleImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 100, parts: 101, fieldSize: 256 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith("image/")) {
      cb(new Error("Only image files are allowed"));
      return;
    }

    cb(null, true);
  },
});

const router = express.Router();

router.get("/", auth, permission("customers.view"), getCustomers);
router.get("/options", auth, permission("customers.view"), getCustomerOptions);
router.get("/:id", auth, permission("customers.view"), getCustomerById);
router.post("/", auth, permission("customers.create"), peopleImageUpload.single("image"), createCustomer);
router.put("/:id", auth, permission("customers.update"), peopleImageUpload.single("image"), updateCustomer);
router.delete("/:id", auth, permission("customers.delete"), deleteCustomer);

module.exports = router;
