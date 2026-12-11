const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");
const { hasPermission } = require("../../middleware/permission.middleware");
const { employeeLookupSelect, attendanceEmployeeSelect, canViewEmployees, attendanceEmployeeForActor, employeeMutationForActor, validateEmployeeReferences, employeeFormOptions } = require("./employee-access.service");
const { payrollMutation, lockEditablePayroll } = require("./payroll-mutation-guard.service");
const { publicPayroll } = require("./payroll-overtime-application.service");
const { attendanceDashboard, dashboardPageSummary, dashboardDateWhere, dashboardStaffSummary } = require("./attendance-dashboard.service");
const { validateMode, attendanceTransaction, requireEmployee, guardManualTarget, createCalculated, updateCalculated } = require("./attendance-persistence.service");
const {
  deleteManagedImageAfterRecordDelete,
  getBodyImageValue,
  getUploadedFile,
  persistWithManagedImage,
} = require("../../utils/cloudinaryEntityImage");

const toNumber = (value) => Number(value || 0);
const toDate = (value) => (value ? new Date(value) : new Date());
const toDateOrNull = (value) => (value ? new Date(value) : null);
const boolValue = (value, fallback = true) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  return String(value).toLowerCase() === "true";
};

const EMPLOYMENT_TYPES = new Set(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"]);
const EMPLOYEE_STATUSES = new Set(["ACTIVE", "INACTIVE", "TERMINATED"]);
const ATTENDANCE_STATUSES = new Set(["PRESENT", "ABSENT", "LATE", "ON_LEAVE", "HALF_DAY"]);
const LEAVE_STATUSES = new Set(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]);
const PAYROLL_STATUSES = new Set(["PENDING", "PAID", "FAILED", "PROCESSING"]);

const normalizeEnum = (value, allowed, fallback) => {
  const normalized = String(value || fallback).trim().toUpperCase().replace(/[\s-]+/g, "_");
  return allowed.has(normalized) ? normalized : fallback;
};

const formatDateOnly = (date) => {
  const d = toDate(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const calculateWorkMinutes = (checkIn, checkOut) => {
  const start = toDateOrNull(checkIn);
  const end = toDateOrNull(checkOut);

  if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return null;
  }

  const diffMinutes = Math.round((end.getTime() - start.getTime()) / 60000);
  return diffMinutes > 0 ? diffMinutes : null;
};

const resolveWorkMinutes = ({ checkIn, checkOut, workMinutes }) => {
  if (workMinutes !== undefined && workMinutes !== null && workMinutes !== "") {
    const numeric = Number(workMinutes);
    return Number.isNaN(numeric) ? null : numeric;
  }

  return calculateWorkMinutes(checkIn, checkOut);
};


const getDateWhere = (startDate, endDate, fieldName = "createdAt") => {
  const range = {};
  if (startDate) range.gte = new Date(startDate);
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    range.lte = end;
  }
  return Object.keys(range).length ? { [fieldName]: range } : {};
};

const normalizeDecimalRow = (row = {}) => {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => {
      if (value && typeof value === "object" && typeof value.toNumber === "function") {
        return [key, value.toNumber()];
      }
      return [key, value];
    })
  );
};

const getPagination = (page, limit, total) => ({
  total,
  page: Number(page),
  limit: Number(limit),
  totalPages: Math.max(1, Math.ceil(total / Number(limit))),
});

const getPaging = (req) => {
  const page = Math.max(Number(req.query.page || 1), 1);
  const limit = Math.max(Number(req.query.limit || 10), 1);
  return { page, limit, skip: (page - 1) * limit };
};

// HRM operational tables are managed by Prisma migrations.
const ensureHrmTables = async () => {};

