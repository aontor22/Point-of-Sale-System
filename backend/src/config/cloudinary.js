const { v2: cloudinary } = require("cloudinary");

let configuredSignature = "";

const getCloudinaryEnv = () => ({
  cloudName: String(process.env.CLOUDINARY_CLOUD_NAME || "").trim(),
  apiKey: String(process.env.CLOUDINARY_API_KEY || "").trim(),
  apiSecret: String(process.env.CLOUDINARY_API_SECRET || "").trim(),
});

const getMissingCloudinaryEnv = () => {
  const values = getCloudinaryEnv();
  return [
    ["CLOUDINARY_CLOUD_NAME", values.cloudName],
    ["CLOUDINARY_API_KEY", values.apiKey],
    ["CLOUDINARY_API_SECRET", values.apiSecret],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);
};

const isCloudinaryConfigured = () => getMissingCloudinaryEnv().length === 0;

const configureCloudinary = () => {
  const values = getCloudinaryEnv();
  const missing = getMissingCloudinaryEnv();

  if (missing.length) {
    const error = new Error(
      `Cloudinary is not configured. Missing: ${missing.join(", ")}`
    );
    error.code = "CLOUDINARY_NOT_CONFIGURED";
    error.statusCode = 503;
    throw error;
  }

  const signature = `${values.cloudName}:${values.apiKey}:${values.apiSecret}`;

  if (configuredSignature !== signature) {
    cloudinary.config({
      cloud_name: values.cloudName,
      api_key: values.apiKey,
      api_secret: values.apiSecret,
      secure: true,
    });
    configuredSignature = signature;
  }

  return cloudinary;
};

module.exports = {
  cloudinary,
  configureCloudinary,
  getCloudinaryEnv,
  getMissingCloudinaryEnv,
  isCloudinaryConfigured,
};
