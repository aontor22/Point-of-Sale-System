const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../../config/prisma");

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
  return {
    id: user.id,
    companyId: user.companyId,
    userNo: user.userNo,
    employeeId: user.employeeId,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    avatar: user.avatar,
    roleType: user.roleType,
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    joinedAt: user.joinedAt,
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
          permissions: user.role.permissions?.map((item) => item.permission.key) || [],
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

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    console.log("LOGIN BODY:", req.body);

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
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
      },
    });

    console.log("LOGIN EMAIL:", email);

    const allUsers = await prisma.user.findMany({
      select: {
        email: true,
        status: true,
        password: true,
      },
    });

    console.log("ALL USERS:", allUsers);
    console.log("FOUND USER:", user ? user.email : null);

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

    const isPasswordMatched = await bcrypt.compare(password, user.password);
    console.log("PASSWORD MATCH:", isPasswordMatched);

    if (!isPasswordMatched) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      include: {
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
      },
    });

    const token = createToken(updatedUser);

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

const getMe = async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      message: "Current user fetched successfully",
      data: {
        user: formatUserResponse(req.user),
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  getMe,
};