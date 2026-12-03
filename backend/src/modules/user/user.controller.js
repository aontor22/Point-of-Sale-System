const bcrypt = require("bcryptjs");
const prisma = require("../../config/prisma");
const { getUserPermissionKeys } = require("../../middleware/permission.middleware");
const {
  getBodyImageValue,
  getUploadedFile,
  persistWithManagedImage,
} = require("../../utils/cloudinaryEntityImage");
const {
  getSecurityPolicy,
  validatePasswordAgainstPolicy,
} = require("../../utils/settingsPolicy");
const { assertPlanResourceCapacity } = require("../../utils/subscriptionPolicy");
const { persistEmployeeLink } = require("./employee-link.service");

const USER_INCLUDE = {
  company: true,
  department: true,
  role: {
    include: {
      permissions: {
        include: {
          permission: true,
        },
      },
    },
  },
};

const USER_LIST_SELECT = {
  id: true,
  companyId: true,
  userNo: true,
  employeeId: true,
  fullName: true,
  email: true,
  phone: true,
  avatar: true,
  roleId: true,
  roleType: true,
  departmentId: true,
  status: true,
  lastLoginAt: true,
  joinedAt: true,
  createdAt: true,
  updatedAt: true,
  company: { select: { id: true, name: true, email: true } },
  department: { select: { id: true, name: true } },
  role: {
    select: {
      id: true,
      name: true,
      slug: true,
      permissions: {
        select: {
          permission: { select: { key: true } },
        },
      },
    },
  },
};

const formatUser = (user) => {
  const permissions = getUserPermissionKeys(user);

  return {
    id: user.id,
    companyId: user.companyId,
    userNo: user.userNo,
    employeeId: user.employeeId,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    avatar: user.avatar,
    roleId: user.roleId,
    roleType: user.roleType,
    departmentId: user.departmentId,
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    joinedAt: user.joinedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    permissions,
    company: user.company
      ? {
          id: user.company.id,
          name: user.company.name,
          email: user.company.email,
        }
      : null,
    role: user.role
      ? {
          id: user.role.id,
          name: user.role.name,
          slug: user.role.slug,
          permissions,
        }
      : null,
    department: user.department
      ? {
          id: user.department.id,
          name: user.department.name,
        }
      : null,
  };
};

const generateUserNo = async (companyId) => {
  const count = await prisma.user.count({
    where: { companyId: companyId || null },
  });

  return `USR-${String(count + 1).padStart(4, "0")}`;
};