const rawList = async ({ table, companyId, search, searchFields = [], status, statusField = "status", startDate, endDate, dateField = "createdAt", page, limit, extraWhere = [], orderBy = '"createdAt" DESC' }) => {
  const clauses = ['"companyId" = $1'];
  const params = [companyId];
  let index = 2;

  if (search && searchFields.length) {
    clauses.push(`(${searchFields.map((field) => `"${field}" ILIKE $${index}`).join(" OR ")})`);
    params.push(`%${search}%`);
    index += 1;
  }

  if (status && status !== "all") {
    if (status === "true" || status === "false") {
      clauses.push(`"${statusField}" = $${index}`);
      params.push(status === "true");
    } else {
      clauses.push(`"${statusField}" = $${index}`);
      params.push(status);
    }
    index += 1;
  }

  if (startDate) {
    clauses.push(`"${dateField}" >= $${index}`);
    params.push(new Date(startDate));
    index += 1;
  }
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    clauses.push(`"${dateField}" <= $${index}`);
    params.push(end);
    index += 1;
  }

  extraWhere.forEach((item) => {
    clauses.push(item.sql.replace(/\?/g, `$${index}`));
    params.push(item.value);
    index += 1;
  });

  const whereSql = clauses.join(" AND ");
  const totalRows = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM "${table}" WHERE ${whereSql}`, ...params);
  const rows = await prisma.$queryRawUnsafe(
    `SELECT * FROM "${table}" WHERE ${whereSql} ORDER BY ${orderBy} LIMIT $${index} OFFSET $${index + 1}`,
    ...params,
    Number(limit),
    (Number(page) - 1) * Number(limit)
  );

  return {
    rows: rows.map(normalizeDecimalRow),
    total: Number(totalRows?.[0]?.count || 0),
  };
};

const getHrmOptions = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    await ensureHrmTables();
    const companyId = req.user.companyId;

    const [departments, positions, employees, shifts] = await Promise.all([
      prisma.department.findMany({ where: { companyId }, orderBy: { name: "asc" } }),
      prisma.position.findMany({ where: { companyId }, orderBy: { title: "asc" } }),
      prisma.employee.findMany({ where: { companyId }, orderBy: { fullName: "asc" },
        ...(canViewEmployees(req.user) ? { include: { department: true, position: true } } : { select: employeeLookupSelect }) }),
      prisma.$queryRawUnsafe(`SELECT * FROM "Shift" WHERE "companyId" = $1 ORDER BY "name" ASC`, companyId),
    ]);

    return res.status(200).json({
      success: true,
      message: "HRM options fetched successfully",
      data: {
        departments,
        positions,
        employees: employees.map(normalizeDecimalRow),
        shifts: shifts.map(normalizeDecimalRow),
        employmentTypes: Array.from(EMPLOYMENT_TYPES),
        employeeStatuses: Array.from(EMPLOYEE_STATUSES),
        attendanceStatuses: Array.from(ATTENDANCE_STATUSES),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getEmployeeOptions = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const data = await employeeFormOptions(prisma, req.user.companyId);
    return res.status(200).json({ success: true, message: "Employee options fetched successfully", data });
  } catch (error) { next(error); }
};

const getDepartments = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const { search = "", status, page = 1, limit = 10 } = req.query;
    const safePage = Math.max(Number(page), 1);
    const safeLimit = Math.max(Number(limit), 1);
    const where = {
      companyId: req.user.companyId,
      ...(status && status !== "all" && { status: boolValue(status) }),
      ...(search && { name: { contains: search, mode: "insensitive" } }),
    };

    const [departments, total, activeCount] = await Promise.all([
      prisma.department.findMany({ where, skip: (safePage - 1) * safeLimit, take: safeLimit, orderBy: { createdAt: "desc" }, include: { _count: { select: { employees: true } } } }),
      prisma.department.count({ where }),
      prisma.department.count({ where: { companyId: req.user.companyId, status: true } }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Departments fetched successfully",
      data: {
        departments,
        items: departments,
        summary: { totalDepartments: total, activeDepartments: activeCount },
        pagination: getPagination(safePage, safeLimit, total),
      },
    });
  } catch (error) {
    next(error);
  }
};

const createDepartment = async (req, res, next) => {
  try {
    const department = await prisma.department.create({
      data: {
        companyId: req.user.companyId,
        name: req.body.name,
        status: boolValue(req.body.status, true),
      },
    });
    return res.status(201).json({ success: true, message: "Department created successfully", data: { department } });
  } catch (error) {
    next(error);
  }
};

const updateDepartment = async (req, res, next) => {
  try {
    const existing = await prisma.department.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Department not found" });
    const department = await prisma.department.update({
      where: { id: req.params.id },
      data: {
        ...(req.body.name !== undefined && { name: req.body.name }),
        ...(req.body.status !== undefined && { status: boolValue(req.body.status) }),
      },
    });
    return res.status(200).json({ success: true, message: "Department updated successfully", data: { department } });
  } catch (error) {
    next(error);
  }
};

const deleteDepartment = async (req, res, next) => {
  try {
    const existing = await prisma.department.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Department not found" });
    await prisma.department.delete({ where: { id: req.params.id } });
    return res.status(200).json({ success: true, message: "Department deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getPositions = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const { search = "", status, page = 1, limit = 10 } = req.query;
    const safePage = Math.max(Number(page), 1);
    const safeLimit = Math.max(Number(limit), 1);
    const where = {
      companyId: req.user.companyId,
      ...(status && status !== "all" && { status: boolValue(status) }),
      ...(search && { title: { contains: search, mode: "insensitive" } }),
    };
    const [positions, total, activeCount] = await Promise.all([
      prisma.position.findMany({ where, skip: (safePage - 1) * safeLimit, take: safeLimit, orderBy: { createdAt: "desc" }, include: { _count: { select: { employees: true } } } }),
      prisma.position.count({ where }),
      prisma.position.count({ where: { companyId: req.user.companyId, status: true } }),
    ]);
    return res.status(200).json({ success: true, message: "Designations fetched successfully", data: { positions, designations: positions, items: positions, summary: { totalPositions: total, activePositions: activeCount }, pagination: getPagination(safePage, safeLimit, total) } });
  } catch (error) {
    next(error);
  }
};

const createPosition = async (req, res, next) => {
  try {
    const position = await prisma.position.create({ data: { companyId: req.user.companyId, title: req.body.title, status: boolValue(req.body.status, true) } });
    return res.status(201).json({ success: true, message: "Designation created successfully", data: { position } });
  } catch (error) {
    next(error);
  }
};

const updatePosition = async (req, res, next) => {
  try {
    const existing = await prisma.position.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Designation not found" });
    const position = await prisma.position.update({ where: { id: req.params.id }, data: { ...(req.body.title !== undefined && { title: req.body.title }), ...(req.body.status !== undefined && { status: boolValue(req.body.status) }) } });
    return res.status(200).json({ success: true, message: "Designation updated successfully", data: { position } });
  } catch (error) {
    next(error);
  }
};

const deletePosition = async (req, res, next) => {
  try {
    const existing = await prisma.position.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Designation not found" });
    await prisma.position.delete({ where: { id: req.params.id } });
    return res.status(200).json({ success: true, message: "Designation deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getEmployees = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const { search = "", departmentId, positionId, status, page = 1, limit = 10 } = req.query;
    const safePage = Math.max(Number(page), 1);
    const safeLimit = Math.max(Number(limit), 1);
    const where = {
      companyId: req.user.companyId,
      ...(departmentId && departmentId !== "all" && { departmentId }),
      ...(positionId && positionId !== "all" && { positionId }),
      ...(status && status !== "all" && { status: normalizeEnum(status, EMPLOYEE_STATUSES, "ACTIVE") }),
      ...(search && {
        OR: [
          { employeeNo: { contains: search, mode: "insensitive" } },
          { fullName: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const [employees, total, active, inactive, terminated] = await Promise.all([
      prisma.employee.findMany({ where, skip: (safePage - 1) * safeLimit, take: safeLimit, orderBy: { createdAt: "desc" }, include: employeeRelations }),
      prisma.employee.count({ where }),
      prisma.employee.count({ where: { companyId: req.user.companyId, status: "ACTIVE" } }),
      prisma.employee.count({ where: { companyId: req.user.companyId, status: "INACTIVE" } }),
      prisma.employee.count({ where: { companyId: req.user.companyId, status: "TERMINATED" } }),
    ]);

    return res.status(200).json({ success: true, message: "Employees fetched successfully", data: { employees: employees.map(normalizeDecimalRow), items: employees.map(normalizeDecimalRow), summary: { totalEmployees: total, activeEmployees: active, inactiveEmployees: inactive, terminatedEmployees: terminated }, pagination: getPagination(safePage, safeLimit, total) } });
  } catch (error) {
    next(error);
  }
};

// An omitted shift preserves legacy behavior; null/empty clears the assignment.
const normalizeEmployeeShiftId = (value) => {
  if (value === undefined || value === null) return value;
  if (typeof value !== "string" || value.length > 200) {
    const error = new Error("Invalid shift ID");
    error.statusCode = 400;
    throw error;
  }
  return value.trim() || null;
};

// Lock the selected shift until the employee write completes. The database
// composite foreign key independently enforces company isolation.
const persistEmployeeWithShift = (companyId, shiftId, persist) => {
  if (!shiftId) return persist(prisma);
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRawUnsafe(
      `SELECT "id" FROM "Shift" WHERE "companyId" = $1 AND "id" = $2 AND "status" = TRUE FOR SHARE`,
      companyId,
      shiftId
    );
    if (!rows.length) {
      const error = new Error("Active shift not found for this company");
      error.statusCode = 400;
      throw error;
    }
    return persist(tx);
  });
};

const employeeRelations = {
  department: true,
  position: true,
  shift: { select: { id: true, name: true, startTime: true, endTime: true, status: true, lateGraceMinutes: true } },
};

const createEmployee = async (req, res, next) => {
  try {
    const shiftId = normalizeEmployeeShiftId(req.body.shiftId);
    await validateEmployeeReferences(prisma, req.user.companyId, req.body);
    const employeeNo = req.body.employeeNo || `EMP-${Date.now().toString().slice(-6)}`;
    const employee = await persistWithManagedImage({
      file: getUploadedFile(req, ["photo"]),
      bodyImage: getBodyImageValue(req.body, ["photoUrl", "photo"]),
      companyId: req.user.companyId,
      entity: "employees",
      context: { employeeNo, employeeName: req.body.fullName },
      persist: ({ image: photoValue }) =>
        persistEmployeeWithShift(req.user.companyId, shiftId, (db) => db.employee.create({
          data: {
            companyId: req.user.companyId,
            employeeNo,
            fullName: req.body.fullName,
            photo: photoValue,
            email: req.body.email || null,
            phone: req.body.phone || null,
            startDate: toDate(req.body.startDate),
            departmentId: req.body.departmentId || null,
            positionId: req.body.positionId || null,
            ...(shiftId !== undefined && { shiftId }),
            monthlySalary: req.body.monthlySalary ? Number(req.body.monthlySalary) : null,
            employmentType: normalizeEnum(req.body.employmentType, EMPLOYMENT_TYPES, "FULL_TIME"),
            streetAddress: req.body.streetAddress || null,
            city: req.body.city || null,
            state: req.body.state || null,
            zipCode: req.body.zipCode || null,
            country: req.body.country || null,
            emergencyContactName: req.body.emergencyContactName || null,
            emergencyRelationship: req.body.emergencyRelationship || null,
            emergencyPhone: req.body.emergencyPhone || null,
            notes: req.body.notes || null,
            status: normalizeEnum(req.body.status, EMPLOYEE_STATUSES, "ACTIVE"),
          },
          include: employeeRelations,
        })),
    });
    return res.status(201).json({ success: true, message: "Employee created successfully", data: { employee: employeeMutationForActor(normalizeDecimalRow(employee), req.user) } });
  } catch (error) {
    next(error);
  }
};

const updateEmployee = async (req, res, next) => {
  try {
    const existing = await prisma.employee.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Employee not found" });
    const shiftId = normalizeEmployeeShiftId(req.body.shiftId);
    await validateEmployeeReferences(prisma, req.user.companyId, req.body);
    const data = {
      ...(shiftId !== undefined && { shiftId }),
      ...(req.body.employeeNo !== undefined && { employeeNo: req.body.employeeNo }),
      ...(req.body.fullName !== undefined && { fullName: req.body.fullName }),
      ...(req.body.email !== undefined && { email: req.body.email || null }),
      ...(req.body.phone !== undefined && { phone: req.body.phone || null }),
      ...(req.body.startDate !== undefined && { startDate: toDate(req.body.startDate) }),
      ...(req.body.departmentId !== undefined && { departmentId: req.body.departmentId || null }),
      ...(req.body.positionId !== undefined && { positionId: req.body.positionId || null }),
      ...(req.body.monthlySalary !== undefined && { monthlySalary: req.body.monthlySalary ? Number(req.body.monthlySalary) : null }),
      ...(req.body.employmentType !== undefined && { employmentType: normalizeEnum(req.body.employmentType, EMPLOYMENT_TYPES, "FULL_TIME") }),
      ...(req.body.streetAddress !== undefined && { streetAddress: req.body.streetAddress || null }),
      ...(req.body.city !== undefined && { city: req.body.city || null }),
      ...(req.body.state !== undefined && { state: req.body.state || null }),
      ...(req.body.zipCode !== undefined && { zipCode: req.body.zipCode || null }),
      ...(req.body.country !== undefined && { country: req.body.country || null }),
      ...(req.body.emergencyContactName !== undefined && { emergencyContactName: req.body.emergencyContactName || null }),
      ...(req.body.emergencyRelationship !== undefined && { emergencyRelationship: req.body.emergencyRelationship || null }),
      ...(req.body.emergencyPhone !== undefined && { emergencyPhone: req.body.emergencyPhone || null }),
      ...(req.body.notes !== undefined && { notes: req.body.notes || null }),
      ...(req.body.status !== undefined && { status: normalizeEnum(req.body.status, EMPLOYEE_STATUSES, "ACTIVE") }),
    };

    const employee = await persistWithManagedImage({
      file: getUploadedFile(req, ["photo"]),
      bodyImage: getBodyImageValue(req.body, ["photoUrl", "photo"]),
      existingImage: existing.photo,
      companyId: existing.companyId,
      entity: "employees",
      publicId: existing.id,
      context: {
        employeeId: existing.id,
        employeeNo: data.employeeNo || existing.employeeNo,
      },
      persist: ({ image: photoValue, imageChanged }) =>
        persistEmployeeWithShift(req.user.companyId, shiftId, (db) => db.employee.update({
          where: { id: req.params.id, companyId: req.user.companyId },
          data: {
            ...data,
            ...(imageChanged && { photo: photoValue }),
          },
          include: employeeRelations,
        })),
    });
    return res.status(200).json({ success: true, message: "Employee updated successfully", data: { employee: employeeMutationForActor(normalizeDecimalRow(employee), req.user) } });
  } catch (error) {
    next(error);
  }
};

const deleteEmployee = async (req, res, next) => {
  try {
    const existing = await prisma.employee.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Employee not found" });
    await prisma.employee.delete({ where: { id: req.params.id } });
    await deleteManagedImageAfterRecordDelete(existing.photo);
    return res.status(200).json({ success: true, message: "Employee deleted successfully" });
  } catch (error) {
    next(error);
  }
};

// Attendance filters need employee identity choices, not full HRM options.
const getAttendanceOptions = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const employees = await prisma.employee.findMany({ where: { companyId: req.user.companyId }, select: employeeLookupSelect, orderBy: { fullName: "asc" } });
    return res.status(200).json({ success: true, message: "Attendance options fetched successfully", data: { employees } });
  } catch (error) { next(error); }
};

const getAttendance = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const { search = "", employeeId, status, startDate, endDate, page = 1, limit = 10 } = req.query;
    const safePage = Math.max(Number(page), 1);
    const safeLimit = Math.max(Number(limit), 1);

    const companyId = req.user.companyId;
    const dateWhere = dashboardDateWhere(startDate, endDate, getDateWhere(startDate, endDate, "date"));

    const baseWhere = {
      companyId,
      ...(employeeId && employeeId !== "all" && { employeeId }),
      ...dateWhere,
      ...(search && { employee: { is: { fullName: { contains: search, mode: "insensitive" } } } }),
    };

    const where = {
      ...baseWhere,
      ...(status && status !== "all" && { status: normalizeEnum(status, ATTENDANCE_STATUSES, "PRESENT") }),
    };

    const [attendance, total, staffSummary] = await Promise.all([
      prisma.attendance.findMany({
        where,
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        orderBy: [{ date: "desc" }, { id: "asc" }],
        include: { employee: canViewEmployees(req.user) ? { include: { department: true, position: true } } : { select: attendanceEmployeeSelect } },
      }),
      prisma.attendance.count({ where }),
      dashboardStaffSummary(prisma, {
        companyId,
        ...(employeeId && employeeId !== "all" && { id: employeeId }),
        ...(search && { fullName: { contains: search, mode: "insensitive" } }),
      }, dateWhere),
    ]);

    const asOf = new Date();
    const mappedAttendance = attendance.map(row => ({ ...normalizeDecimalRow(row), dashboard: attendanceDashboard(row, asOf) }));

    return res.status(200).json({
      success: true,
      message: "Attendance fetched successfully",
      data: {
        asOf: asOf.toISOString(),
        dashboardPage: dashboardPageSummary(mappedAttendance),
        attendance: mappedAttendance,
        items: mappedAttendance,
        summary: {
          ...staffSummary,
          totalAttendance: total,
          selectedDate: startDate || null,
        },
        pagination: getPagination(safePage, safeLimit, total),
      },
    });
  } catch (error) {
    next(error);
  }
};

const createAttendance = async (req, res, next) => {
  try {
    validateMode(req.body);
    const attendance = await attendanceTransaction(prisma, async db => {
      if (req.body.calculationMode === "SHIFT") return createCalculated(db, req.user.companyId, req.body, new Date());
      const date = formatDateOnly(req.body.date);
      await requireEmployee(db, req.user.companyId, req.body.employeeId);
      await guardManualTarget(db, req.user.companyId, req.body.employeeId, date, req.body.date);
      const values = {
        checkIn: toDateOrNull(req.body.checkIn),
        checkOut: toDateOrNull(req.body.checkOut),
        workMinutes: resolveWorkMinutes(req.body),
        location: req.body.location || null,
        status: normalizeEnum(req.body.status, ATTENDANCE_STATUSES, "PRESENT"),
      };
      const identity = { companyId: req.user.companyId, employeeId: req.body.employeeId, date };
      // Create-only actors must never overwrite an existing attendance record.
      // A plain insert also closes the race between an existence check and a write.
      if (!hasPermission(req.user, "hrm.attendance.update")) {
        const existing = await db.attendance.findFirst({ where: identity, select: { id: true } });
        if (existing) throw Object.assign(new Error("Attendance already exists; update permission is required"), { statusCode: 409 });
        return db.attendance.create({ data: { ...identity, ...values }, include: { employee: true } });
      }
      return db.attendance.upsert({
        where: { companyId_employeeId_date: identity },
        update: values,
        create: { ...identity, ...values },
        include: { employee: true },
      });
    });
    return res.status(201).json({ success: true, message: "Attendance saved successfully", data: { attendance: hasPermission(req.user, "hrm.attendance.view") ? attendanceEmployeeForActor(attendance, req.user) : { id: attendance.id } } });
  } catch (error) {
    next(error);
  }
};

const updateAttendance = async (req, res, next) => {
  try {
    validateMode(req.body);
    const attendance = await attendanceTransaction(prisma, async db => {
      const existing = await db.attendance.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
      if (!existing) return null;
      if (existing.shiftSnapshot) return updateCalculated(db, req.user.companyId, existing, req.body, new Date());
      if (req.body.calculationMode === "SHIFT") throw Object.assign(new Error("Legacy attendance cannot be converted without historical shift evidence"), { statusCode: 409 });
      const employeeId = req.body.employeeId !== undefined ? req.body.employeeId : existing.employeeId;
      const date = req.body.date !== undefined ? formatDateOnly(req.body.date) : existing.date;
      await requireEmployee(db, req.user.companyId, employeeId);
      if (req.body.date !== undefined || req.body.employeeId !== undefined) await guardManualTarget(db, req.user.companyId, employeeId, date, req.body.date);
      const nextCheckIn = req.body.checkIn !== undefined ? req.body.checkIn : existing.checkIn;
      const nextCheckOut = req.body.checkOut !== undefined ? req.body.checkOut : existing.checkOut;
      const shouldUpdateWorkMinutes =
        req.body.workMinutes !== undefined ||
        req.body.checkIn !== undefined ||
        req.body.checkOut !== undefined;

      return db.attendance.update({
        where: { id: req.params.id, companyId: req.user.companyId },
        data: {
          ...(req.body.employeeId !== undefined && { employeeId: req.body.employeeId }),
          ...(req.body.date !== undefined && { date: formatDateOnly(req.body.date) }),
          ...(req.body.checkIn !== undefined && { checkIn: toDateOrNull(req.body.checkIn) }),
          ...(req.body.checkOut !== undefined && { checkOut: toDateOrNull(req.body.checkOut) }),
          ...(shouldUpdateWorkMinutes && {
            workMinutes: resolveWorkMinutes({
              checkIn: nextCheckIn,
              checkOut: nextCheckOut,
              workMinutes: req.body.workMinutes,
            }),
          }),
          ...(req.body.location !== undefined && { location: req.body.location || null }),
          ...(req.body.status !== undefined && { status: normalizeEnum(req.body.status, ATTENDANCE_STATUSES, "PRESENT") }),
        },
        include: { employee: true },
      });
    });
    if (!attendance) return res.status(404).json({ success: false, message: "Attendance not found" });
    return res.status(200).json({ success: true, message: "Attendance updated successfully", data: { attendance: hasPermission(req.user, "hrm.attendance.view") ? attendanceEmployeeForActor(attendance, req.user) : { id: attendance.id } } });
  } catch (error) {
    next(error);
  }
};

const deleteAttendance = async (req, res, next) => {
  try {
    const deleted = await attendanceTransaction(prisma, async db => {
      const existing = await db.attendance.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
      if (!existing) return false;
      if (existing.shiftSnapshot) throw Object.assign(new Error("Calculated attendance requires an audited correction"), { statusCode: 409 });
      await db.attendance.delete({ where: { id: req.params.id, companyId: req.user.companyId } });
      return true;
    });
    if (!deleted) return res.status(404).json({ success: false, message: "Attendance not found" });
    return res.status(200).json({ success: true, message: "Attendance deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getShifts = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    await ensureHrmTables();
    const { page, limit } = getPaging(req);
    const result = await rawList({ table: "Shift", companyId: req.user.companyId, search: req.query.search, searchFields: ["name", "startTime", "endTime"], status: req.query.status, page, limit, orderBy: '"createdAt" DESC' });
    const active = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM "Shift" WHERE "companyId" = $1 AND "status" = TRUE`, req.user.companyId);
    return res.status(200).json({ success: true, message: "Shifts fetched successfully", data: { shifts: result.rows, items: result.rows, summary: { totalShifts: result.total, activeShifts: Number(active?.[0]?.count || 0) }, pagination: getPagination(page, limit, result.total) } });
  } catch (error) {
    next(error);
  }
};

