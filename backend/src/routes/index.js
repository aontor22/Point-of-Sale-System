const express = require("express");

const { auth } = require("../middleware/auth.middleware");
const { permission } = require("../middleware/permission.middleware");

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "API health check passed",
  });
});

router.get("/protected-test", auth, permission("dashboard.view"), (req, res) => {
  res.json({
    success: true,
    message: "Protected route working",
    data: {
      user: {
        id: req.user.id,
        email: req.user.email,
        fullName: req.user.fullName,
        roleType: req.user.roleType,
        companyId: req.user.companyId,
      },
    },
  });
});

router.use("/auth", require("../modules/auth/auth.routes"));

module.exports = router;