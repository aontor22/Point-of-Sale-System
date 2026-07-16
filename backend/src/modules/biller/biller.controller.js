const prisma = require("../../config/prisma");
const {
  deleteManagedImageAfterRecordDelete,
  getBodyImageValue,
  getUploadedFile,
  persistWithManagedImage,
} = require("../../utils/cloudinaryEntityImage");

const toBoolean = (value, fallback = true) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  if (["true", "active", "1", "yes"].includes(String(value).toLowerCase())) return true;
  if (["false", "inactive", "0", "no"].includes(String(value).toLowerCase())) return false;
  return Boolean(value);
};


const generateBillerCode = async (companyId) => {
    const count = await prisma.biller.count({
        where: {
            companyId,
        },
    });

    return `BI${String(count + 1).padStart(3, "0")}`;
};

const getBillers = async (req, res, next) => {
    try {
        const companyId = req.user.companyId;

        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const search = req.query.search || "";
        const status = req.query.status;

        const where = {
            companyId,
            deletedAt: null,
        };

        if (search) {
            where.OR = [
                {
                    code: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    name: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    companyName: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    email: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    phone: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    country: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
            ];
        }

        if (status === "true") where.status = true;
        if (status === "false") where.status = false;

        const [billers, total] = await Promise.all([
            prisma.biller.findMany({
                where,
                orderBy: {
                    createdAt: "desc",
                },
                skip,
                take: limit,
            }),
            prisma.biller.count({ where }),
        ]);

        res.json({
            success: true,
            message: "Billers fetched successfully",
            data: {
                billers,
                pagination: {
                    total,
                    page,
                    limit,
                    totalPages: Math.ceil(total / limit),
                },
            },
        });
    } catch (error) {
        next(error);
    }
};

const getBillerById = async (req, res, next) => {
    try {
        const companyId = req.user.companyId;
        const { id } = req.params;

        const biller = await prisma.biller.findFirst({
            where: {
                id,
                companyId,
                deletedAt: null,
            },
        });

        if (!biller) {
            return res.status(404).json({
                success: false,
                message: "Biller not found",
            });
        }

        res.json({
            success: true,
            message: "Biller fetched successfully",
            data: {
                biller,
            },
        });
    } catch (error) {
        next(error);
    }
};

const createBiller = async (req, res, next) => {
    try {
        const companyId = req.user.companyId;
        const {
            name,
            companyName,
            email,
            phone,
            country,
            address,
            status,
        } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Biller name is required",
            });
        }

        if (email) {
            const existingEmail = await prisma.biller.findFirst({
                where: { companyId, email, deletedAt: null },
            });

            if (existingEmail) {
                return res.status(409).json({
                    success: false,
                    message: "Biller email already exists",
                });
            }
        }

        const code = await generateBillerCode(companyId);

        const biller = await persistWithManagedImage({
            file: getUploadedFile(req, ["image"]),
            bodyImage: getBodyImageValue(req.body),
            companyId,
            entity: "billers",
            context: { billerCode: code, billerName: name.trim() },
            persist: ({ image }) =>
                prisma.biller.create({
                    data: {
                        companyId,
                        code,
                        name: name.trim(),
                        companyName: companyName || null,
                        email: email || null,
                        phone: phone || null,
                        country: country || null,
                        image,
                        address: address || null,
                        status: toBoolean(status, true),
                    },
                }),
        });

        return res.status(201).json({
            success: true,
            message: "Biller created successfully",
            data: { biller },
        });
    } catch (error) {
        next(error);
    }
};

const updateBiller = async (req, res, next) => {
    try {
        const companyId = req.user.companyId;
        const { id } = req.params;
        const {
            name,
            companyName,
            email,
            phone,
            country,
            address,
            status,
        } = req.body;

        const existingBiller = await prisma.biller.findFirst({
            where: { id, companyId, deletedAt: null },
        });

        if (!existingBiller) {
            return res.status(404).json({
                success: false,
                message: "Biller not found",
            });
        }

        if (email) {
            const existingEmail = await prisma.biller.findFirst({
                where: {
                    companyId,
                    email,
                    deletedAt: null,
                    NOT: { id },
                },
            });

            if (existingEmail) {
                return res.status(409).json({
                    success: false,
                    message: "Biller email already exists",
                });
            }
        }

        const biller = await persistWithManagedImage({
            file: getUploadedFile(req, ["image"]),
            bodyImage: getBodyImageValue(req.body),
            existingImage: existingBiller.image,
            companyId,
            entity: "billers",
            context: {
                billerId: id,
                billerCode: existingBiller.code,
                billerName: name || existingBiller.name,
            },
            persist: ({ image, imageChanged }) =>
                prisma.biller.update({
                    where: { id },
                    data: {
                        name: name?.trim(),
                        companyName: companyName || null,
                        email: email || null,
                        phone: phone || null,
                        country: country || null,
                        ...(imageChanged && { image }),
                        address: address || null,
                        status: toBoolean(status, existingBiller.status),
                    },
                }),
        });

        return res.json({
            success: true,
            message: "Biller updated successfully",
            data: { biller },
        });
    } catch (error) {
        next(error);
    }
};

const deleteBiller = async (req, res, next) => {
    try {
        const companyId = req.user.companyId;
        const { id } = req.params;

        const existingBiller = await prisma.biller.findFirst({
            where: { id, companyId, deletedAt: null },
        });

        if (!existingBiller) {
            return res.status(404).json({
                success: false,
                message: "Biller not found",
            });
        }

        await prisma.biller.update({
            where: { id },
            data: {
                deletedAt: new Date(),
                image: null,
            },
        });
        await deleteManagedImageAfterRecordDelete(existingBiller.image);

        return res.json({
            success: true,
            message: "Biller deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getBillers,
    getBillerById,
    createBiller,
    updateBiller,
    deleteBiller,
};