const getUsers = async (req, res, next) => {
  try {
    const { search, status, roleId, roleType, page = 1, limit = 20 } = req.query;

    const pageNumber = Math.max(Number(page || 1), 1);
    const limitNumber = Math.max(Number(limit || 20), 1);
    const skip = (pageNumber - 1) * limitNumber;

    const where = {
      companyId: req.user.companyId || null,
      ...(status && status !== "all" && { status }),
      ...(roleId && roleId !== "all" && { roleId }),
      ...(roleType && roleType !== "all" && { roleType }),
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
          { userNo: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const summaryWhere = {
      companyId: req.user.companyId || null,
      ...(roleId && roleId !== "all" && { roleId }),
      ...(roleType && roleType !== "all" && { roleType }),
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
          { userNo: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const [users, total, statusCounts] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limitNumber,
        orderBy: { createdAt: "desc" },
        select: USER_LIST_SELECT,
      }),
      prisma.user.count({ where }),
      prisma.user.groupBy({
        by: ["status"],
        where: summaryWhere,
        _count: { _all: true },
      }),
    ]);

    const summary = statusCounts.reduce(
      (result, item) => {
        const count = item._count?._all || 0;
        result.totalUsers += count;
        if (item.status === "ACTIVE") result.activeUsers = count;
        if (item.status === "INACTIVE") result.inactiveUsers = count;
        if (item.status === "SUSPENDED") result.suspendedUsers = count;
        return result;
      },
      { totalUsers: 0, activeUsers: 0, inactiveUsers: 0, suspendedUsers: 0 }
    );

    return res.status(200).json({
      success: true,
      message: "Users fetched successfully",
      data: {
        users: users.map(formatUser),
        summary,
        pagination: {
          total,
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const user = await prisma.user.findFirst({
      where: {
        id: req.params.id,
        companyId: req.user.companyId || null,
      },
      include: USER_INCLUDE,
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User fetched successfully",
      data: { user: formatUser(user) },
    });
  } catch (error) {
    next(error);
  }
};

const createUser = async (req, res, next) => {
  try {
    const {
      userNo,
      employeeId,
      fullName,
      email,
      phone,
      password,
      avatar,
      roleId,
      roleType = "CASHIER",
      departmentId,
      status = "ACTIVE",
      joinedAt,
    } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name, email and password are required",
      });
    }

    if (String(status || "ACTIVE").toUpperCase() === "ACTIVE") {
      await assertPlanResourceCapacity({
        companyId: req.user.companyId,
        subscription: req.subscription,
        resource: "users",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Email already exists",
      });
    }

    if (roleId) {
      const role = await prisma.role.findFirst({
        where: {
          id: roleId,
          OR: [{ companyId: req.user.companyId || null }, { companyId: null }],
        },
      });

      if (!role) {
        return res.status(404).json({
          success: false,
          message: "Selected role not found",
        });
      }
    }

    const passwordPolicy = await getSecurityPolicy(req.user.companyId);
    const passwordError = validatePasswordAgainstPolicy(password, passwordPolicy);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const finalUserNo = userNo || (await generateUserNo(req.user.companyId));

    const user = await persistWithManagedImage({
      file: getUploadedFile(req, ["avatar"]),
      bodyImage: getBodyImageValue(req.body, ["avatarUrl", "avatar"]),
      companyId: req.user.companyId || `platform-user-${req.user.id}`,
      entity: "users",
      context: { userEmail: normalizedEmail, userName: fullName },
      persist: ({ image: avatarValue }) =>
        persistEmployeeLink(prisma, { actor: req.user, employeeId, roleType }, (db, linkData) => db.user.create({
          data: {
            companyId: req.user.companyId || null,
            userNo: finalUserNo,
            ...linkData,
            fullName,
            email: normalizedEmail,
            phone: phone || null,
            password: hashedPassword,
            avatar: avatarValue,
            roleId: roleId || null,
            roleType,
            departmentId: departmentId || null,
            status,
            joinedAt: joinedAt ? new Date(joinedAt) : new Date(),
          },
          include: USER_INCLUDE,
        })),
    });

    return res.status(201).json({
      success: true,
      message: "User created successfully",
      data: { user: formatUser(user) },
    });
  } catch (error) {
    next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const existing = await prisma.user.findFirst({
      where: {
        id: req.params.id,
        companyId: req.user.companyId || null,
      },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const {
      userNo,
      employeeId,
      fullName,
      email,
      phone,
      password,
      avatar,
      roleId,
      roleType,
      departmentId,
      status,
      joinedAt,
    } = req.body;

    if (
      existing.status !== "ACTIVE" &&
      status !== undefined &&
      String(status).toUpperCase() === "ACTIVE"
    ) {
      await assertPlanResourceCapacity({
        companyId: req.user.companyId,
        subscription: req.subscription,
        resource: "users",
      });
    }

    const data = {};

    if (userNo !== undefined) data.userNo = userNo;
    if (fullName !== undefined) data.fullName = fullName;
    if (phone !== undefined) data.phone = phone || null;
    if (roleType !== undefined) data.roleType = roleType;
    if (departmentId !== undefined) data.departmentId = departmentId || null;
    if (status !== undefined) data.status = status;
    if (joinedAt !== undefined) data.joinedAt = joinedAt ? new Date(joinedAt) : existing.joinedAt;

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();

      const duplicate = await prisma.user.findFirst({
        where: {
          email: normalizedEmail,
          NOT: { id: existing.id },
        },
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Email already exists",
        });
      }

      data.email = normalizedEmail;
    }

    if (password) {
      const passwordPolicy = await getSecurityPolicy(existing.companyId);
      const passwordError = validatePasswordAgainstPolicy(password, passwordPolicy);
      if (passwordError) {
        return res.status(400).json({ success: false, message: passwordError });
      }
      data.password = await bcrypt.hash(password, 10);
    }

    if (roleId !== undefined) {
      if (roleId) {
        const role = await prisma.role.findFirst({
          where: {
            id: roleId,
            OR: [{ companyId: req.user.companyId || null }, { companyId: null }],
          },
        });

        if (!role) {
          return res.status(404).json({
            success: false,
            message: "Selected role not found",
          });
        }
      }

      data.roleId = roleId || null;
    }

    const user = await persistWithManagedImage({
      file: getUploadedFile(req, ["avatar"]),
      bodyImage: getBodyImageValue(req.body, ["avatarUrl", "avatar"]),
      existingImage: existing.avatar,
      companyId: existing.companyId || `platform-user-${existing.id}`,
      entity: "users",
      publicId: existing.id,
      context: { userId: existing.id, userEmail: data.email || existing.email },
      persist: ({ image: avatarValue, imageChanged }) =>
        persistEmployeeLink(prisma, { actor: req.user, targetId: existing.id, employeeId,
          expectedEmployeeId: req.body.expectedEmployeeId, roleType }, (db, linkData) => db.user.update({
          where: { id: existing.id },
          data: {
            ...data,
            ...linkData,
            ...(imageChanged && { avatar: avatarValue }),
          },
          include: USER_INCLUDE,
        })),
    });

    return res.status(200).json({
      success: true,
      message: "User updated successfully",
      data: { user: formatUser(user) },
    });
  } catch (error) {
    next(error);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    const existing = await prisma.user.findFirst({
      where: {
        id: req.params.id,
        companyId: req.user.companyId || null,
      },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (existing.id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: "You cannot deactivate your own account",
      });
    }

    await prisma.user.update({
      where: { id: existing.id },
      data: { status: "INACTIVE" },
    });

    return res.status(200).json({
      success: true,
      message: "User deactivated successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};