// Accept JSON numbers and decimal digit strings from the existing HRM form.
const parseShiftMinutes = (value, fallback, label, max) => {
  if (value === undefined) return fallback;
  const numeric = typeof value === "number" ? value
    : typeof value === "string" && /^[0-9]+$/.test(value.trim()) ? Number(value.trim()) : NaN;
  if (!Number.isInteger(numeric) || numeric < 0 || numeric > max) {
    const error = new Error(`${label} must be a whole number from 0 to ${max} minutes`);
    error.statusCode = 400;
    throw error;
  }
  return numeric;
};

const parseLateGraceMinutes = (value, fallback) => parseShiftMinutes(value, fallback, "Late entry grace period", 120);

const parseAttendanceWindows = (body, creating) => ({
  earlyCheckInMinutes: parseShiftMinutes(body.earlyCheckInMinutes, creating ? 30 : null, "Early check-in allowance", 120),
  maxLateCheckInMinutes: parseShiftMinutes(body.maxLateCheckInMinutes, creating ? 120 : null, "Maximum late check-in", 720),
  earlyExitGraceMinutes: parseShiftMinutes(body.earlyExitGraceMinutes, creating ? 0 : null, "Early exit grace period", 120),
  maxLateCheckOutMinutes: parseShiftMinutes(body.maxLateCheckOutMinutes, creating ? 120 : null, "Maximum late check-out", 720),
});

