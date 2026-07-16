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


const generateCustomerCode = async (companyId) => {
  const count = await prisma.customer.count({
    where: { companyId },
  });

  return `CU${String(count + 1).padStart(3, "0")}`;
};

const getCustomers = async (req, res, next) => {
  try {
    const { search, status, page = 1, limit = 10 } = req.query;

    const where = {
      companyId: req.user.companyId,
      ...(status !== undefined && {
        status: status === "true" || status === "ACTIVE",
      }),
      ...(search && {
        OR: [
          { code: { contains: search, mode: "insensitive" } },
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
          { country: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: "desc" },
      }),
      prisma.customer.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Customers fetched successfully",
      data: {
        customers,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(total / Number(limit)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getCustomerById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const customer = await prisma.customer.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Customer fetched successfully",
      data: { customer },
    });
  } catch (error) {
    next(error);
  }
};

const createCustomer = async (req, res, next) => {
  try {
    const { code, name, email, phone, country, address, status } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Customer name is required",
      });
    }

    const finalCode = code || (await generateCustomerCode(req.user.companyId));

    const existingCustomer = await prisma.customer.findFirst({
      where: {
        companyId: req.user.companyId,
        code: finalCode,
      },
    });

    if (existingCustomer) {
      return res.status(409).json({
        success: false,
        message: "Customer code already exists",
        data: { customer: existingCustomer },
      });
    }

    const customer = await persistWithManagedImage({
      file: getUploadedFile(req, ["image"]),
      bodyImage: getBodyImageValue(req.body),
      companyId: req.user.companyId,
      entity: "customers",
      context: { customerCode: finalCode, customerName: name },
      persist: ({ image }) =>
        prisma.customer.create({
          data: {
            companyId: req.user.companyId,
            code: finalCode,
            name,
            email,
            phone,
            country,
            image,
            address,
            status: toBoolean(status, true),
          },
        }),
    });

    return res.status(201).json({
      success: true,
      message: "Customer created successfully",
      data: { customer },
    });
  } catch (error) {
    next(error);
  }
};

const updateCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { code, name, email, phone, country, address, status } = req.body;

    const existingCustomer = await prisma.customer.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingCustomer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    if (code && code !== existingCustomer.code) {
      const duplicateCustomer = await prisma.customer.findFirst({
        where: {
          companyId: req.user.companyId,
          code,
          NOT: { id },
        },
      });

      if (duplicateCustomer) {
        return res.status(409).json({
          success: false,
          message: "Customer code already exists",
          data: { customer: duplicateCustomer },
        });
      }
    }

    const customer = await persistWithManagedImage({
      file: getUploadedFile(req, ["image"]),
      bodyImage: getBodyImageValue(req.body),
      existingImage: existingCustomer.image,
      companyId: req.user.companyId,
      entity: "customers",
      context: {
        customerId: id,
        customerCode: code || existingCustomer.code,
        customerName: name || existingCustomer.name,
      },
      persist: ({ image, imageChanged }) =>
        prisma.customer.update({
          where: { id },
          data: {
            ...(code !== undefined && { code }),
            ...(name !== undefined && { name }),
            ...(email !== undefined && { email }),
            ...(phone !== undefined && { phone }),
            ...(country !== undefined && { country }),
            ...(imageChanged && { image }),
            ...(address !== undefined && { address }),
            ...(status !== undefined && { status: toBoolean(status) }),
          },
        }),
    });

    return res.status(200).json({
      success: true,
      message: "Customer updated successfully",
      data: { customer },
    });
  } catch (error) {
    next(error);
  }
};

const deleteCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingCustomer = await prisma.customer.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingCustomer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const relatedSales = await prisma.sale.count({
      where: {
        customerId: id,
        companyId: req.user.companyId,
      },
    });

    if (relatedSales > 0) {
      return res.status(400).json({
        success: false,
        message: "This customer has related sales. You cannot delete this customer",
      });
    }

    await prisma.customer.delete({ where: { id } });
    await deleteManagedImageAfterRecordDelete(existingCustomer.image);

    return res.status(200).json({
      success: true,
      message: "Customer deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
};