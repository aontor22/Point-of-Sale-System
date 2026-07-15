const { z } = require("zod");

const loginSchema = z.object({
  email: z
    .string({ message: "Email is required" })
    .trim()
    .min(1, "Email is required")
    .max(254, "Email is too long")
    .email("Enter a valid email address")
    .transform((value) => value.toLowerCase()),
  password: z
    .string({ message: "Password is required" })
    .min(1, "Password is required")
    .max(256, "Password is too long"),
});

const loginPreviewSchema = z.object({
  email: z
    .string()
    .trim()
    .max(254, "Email is too long")
    .email("Enter a valid email address")
    .transform((value) => value.toLowerCase()),
});

const firstValidationMessage = (error, fallback = "Invalid request") =>
  error?.issues?.[0]?.message || fallback;

module.exports = {
  loginSchema,
  loginPreviewSchema,
  firstValidationMessage,
};
