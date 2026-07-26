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

const PROFILE_INCLUDE = {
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

const formatProfile = (user) => {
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
          phone: user.company.phone,
          domain: user.company.domain,
          address: user.company.address,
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

const getProfile = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: PROFILE_INCLUDE,
    });

    if (!user) {
      return res.status(404).json({ success: false, message: "Profile not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully",
      data: { user: formatProfile(user) },
    });
  } catch (error) {
    next(error);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const { fullName, email, phone, avatar } = req.body;

    const data = {};

    if (fullName !== undefined) {
      if (!String(fullName).trim()) {
        return res.status(400).json({ success: false, message: "Full name is required" });
      }
      data.fullName = String(fullName).trim();
    }

    if (phone !== undefined) data.phone = phone ? String(phone).trim() : null;

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();
      if (!normalizedEmail) {
        return res.status(400).json({ success: false, message: "Email is required" });
      }

      const duplicate = await prisma.user.findFirst({
        where: {
          email: normalizedEmail,
          NOT: { id: req.user.id },
        },
      });

      if (duplicate) {
        return res.status(409).json({ success: false, message: "Email already exists" });
      }

      data.email = normalizedEmail;
    }

    const existingUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, companyId: true, avatar: true, email: true },
    });

    if (!existingUser) {
      return res.status(404).json({ success: false, message: "Profile not found" });
    }

    const user = await persistWithManagedImage({
      file: getUploadedFile(req, ["avatar"]),
      bodyImage: getBodyImageValue(req.body, ["avatarUrl", "avatar"]),
      existingImage: existingUser.avatar,
      companyId: existingUser.companyId || `platform-user-${existingUser.id}`,
      entity: "users",
      publicId: existingUser.id,
      context: { userId: existingUser.id, userEmail: data.email || existingUser.email },
      persist: ({ image: avatarValue, imageChanged }) =>
        prisma.user.update({
          where: { id: req.user.id },
          data: {
            ...data,
            ...(imageChanged && { avatar: avatarValue }),
          },
          include: PROFILE_INCLUDE,
        }),
    });

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: { user: formatProfile(user) },
    });
  } catch (error) {
    next(error);
  }
};

const updateProfilePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });

    if (!user) {
      return res.status(404).json({ success: false, message: "Profile not found" });
    }

    const passwordPolicy = await getSecurityPolicy(user.companyId);
    const passwordError = validatePasswordAgainstPolicy(newPassword, passwordPolicy);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }

    const matched = await bcrypt.compare(currentPassword, user.password);
    if (!matched) {
      return res.status(400).json({ success: false, message: "Current password is incorrect" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: req.user.id },
      data: { password: hashedPassword },
    });

    return res.status(200).json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  updateProfilePassword,
};
