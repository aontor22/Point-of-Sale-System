const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");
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

let hrmTablesReady = false;

const ensureHrmTables = async () => {
  if (hrmTablesReady) return;

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Shift" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "startTime" TEXT NOT NULL DEFAULT '09:00',
      "endTime" TEXT NOT NULL DEFAULT '18:00',
      "breakMinutes" INTEGER NOT NULL DEFAULT 60,
      "workingHours" NUMERIC(12,2) NOT NULL DEFAULT 8,
      "status" BOOLEAN NOT NULL DEFAULT TRUE,
      "createdById" TEXT NULL,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE ("companyId", "name")
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "LeaveRequest" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT NOT NULL,
      "employeeId" TEXT NOT NULL,
      "leaveType" TEXT NOT NULL DEFAULT 'CASUAL',
      "startDate" TIMESTAMP NOT NULL,
      "endDate" TIMESTAMP NOT NULL,
      "totalDays" NUMERIC(12,2) NOT NULL DEFAULT 1,
      "reason" TEXT NULL,
      "status" TEXT NOT NULL DEFAULT 'PENDING',
      "approvedById" TEXT NULL,
      "createdById" TEXT NULL,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Holiday" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT NOT NULL,
      "title" TEXT NOT NULL,
      "holidayDate" TIMESTAMP NOT NULL,
      "type" TEXT NOT NULL DEFAULT 'PUBLIC',
      "note" TEXT NULL,
      "status" BOOLEAN NOT NULL DEFAULT TRUE,
      "createdById" TEXT NULL,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE ("companyId", "title", "holidayDate")
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Payroll" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT NOT NULL,
      "employeeId" TEXT NOT NULL,
      "payrollMonth" TEXT NOT NULL,
      "basicSalary" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "allowances" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "deductions" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "netSalary" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING',
      "paymentDate" TIMESTAMP NULL,
      "accountingStatus" TEXT NOT NULL DEFAULT 'UNPOSTED',
      "accrualJournalId" TEXT NULL,
      "paymentJournalId" TEXT NULL,
      "accruedAt" TIMESTAMP NULL,
      "accountingPaidAt" TIMESTAMP NULL,
      "paymentMethod" TEXT NULL,
      "bankAccountId" TEXT NULL,
      "note" TEXT NULL,
      "createdById" TEXT NULL,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE ("companyId", "employeeId", "payrollMonth")
    );
  `);

  hrmTablesReady = true;
};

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
    await ensureHrmTables();
    const companyId = req.user.companyId;

    const [departments, positions, employees, shifts] = await Promise.all([
      prisma.department.findMany({ where: { companyId }, orderBy: { name: "asc" } }),
      prisma.position.findMany({ where: { companyId }, orderBy: { title: "asc" } }),
      prisma.employee.findMany({ where: { companyId }, orderBy: { fullName: "asc" }, include: { department: true, position: true } }),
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

const getDepartments = async (req, res, next) => {
  try {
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
      prisma.employee.findMany({ where, skip: (safePage - 1) * safeLimit, take: safeLimit, orderBy: { createdAt: "desc" }, include: { department: true, position: true } }),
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

const createEmployee = async (req, res, next) => {
  try {
    const employeeNo = req.body.employeeNo || `EMP-${Date.now().toString().slice(-6)}`;
    const employee = await persistWithManagedImage({
      file: getUploadedFile(req, ["photo"]),
      bodyImage: getBodyImageValue(req.body, ["photoUrl", "photo"]),
      companyId: req.user.companyId,
      entity: "employees",
      context: { employeeNo, employeeName: req.body.fullName },
      persist: ({ image: photoValue }) =>
        prisma.employee.create({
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
          include: { department: true, position: true },
        }),
    });
    return res.status(201).json({ success: true, message: "Employee created successfully", data: { employee: normalizeDecimalRow(employee) } });
  } catch (error) {
    next(error);
  }
};

const updateEmployee = async (req, res, next) => {
  try {
    const existing = await prisma.employee.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Employee not found" });
    const data = {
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
        prisma.employee.update({
          where: { id: req.params.id },
          data: {
            ...data,
            ...(imageChanged && { photo: photoValue }),
          },
          include: { department: true, position: true },
        }),
    });
    return res.status(200).json({ success: true, message: "Employee updated successfully", data: { employee: normalizeDecimalRow(employee) } });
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

const getAttendance = async (req, res, next) => {
  try {
    const { search = "", employeeId, status, startDate, endDate, page = 1, limit = 10 } = req.query;
    const safePage = Math.max(Number(page), 1);
    const safeLimit = Math.max(Number(limit), 1);

    const companyId = req.user.companyId;
    const dateWhere = getDateWhere(startDate, endDate, "date");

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

    const [attendance, total, totalEmployees, present, absent, late, leave] = await Promise.all([
      prisma.attendance.findMany({
        where,
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        orderBy: { date: "desc" },
        include: { employee: { include: { department: true, position: true } } },
      }),
      prisma.attendance.count({ where }),
      prisma.employee.count({
        where: {
          companyId,
          ...(employeeId && employeeId !== "all" && { id: employeeId }),
          ...(search && { fullName: { contains: search, mode: "insensitive" } }),
        },
      }),
      prisma.attendance.count({ where: { ...baseWhere, status: "PRESENT" } }),
      prisma.attendance.count({ where: { ...baseWhere, status: "ABSENT" } }),
      prisma.attendance.count({ where: { ...baseWhere, status: "LATE" } }),
      prisma.attendance.count({ where: { ...baseWhere, status: "ON_LEAVE" } }),
    ]);

    const attendanceRate = totalEmployees ? present / totalEmployees : 0;
    const mappedAttendance = attendance.map(normalizeDecimalRow);

    return res.status(200).json({
      success: true,
      message: "Attendance fetched successfully",
      data: {
        attendance: mappedAttendance,
        items: mappedAttendance,
        summary: {
          totalEmployees,
          totalAttendance: total,
          present,
          absent,
          late,
          onLeave: leave,
          attendanceRate,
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
    const date = formatDateOnly(req.body.date);
    const attendance = await prisma.attendance.upsert({
      where: { companyId_employeeId_date: { companyId: req.user.companyId, employeeId: req.body.employeeId, date } },
      update: {
        checkIn: toDateOrNull(req.body.checkIn),
        checkOut: toDateOrNull(req.body.checkOut),
        workMinutes: resolveWorkMinutes(req.body),
        location: req.body.location || null,
        status: normalizeEnum(req.body.status, ATTENDANCE_STATUSES, "PRESENT"),
      },
      create: {
        companyId: req.user.companyId,
        employeeId: req.body.employeeId,
        date,
        checkIn: toDateOrNull(req.body.checkIn),
        checkOut: toDateOrNull(req.body.checkOut),
        workMinutes: resolveWorkMinutes(req.body),
        location: req.body.location || null,
        status: normalizeEnum(req.body.status, ATTENDANCE_STATUSES, "PRESENT"),
      },
      include: { employee: true },
    });
    return res.status(201).json({ success: true, message: "Attendance saved successfully", data: { attendance } });
  } catch (error) {
    next(error);
  }
};

const updateAttendance = async (req, res, next) => {
  try {
    const existing = await prisma.attendance.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Attendance not found" });

    const nextCheckIn = req.body.checkIn !== undefined ? req.body.checkIn : existing.checkIn;
    const nextCheckOut = req.body.checkOut !== undefined ? req.body.checkOut : existing.checkOut;
    const shouldUpdateWorkMinutes =
      req.body.workMinutes !== undefined ||
      req.body.checkIn !== undefined ||
      req.body.checkOut !== undefined;

    const attendance = await prisma.attendance.update({
      where: { id: req.params.id },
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
    return res.status(200).json({ success: true, message: "Attendance updated successfully", data: { attendance } });
  } catch (error) {
    next(error);
  }
};

const deleteAttendance = async (req, res, next) => {
  try {
    const existing = await prisma.attendance.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Attendance not found" });
    await prisma.attendance.delete({ where: { id: req.params.id } });
    return res.status(200).json({ success: true, message: "Attendance deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getShifts = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const { page, limit } = getPaging(req);
    const result = await rawList({ table: "Shift", companyId: req.user.companyId, search: req.query.search, searchFields: ["name", "startTime", "endTime"], status: req.query.status, page, limit, orderBy: '"createdAt" DESC' });
    const active = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM "Shift" WHERE "companyId" = $1 AND "status" = TRUE`, req.user.companyId);
    return res.status(200).json({ success: true, message: "Shifts fetched successfully", data: { shifts: result.rows, items: result.rows, summary: { totalShifts: result.total, activeShifts: Number(active?.[0]?.count || 0) }, pagination: getPagination(page, limit, result.total) } });
  } catch (error) {
    next(error);
  }
};

