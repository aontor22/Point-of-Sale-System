const express = require("express");
const {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} = require("./customer.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("customers.view"), getCustomers);
router.get("/:id", auth, permission("customers.view"), getCustomerById);
router.post("/", auth, permission("customers.create"), createCustomer);
router.put("/:id", auth, permission("customers.update"), updateCustomer);
router.delete("/:id", auth, permission("customers.delete"), deleteCustomer);

module.exports = router;