const invalidCheckInWindow = () => {
  const error = new Error("Maximum late check-in must be at least the entry grace period");
  error.statusCode = 400;
  return error;
};

const createShift = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const id = randomUUID();
    const workingHours = req.body.workingHours || 8;
    const lateGraceMinutes = parseLateGraceMinutes(req.body.lateGraceMinutes, 30);
    const windows = parseAttendanceWindows(req.body, true);
    if (windows.maxLateCheckInMinutes < lateGraceMinutes) throw invalidCheckInWindow();
    const rows = await prisma.$queryRawUnsafe(
      `INSERT INTO "Shift" ("id", "companyId", "name", "startTime", "endTime", "breakMinutes", "workingHours", "status", "createdById", "earlyCheckInMinutes", "maxLateCheckInMinutes", "earlyExitGraceMinutes", "maxLateCheckOutMinutes", "lateGraceMinutes") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      id,
      req.user.companyId,
      req.body.name,
      req.body.startTime || "09:00",
      req.body.endTime || "18:00",
      Number(req.body.breakMinutes || 60),
      Number(workingHours),
      boolValue(req.body.status, true),
      req.user.id,
      windows.earlyCheckInMinutes,
      windows.maxLateCheckInMinutes,
      windows.earlyExitGraceMinutes,
      windows.maxLateCheckOutMinutes,
      lateGraceMinutes
    );
    return res.status(201).json({ success: true, message: "Shift created successfully", data: { shift: normalizeDecimalRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const updateShift = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const lateGraceMinutes = parseLateGraceMinutes(req.body.lateGraceMinutes, null);
    const windows = parseAttendanceWindows(req.body, false);
    if (windows.maxLateCheckInMinutes !== null && lateGraceMinutes !== null && windows.maxLateCheckInMinutes < lateGraceMinutes) throw invalidCheckInWindow();
    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "Shift" SET "name"=COALESCE($3,"name"), "startTime"=COALESCE($4,"startTime"), "endTime"=COALESCE($5,"endTime"), "breakMinutes"=COALESCE($6,"breakMinutes"), "workingHours"=COALESCE($7,"workingHours"), "status"=COALESCE($8,"status"), "earlyCheckInMinutes"=COALESCE($9,"earlyCheckInMinutes"), "maxLateCheckInMinutes"=COALESCE($10,"maxLateCheckInMinutes"), "earlyExitGraceMinutes"=COALESCE($11,"earlyExitGraceMinutes"), "maxLateCheckOutMinutes"=COALESCE($12,"maxLateCheckOutMinutes"), "lateGraceMinutes"=COALESCE($13,"lateGraceMinutes"), "updatedAt"=NOW() WHERE "id"=$1 AND "companyId"=$2 AND COALESCE($10,"maxLateCheckInMinutes") >= COALESCE($13,"lateGraceMinutes") RETURNING *`,
      req.params.id,
      req.user.companyId,
      req.body.name ?? null,
      req.body.startTime ?? null,
      req.body.endTime ?? null,
      req.body.breakMinutes !== undefined ? Number(req.body.breakMinutes) : null,
      req.body.workingHours !== undefined ? Number(req.body.workingHours) : null,
      req.body.status !== undefined ? boolValue(req.body.status) : null,
      windows.earlyCheckInMinutes,
      windows.maxLateCheckInMinutes,
      windows.earlyExitGraceMinutes,
      windows.maxLateCheckOutMinutes,
      lateGraceMinutes
    );
    if (!rows.length) {
      const existing = await prisma.$queryRawUnsafe(`SELECT "id" FROM "Shift" WHERE "id"=$1 AND "companyId"=$2`, req.params.id, req.user.companyId);
      if (existing.length) throw invalidCheckInWindow();
      return res.status(404).json({ success: false, message: "Shift not found" });
    }
    return res.status(200).json({ success: true, message: "Shift updated successfully", data: { shift: normalizeDecimalRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const deleteShift = async (req, res, next) => {
  try {
    const result = await prisma.shift.deleteMany({
      where: { id: req.params.id, companyId: req.user.companyId },
    });
    if (!result.count) return res.status(404).json({ success: false, message: "Shift not found" });
    return res.status(200).json({ success: true, message: "Shift deleted successfully" });
  } catch (error) {
    if (error.code === "P2003") {
      return res.status(409).json({ success: false, message: "Shift is assigned to employees; unassign them first" });
    }
    next(error);
  }
};

const deleteRaw = (table, label) => async (req, res, next) => {
  try {
    await ensureHrmTables();
    await prisma.$executeRawUnsafe(`DELETE FROM "${table}" WHERE "id" = $1 AND "companyId" = $2`, req.params.id, req.user.companyId);
    return res.status(200).json({ success: true, message: `${label} deleted successfully` });
  } catch (error) {
    next(error);
  }
};

const getLeaveOptions = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const employees = await prisma.employee.findMany({ where: { companyId: req.user.companyId }, select: employeeLookupSelect, orderBy: { fullName: "asc" } });
    return res.status(200).json({ success: true, message: "Leave options fetched successfully", data: { employees } });
  } catch (error) { next(error); }
};

const leaveMutationForActor = (row, actor) => hasPermission(actor, "hrm.leaves.view") ? normalizeDecimalRow(row) : { id: row.id };

const getLeaves = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    await ensureHrmTables();
    const { page, limit } = getPaging(req);
    const extraWhere = [];
    if (req.query.employeeId && req.query.employeeId !== "all") extraWhere.push({ sql: '"employeeId" = ?', value: req.query.employeeId });
    const result = await rawList({ table: "LeaveRequest", companyId: req.user.companyId, search: req.query.search, searchFields: ["leaveType", "reason", "status"], status: req.query.status, statusField: "status", startDate: req.query.startDate, endDate: req.query.endDate, dateField: "startDate", page, limit, extraWhere, orderBy: '"startDate" DESC' });
    const employees = await prisma.employee.findMany({ where: { companyId: req.user.companyId }, select: { id: true, fullName: true, employeeNo: true } });
    const employeeMap = new Map(employees.map((e) => [e.id, e]));
    const leaves = result.rows.map((row) => ({ ...row, employee: employeeMap.get(row.employeeId) || null }));
    const pending = leaves.filter((item) => item.status === "PENDING").length;
    const approved = leaves.filter((item) => item.status === "APPROVED").length;
    return res.status(200).json({ success: true, message: "Leaves fetched successfully", data: { leaves, items: leaves, summary: { totalLeaves: result.total, pendingLeaves: pending, approvedLeaves: approved }, pagination: getPagination(page, limit, result.total) } });
  } catch (error) {
    next(error);
  }
};

