const express = require("express");

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "API health check passed",
  });
});

router.use("/auth", require("../modules/auth/auth.routes"));

module.exports = router;