const multer = require("multer");

const DEFAULT_MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const createImageUpload = ({
  fieldName,
  label = "image",
  maxBytes = DEFAULT_MAX_IMAGE_BYTES,
} = {}) => {
  if (!fieldName) {
    throw new TypeError("fieldName is required for image upload middleware");
  }

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes },
    fileFilter: (_req, file, callback) => {
      if (!file?.mimetype || !file.mimetype.startsWith("image/")) {
        const error = new Error(`Only image files are allowed for ${label}`);
        error.code = "CLOUDINARY_INVALID_FILE_TYPE";
        error.statusCode = 400;
        callback(error);
        return;
      }

      callback(null, true);
    },
  }).single(fieldName);

  return (req, _res, next) => {
    upload(req, _res, (error) => {
      if (!error) {
        next();
        return;
      }

      if (error instanceof multer.MulterError) {
        error.statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        if (error.code === "LIMIT_FILE_SIZE") {
          error.message = `${label} is too large. Maximum allowed size is ${Math.ceil(
            maxBytes / 1024 / 1024
          )} MB`;
        }
      }

      next(error);
    });
  };
};

module.exports = {
  DEFAULT_MAX_IMAGE_BYTES,
  createImageUpload,
};