const createLeave = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const id = randomUUID();
    const rows = await prisma.$queryRawUnsafe(
      `INSERT INTO "LeaveRequest" ("id", "companyId", "employeeId", "leaveType", "startDate", "endDate", "totalDays", "reason", "status", "createdById") SELECT $1,$2,e."id",$4,$5,$6,$7,$8,$9,$10 FROM "Employee" e WHERE e."id"=$3 AND e."companyId"=$2 RETURNING *`,
      id,
      req.user.companyId,
      req.body.employeeId,
      req.body.leaveType || "CASUAL",
      toDate(req.body.startDate),
      toDate(req.body.endDate),
      Number(req.body.totalDays || 1),
      req.body.reason || null,
      normalizeEnum(req.body.status, LEAVE_STATUSES, "PENDING"),
      req.user.id
    );
    if (!rows.length) return res.status(404).json({ success: false, message: "Employee not found for this company" });
    return res.status(201).json({ success: true, message: "Leave created successfully", data: { leave: leaveMutationForActor(rows[0], req.user) } });
  } catch (error) {
    next(error);
  }
};

const updateLeave = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "LeaveRequest" SET "employeeId"=COALESCE($3,"employeeId"), "leaveType"=COALESCE($4,"leaveType"), "startDate"=COALESCE($5,"startDate"), "endDate"=COALESCE($6,"endDate"), "totalDays"=COALESCE($7,"totalDays"), "reason"=COALESCE($8,"reason"), "status"=COALESCE($9,"status"), "updatedAt"=NOW() WHERE "id"=$1 AND "companyId"=$2 AND ($3::text IS NULL OR EXISTS (SELECT 1 FROM "Employee" e WHERE e."id"=$3 AND e."companyId"=$2)) RETURNING *`,
      req.params.id,
      req.user.companyId,
      req.body.employeeId ?? null,
      req.body.leaveType ?? null,
      req.body.startDate ? toDate(req.body.startDate) : null,
      req.body.endDate ? toDate(req.body.endDate) : null,
      req.body.totalDays !== undefined ? Number(req.body.totalDays) : null,
      req.body.reason ?? null,
      req.body.status !== undefined ? normalizeEnum(req.body.status, LEAVE_STATUSES, "PENDING") : null
    );
    if (!rows.length) return res.status(404).json({ success: false, message: "Leave or employee not found for this company" });
    return res.status(200).json({ success: true, message: "Leave updated successfully", data: { leave: leaveMutationForActor(rows[0], req.user) } });
  } catch (error) {
    next(error);
  }
};

const getHolidays = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    await ensureHrmTables();
    const { page, limit } = getPaging(req);
    const result = await rawList({ table: "Holiday", companyId: req.user.companyId, search: req.query.search, searchFields: ["title", "type", "note"], status: req.query.status, startDate: req.query.startDate, endDate: req.query.endDate, dateField: "holidayDate", page, limit, orderBy: '"holidayDate" DESC' });
    const active = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM "Holiday" WHERE "companyId" = $1 AND "status" = TRUE`, req.user.companyId);
    return res.status(200).json({ success: true, message: "Holidays fetched successfully", data: { holidays: result.rows, items: result.rows, summary: { totalHolidays: result.total, activeHolidays: Number(active?.[0]?.count || 0) }, pagination: getPagination(page, limit, result.total) } });
  } catch (error) {
    next(error);
  }
};

