const {
  deleteImage,
  extractManagedPublicId,
  importImageFromUrl,
  rollbackUpload,
  uploadImage,
} = require("./cloudinaryStorage");
const { isRemoteHttpImageUrl } = require("./remoteImage");

const isBase64Image = (value) =>
  /^data:image\/[a-z0-9.+-]+;base64,/i.test(String(value || "").trim());

const normalizeBodyImage = (value) => {
  if (value === undefined) return undefined;
  if (value === null) return null;

  const normalized = String(value).trim();
  if (!normalized) return null;

  if (isBase64Image(normalized)) {
    const error = new Error(
      "Base64 images are not accepted. Upload the image as a file instead."
    );
    error.code = "CLOUDINARY_BASE64_NOT_ALLOWED";
    error.statusCode = 400;
    throw error;
  }

  if (!isRemoteHttpImageUrl(normalized)) {
    const error = new Error(
      "Image must be uploaded as a file or provided as an HTTP/HTTPS URL."
    );
    error.code = "CLOUDINARY_INVALID_IMAGE_URL";
    error.statusCode = 400;
    throw error;
  }

  return normalized;
};

const getBodyImageValue = (body = {}, fields = ["imageUrl", "image"]) => {
  for (const field of fields) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      return body[field];
    }
  }

  return undefined;
};

const getUploadedFile = (req = {}, fields = ["image"]) => {
  if (req.file) return req.file;

  const files = req.files || {};
  for (const field of fields) {
    const candidate = files[field];
    if (Array.isArray(candidate) && candidate[0]) return candidate[0];
  }

  return null;
};

const persistWithManagedImage = async ({
  file,
  bodyImage,
  existingImage = null,
  companyId,
  entity,
  publicId,
  context = {},
  persist,
} = {}) => {
  if (typeof persist !== "function") {
    throw new TypeError("persist must be a function");
  }

  let uploadResult = null;
  let nextImage = existingImage;
  let imageChanged = false;

  if (file) {
    uploadResult = await uploadImage({
      file,
      companyId,
      entity,
      publicId,
      context,
    });
    nextImage = uploadResult.secureUrl;
    imageChanged = true;
  } else if (bodyImage !== undefined) {
    const rawBodyImage = String(bodyImage || "").trim();

    // Preserve an unchanged legacy Base64 value so old edit forms do not
    // accidentally rewrite it. New Base64 values are still rejected.
    if (isBase64Image(rawBodyImage) && rawBodyImage === existingImage) {
      nextImage = existingImage;
      imageChanged = false;
    } else {
      const normalizedImage = normalizeBodyImage(bodyImage);

      if (!normalizedImage) {
        nextImage = null;
        imageChanged = nextImage !== existingImage;
      } else if (extractManagedPublicId(normalizedImage)) {
        // Already stored inside this application's managed Cloudinary folder.
        nextImage = normalizedImage;
        imageChanged = nextImage !== existingImage;
      } else {
        // External URLs are downloaded with SSRF protection, validated as an
        // image, uploaded to the tenant folder, and only then persisted.
        uploadResult = await importImageFromUrl({
          imageUrl: normalizedImage,
          companyId,
          entity,
          publicId,
          context,
        });
        nextImage = uploadResult.secureUrl;
        imageChanged = true;
      }
    }
  }

  try {
    const savedValue = await persist({
      image: nextImage,
      imageChanged,
      uploadResult,
    });

    if (imageChanged && existingImage && existingImage !== nextImage) {
      await deleteImage({ imageUrl: existingImage, throwOnError: false });
    }

    return savedValue;
  } catch (error) {
    if (uploadResult) {
      await rollbackUpload(uploadResult);
    }

    throw error;
  }
};

const deleteManagedImageAfterRecordDelete = async (imageUrl) =>
  deleteImage({ imageUrl, throwOnError: false });

module.exports = {
  deleteManagedImageAfterRecordDelete,
  getBodyImageValue,
  getUploadedFile,
  isBase64Image,
  normalizeBodyImage,
  persistWithManagedImage,
};