const createShift = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const id = randomUUID();
    const workingHours = req.body.workingHours || 8;
    const rows = await prisma.$queryRawUnsafe(
      `INSERT INTO "Shift" ("id", "companyId", "name", "startTime", "endTime", "breakMinutes", "workingHours", "status", "createdById") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      id,
      req.user.companyId,
      req.body.name,
      req.body.startTime || "09:00",
      req.body.endTime || "18:00",
      Number(req.body.breakMinutes || 60),
      Number(workingHours),
      boolValue(req.body.status, true),
      req.user.id
    );
    return res.status(201).json({ success: true, message: "Shift created successfully", data: { shift: normalizeDecimalRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const updateShift = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "Shift" SET "name"=COALESCE($3,"name"), "startTime"=COALESCE($4,"startTime"), "endTime"=COALESCE($5,"endTime"), "breakMinutes"=COALESCE($6,"breakMinutes"), "workingHours"=COALESCE($7,"workingHours"), "status"=COALESCE($8,"status"), "updatedAt"=NOW() WHERE "id"=$1 AND "companyId"=$2 RETURNING *`,
      req.params.id,
      req.user.companyId,
      req.body.name ?? null,
      req.body.startTime ?? null,
      req.body.endTime ?? null,
      req.body.breakMinutes !== undefined ? Number(req.body.breakMinutes) : null,
      req.body.workingHours !== undefined ? Number(req.body.workingHours) : null,
      req.body.status !== undefined ? boolValue(req.body.status) : null
    );
    if (!rows.length) return res.status(404).json({ success: false, message: "Shift not found" });
    return res.status(200).json({ success: true, message: "Shift updated successfully", data: { shift: normalizeDecimalRow(rows[0]) } });
  } catch (error) {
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

const getLeaves = async (req, res, next) => {
  try {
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
      `INSERT INTO "LeaveRequest" ("id", "companyId", "employeeId", "leaveType", "startDate", "endDate", "totalDays", "reason", "status", "createdById") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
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
    return res.status(201).json({ success: true, message: "Leave created successfully", data: { leave: normalizeDecimalRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const updateLeave = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "LeaveRequest" SET "employeeId"=COALESCE($3,"employeeId"), "leaveType"=COALESCE($4,"leaveType"), "startDate"=COALESCE($5,"startDate"), "endDate"=COALESCE($6,"endDate"), "totalDays"=COALESCE($7,"totalDays"), "reason"=COALESCE($8,"reason"), "status"=COALESCE($9,"status"), "updatedAt"=NOW() WHERE "id"=$1 AND "companyId"=$2 RETURNING *`,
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
    if (!rows.length) return res.status(404).json({ success: false, message: "Leave not found" });
    return res.status(200).json({ success: true, message: "Leave updated successfully", data: { leave: normalizeDecimalRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const getHolidays = async (req, res, next) => {
  try {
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

const getPayrolls = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const { page, limit } = getPaging(req);
    const extraWhere = [];
    if (req.query.employeeId && req.query.employeeId !== "all") extraWhere.push({ sql: '"employeeId" = ?', value: req.query.employeeId });
    const result = await rawList({ table: "Payroll", companyId: req.user.companyId, search: req.query.search, searchFields: ["payrollMonth", "paymentStatus", "note"], status: req.query.status, statusField: "paymentStatus", page, limit, extraWhere, orderBy: '"createdAt" DESC' });
    const employees = await prisma.employee.findMany({ where: { companyId: req.user.companyId }, select: { id: true, fullName: true, employeeNo: true } });
    const employeeMap = new Map(employees.map((e) => [e.id, e]));
    const payrolls = result.rows.map((row) => ({ ...row, employee: employeeMap.get(row.employeeId) || null }));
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
    const rows = await prisma.$queryRawUnsafe(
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
    return res.status(201).json({ success: true, message: "Payroll created successfully", data: { payroll: normalizeDecimalRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const updatePayroll = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const existingRows = await prisma.$queryRawUnsafe(`SELECT "accountingStatus" FROM "Payroll" WHERE "id"=$1 AND "companyId"=$2 LIMIT 1`, req.params.id, req.user.companyId);
    if (!existingRows.length) return res.status(404).json({ success: false, message: "Payroll not found" });
    if (existingRows[0].accountingStatus && existingRows[0].accountingStatus !== "UNPOSTED") return res.status(409).json({ success: false, message: "Posted payroll cannot be edited; use accounting reversal instead" });
    const basicSalary = req.body.basicSalary !== undefined ? Number(req.body.basicSalary) : null;
    const allowances = req.body.allowances !== undefined ? Number(req.body.allowances) : null;
    const deductions = req.body.deductions !== undefined ? Number(req.body.deductions) : null;
    const netSalary = req.body.netSalary !== undefined ? Number(req.body.netSalary) : null;
    const rows = await prisma.$queryRawUnsafe(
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
    if (!rows.length) return res.status(404).json({ success: false, message: "Payroll not found" });
    return res.status(200).json({ success: true, message: "Payroll updated successfully", data: { payroll: normalizeDecimalRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const deletePayroll = async (req, res, next) => {
  try {
    await ensureHrmTables();
    const rows = await prisma.$queryRawUnsafe(`SELECT "accountingStatus" FROM "Payroll" WHERE "id"=$1 AND "companyId"=$2 LIMIT 1`, req.params.id, req.user.companyId);
    if (!rows.length) return res.status(404).json({ success: false, message: "Payroll not found" });
    if (rows[0].accountingStatus && rows[0].accountingStatus !== "UNPOSTED") return res.status(409).json({ success: false, message: "Posted payroll cannot be deleted" });
    await prisma.$executeRawUnsafe(`DELETE FROM "Payroll" WHERE "id"=$1 AND "companyId"=$2`, req.params.id, req.user.companyId);
    return res.status(200).json({ success: true, message: "Payroll deleted successfully" });
  } catch (error) { next(error); }
};

module.exports = {
  getHrmOptions,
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
  createAttendance,
  updateAttendance,
  deleteAttendance,
  getShifts,
  createShift,
  updateShift,
  deleteShift: deleteRaw("Shift", "Shift"),
  getLeaves,
  createLeave,
  updateLeave,
  deleteLeave: deleteRaw("LeaveRequest", "Leave"),
  getHolidays,
  createHoliday,
  updateHoliday,
  deleteHoliday: deleteRaw("Holiday", "Holiday"),
  getPayrolls,
  createPayroll,
  updatePayroll,
  deletePayroll,
};