const createHoliday = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const id = randomUUID();
    const rows = await prisma.$queryRawUnsafe(
      `INSERT INTO "Holiday" ("id", "companyId", "title", "holidayDate", "type", "note", "status", "createdById") VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      id,
      req.user.companyId,
      req.body.title,
      toDate(req.body.holidayDate),
      req.body.type || "PUBLIC",
      req.body.note || null,
      boolValue(req.body.status, true),
      req.user.id
    );
    return res.status(201).json({ success: true, message: "Holiday created successfully", data: { holiday: normalizeDecimalRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const updateHoliday = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "Holiday" SET "title"=COALESCE($3,"title"), "holidayDate"=COALESCE($4,"holidayDate"), "type"=COALESCE($5,"type"), "note"=COALESCE($6,"note"), "status"=COALESCE($7,"status"), "updatedAt"=NOW() WHERE "id"=$1 AND "companyId"=$2 RETURNING *`,
      req.params.id,
      req.user.companyId,
      req.body.title ?? null,
      req.body.holidayDate ? toDate(req.body.holidayDate) : null,
      req.body.type ?? null,
      req.body.note ?? null,
      req.body.status !== undefined ? boolValue(req.body.status) : null
    );
    if (!rows.length) return res.status(404).json({ success: false, message: "Holiday not found" });
    return res.status(200).json({ success: true, message: "Holiday updated successfully", data: { holiday: normalizeDecimalRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const getPayrollOptions = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const employees = await prisma.employee.findMany({ where: { companyId: req.user.companyId }, select: employeeLookupSelect, orderBy: { fullName: "asc" } });
    return res.status(200).json({ success: true, message: "Payroll options fetched successfully", data: { employees } });
  } catch (error) { next(error); }
};

const payrollMutationForActor = (row, actor) => hasPermission(actor, "hrm.payroll.view") ? normalizeDecimalRow(publicPayroll(row)) : { id: row.id };

const getPayrolls = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    await ensureHrmTables();
    const { page, limit } = getPaging(req);
    const extraWhere = [];
    if (req.query.employeeId && req.query.employeeId !== "all") extraWhere.push({ sql: '"employeeId" = ?', value: req.query.employeeId });
    const result = await rawList({ table: "Payroll", companyId: req.user.companyId, search: req.query.search, searchFields: ["payrollMonth", "paymentStatus", "note"], status: req.query.status, statusField: "paymentStatus", page, limit, extraWhere, orderBy: '"createdAt" DESC' });
    const employees = await prisma.employee.findMany({ where: { companyId: req.user.companyId }, select: { id: true, fullName: true, employeeNo: true } });
    const employeeMap = new Map(employees.map((e) => [e.id, e]));
    const payrolls = result.rows.map((row) => ({ ...publicPayroll(row), employee: employeeMap.get(row.employeeId) || null }));
    const totalNetSalary = payrolls.reduce((sum, item) => sum + toNumber(item.netSalary), 0);
    const paid = payrolls.filter((item) => item.paymentStatus === "PAID").length;
    return res.status(200).json({ success: true, message: "Payroll fetched successfully", data: { payrolls, items: payrolls, summary: { totalPayrolls: result.total, paidPayrolls: paid, totalNetSalary }, pagination: getPagination(page, limit, result.total) } });
  } catch (error) {
    next(error);
  }
};

