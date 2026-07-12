const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../../config/prisma");
const { getUserPermissionKeys } = require("../../middleware/permission.middleware");
const { createAuditLog } = require("../../utils/auditLog");

const createToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      companyId: user.companyId,
      roleId: user.roleId,
      roleType: user.roleType,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    }
  );
};

const formatUserResponse = (user) => {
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
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    joinedAt: user.joinedAt,
    permissions,
    company: user.company
      ? {
          id: user.company.id,
          name: user.company.name,
          email: user.company.email,
          phone: user.company.phone,
          domain: user.company.domain,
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

const getUserInclude = {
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

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).trim().toLowerCase() },
      include: getUserInclude,
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (user.status !== "ACTIVE") {
      return res.status(403).json({
        success: false,
        message: `Your account is ${user.status.toLowerCase()}`,
      });
    }

    if (user.company && user.company.status === false) {
      return res.status(403).json({
        success: false,
        message: "Your company account is inactive",
      });
    }

    const isPasswordMatched = await bcrypt.compare(password, user.password);

    if (!isPasswordMatched) {
      await createAuditLog({
        req,
        user,
        module: "Auth",
        action: "Login Failed",
        status: "FAILED",
        statusCode: 401,
        entityType: "user",
        entityId: user.id,
        description: "Invalid login attempt",
        metadata: { email: user.email },
      });

      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      include: getUserInclude,
    });

    const token = createToken(updatedUser);

    await createAuditLog({
      req,
      user: updatedUser,
      module: "Auth",
      action: "Login",
      status: "SUCCESS",
      statusCode: 200,
      entityType: "user",
      entityId: updatedUser.id,
      description: `Login successful for ${updatedUser.email}`,
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        token,
        user: formatUserResponse(updatedUser),
      },
    });
  } catch (error) {
    next(error);
  }
};


const loginPreview = async (req, res, next) => {
  try {
    const email = String(req.query.email || "").trim().toLowerCase();

    if (!email) {
      return res.status(200).json({
        success: true,
        message: "Login user preview fetched successfully",
        data: { user: null },
      });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        fullName: true,
        email: true,
        avatar: true,
        status: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Login user preview fetched successfully",
      data: {
        user: user
          ? {
              id: user.id,
              fullName: user.fullName,
              email: user.email,
              avatar: user.avatar,
              status: user.status,
            }
          : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: getUserInclude,
    });

    return res.status(200).json({
      success: true,
      message: "Current user fetched successfully",
      data: {
        user: formatUserResponse(user || req.user),
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  loginPreview,
  getMe,
};