const createPayroll = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const id = randomUUID();
    const basicSalary = Number(req.body.basicSalary || 0);
    const allowances = Number(req.body.allowances || 0);
    const deductions = Number(req.body.deductions || 0);
    const netSalary = req.body.netSalary !== undefined ? Number(req.body.netSalary) : basicSalary + allowances - deductions;
    const rows = await payrollMutation(prisma, async tx => {
      await requireEmployee(tx, req.user.companyId, req.body.employeeId);
      return tx.$queryRawUnsafe(
        `INSERT INTO "Payroll" ("id", "companyId", "employeeId", "payrollMonth", "basicSalary", "allowances", "deductions", "netSalary", "paymentStatus", "paymentDate", "note", "createdById") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        id,
        req.user.companyId,
        req.body.employeeId,
        req.body.payrollMonth,
        basicSalary,
        allowances,
        deductions,
        netSalary,
        normalizeEnum(req.body.paymentStatus, PAYROLL_STATUSES, "PENDING"),
        toDateOrNull(req.body.paymentDate),
        req.body.note || null,
        req.user.id
      );
    });
    return res.status(201).json({ success: true, message: "Payroll created successfully", data: { payroll: payrollMutationForActor(rows[0], req.user) } });
  } catch (error) {
    next(error);
  }
};

const updatePayroll = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const basicSalary = req.body.basicSalary !== undefined ? Number(req.body.basicSalary) : null;
    const allowances = req.body.allowances !== undefined ? Number(req.body.allowances) : null;
    const deductions = req.body.deductions !== undefined ? Number(req.body.deductions) : null;
    const netSalary = req.body.netSalary !== undefined ? Number(req.body.netSalary) : null;
    const rows = await payrollMutation(prisma, async tx => {
      const existing = await lockEditablePayroll(tx, req.user.companyId, req.params.id, "Posted payroll cannot be edited; use accounting reversal instead");
      await requireEmployee(tx, req.user.companyId, req.body.employeeId ?? existing.employeeId);
      return tx.$queryRawUnsafe(
        `UPDATE "Payroll" SET "employeeId"=COALESCE($3,"employeeId"), "payrollMonth"=COALESCE($4,"payrollMonth"), "basicSalary"=COALESCE($5,"basicSalary"), "allowances"=COALESCE($6,"allowances"), "deductions"=COALESCE($7,"deductions"), "netSalary"=COALESCE($8,"netSalary"), "paymentStatus"=COALESCE($9,"paymentStatus"), "paymentDate"=COALESCE($10,"paymentDate"), "note"=COALESCE($11,"note"), "updatedAt"=NOW() WHERE "id"=$1 AND "companyId"=$2 RETURNING *`,
        req.params.id,
        req.user.companyId,
        req.body.employeeId ?? null,
        req.body.payrollMonth ?? null,
        basicSalary,
        allowances,
        deductions,
        netSalary,
        req.body.paymentStatus !== undefined ? normalizeEnum(req.body.paymentStatus, PAYROLL_STATUSES, "PENDING") : null,
        req.body.paymentDate ? toDate(req.body.paymentDate) : null,
        req.body.note ?? null
      );
    });
    if (!rows.length) return res.status(404).json({ success: false, message: "Payroll not found" });
    return res.status(200).json({ success: true, message: "Payroll updated successfully", data: { payroll: payrollMutationForActor(rows[0], req.user) } });
  } catch (error) {
    next(error);
  }
};

const deletePayroll = async (req, res, next) => {
  try {
    await ensureHrmTables();
    await payrollMutation(prisma, async tx => {
      await lockEditablePayroll(tx, req.user.companyId, req.params.id, "Posted payroll cannot be deleted");
      await tx.$executeRawUnsafe(`DELETE FROM "Payroll" WHERE "id"=$1 AND "companyId"=$2`, req.params.id, req.user.companyId);
    });
    return res.status(200).json({ success: true, message: "Payroll deleted successfully" });
  } catch (error) { next(error); }
};

module.exports = {
  getHrmOptions,
  getEmployeeOptions,
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getPositions,
  createPosition,
  updatePosition,
  deletePosition,
  getEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getAttendance,
  getAttendanceOptions,
  createAttendance,
  updateAttendance,
  deleteAttendance,
  getShifts,
  createShift,
  updateShift,
  deleteShift,
  getLeaveOptions,
  getLeaves,
  createLeave,
  updateLeave,
  deleteLeave: deleteRaw("LeaveRequest", "Leave"),
  getHolidays,
  createHoliday,
  updateHoliday,
  deleteHoliday: deleteRaw("Holiday", "Holiday"),
  getPayrollOptions,
  getPayrolls,
  createPayroll,
  updatePayroll,
  deletePayroll,
};
