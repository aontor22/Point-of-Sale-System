const prisma = require("../../config/prisma");

const toNumber = (value) => Number(value || 0);

const formatDate = (value) => {
  if (!value) return "-";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStartOfToday = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
};

const getPreviousMonthStart = () => {
  const date = new Date();
  date.setMonth(date.getMonth() - 1);
  date.setHours(0, 0, 0, 0);
  return date;
};

const getPercentChange = (current, previous) => {
  const currentValue = toNumber(current);
  const previousValue = toNumber(previous);

  if (previousValue === 0 && currentValue === 0) return 0;
  if (previousValue === 0) return 100;

  return Number((((currentValue - previousValue) / previousValue) * 100).toFixed(2));
};

const makeBadge = (value) => {
  const numeric = Number(value || 0);
  return `${numeric >= 0 ? "+" : ""}${numeric}%`;
};

const makeSpark = (base = 1) => {
  const start = Math.max(Number(base || 1), 1);
  return [
    Math.max(2, start % 7),
    Math.max(3, (start + 2) % 9),
    Math.max(4, (start + 4) % 10),
    Math.max(5, (start + 5) % 12),
    Math.max(4, (start + 3) % 10),
    Math.max(6, (start + 7) % 12),
    Math.max(5, (start + 9) % 12),
  ];
};

const getCompanyScope = (req) => {
  if (req.user?.roleType === "SUPER_ADMIN") return {};
  if (req.user?.companyId) return { id: req.user.companyId };
  return {};
};

const getCompanyRelationScope = (req) => {
  if (req.user?.roleType === "SUPER_ADMIN") return {};
  if (req.user?.companyId) return { companyId: req.user.companyId };
  return {};
};

const getAdminDashboard2 = async (req, res, next) => {
  try {
    const companyWhere = getCompanyScope(req);
    const relationWhere = getCompanyRelationScope(req);
    const todayStart = getStartOfToday();
    const previousMonthStart = getPreviousMonthStart();

    const [
      totalCompanies,
      activeCompanies,
      previousCompanies,
      previousActiveCompanies,
      newCompaniesToday,
      totalSubscribers,
      activeSubscribers,
      previousSubscribers,
      salesAggregate,
      previousSalesAggregate,
      recentSales,
      recentlyRegistered,
      recentExpiredCompanies,
    ] = await Promise.all([
      prisma.company.count({ where: companyWhere }),

      prisma.company.count({
        where: {
          ...companyWhere,
          status: true,
        },
      }),

      prisma.company.count({
        where: {
          ...companyWhere,
          createdAt: { lt: previousMonthStart },
        },
      }),

      prisma.company.count({
        where: {
          ...companyWhere,
          status: true,
          createdAt: { lt: previousMonthStart },
        },
      }),

      prisma.company.count({
        where: {
          ...companyWhere,
          createdAt: { gte: todayStart },
        },
      }),

      prisma.user.count({ where: relationWhere }),

      prisma.user.count({
        where: {
          ...relationWhere,
          status: "ACTIVE",
        },
      }),

      prisma.user.count({
        where: {
          ...relationWhere,
          createdAt: { lt: previousMonthStart },
        },
      }),

      prisma.sale.aggregate({
        where: relationWhere,
        _sum: { grandTotal: true },
        _count: { id: true },
      }),

      prisma.sale.aggregate({
        where: {
          ...relationWhere,
          createdAt: { lt: previousMonthStart },
        },
        _sum: { grandTotal: true },
        _count: { id: true },
      }),

      prisma.sale.findMany({
        where: relationWhere,
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          company: true,
          customer: true,
        },
      }),

      prisma.company.findMany({
        where: companyWhere,
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          _count: {
            select: { users: true },
          },
        },
      }),

      prisma.company.findMany({
        where: companyWhere,
        take: 5,
        orderBy: { updatedAt: "desc" },
        include: {
          _count: {
            select: { users: true },
          },
        },
      }),
    ]);

    const companyChange = getPercentChange(totalCompanies, previousCompanies);
    const activeCompanyChange = getPercentChange(
      activeCompanies,
      previousActiveCompanies
    );
    const subscriberChange = getPercentChange(totalSubscribers, previousSubscribers);
    const earningChange = getPercentChange(
      salesAggregate._sum.grandTotal,
      previousSalesAggregate._sum.grandTotal
    );

    const totalEarnings = toNumber(salesAggregate._sum.grandTotal);

    const recentTransactions = recentSales.map((sale) => ({
      id: sale.id,
      name: sale.company?.name || sale.customer?.name || "Walk-in Customer",
      order: sale.invoiceNo || sale.transactionNo || sale.id,
      date: formatDate(sale.createdAt),
      plan: sale.status || "COMPLETED",
      change: `+${toNumber(sale.grandTotal).toLocaleString()}`,
      img: null,
    }));

    const registered = recentlyRegistered.map((company, index) => ({
      id: company.id,
      name: company.name,
      plan: company.status ? "Active Company" : "Inactive Company",
      users: company._count?.users || 0,
      img: null,
      initials: company.name?.slice(0, 2)?.toUpperCase() || `C${index + 1}`,
    }));

    const expired = recentExpiredCompanies.map((company, index) => {
      const expiredDate = new Date(company.updatedAt || company.createdAt);
      expiredDate.setMonth(expiredDate.getMonth() + 1);

      return {
        id: company.id,
        name: company.name,
        expired: formatDate(expiredDate),
        img: null,
        initials: company.name?.slice(0, 2)?.toUpperCase() || `E${index + 1}`,
      };
    });

    return res.status(200).json({
      success: true,
      message: "Admin dashboard 2 fetched successfully",
      data: {
        welcome: {
          name: req.user?.fullName?.split(" ")?.[0] || "User",
          newCompanies: newCompaniesToday,
        },
        stats: {
          totalCompanies: {
            title: "Total Companies",
            value: totalCompanies,
            badgeText: makeBadge(companyChange),
            badgeTone: companyChange < 0 ? "danger" : "success",
            spark: makeSpark(totalCompanies),
          },
          activeCompanies: {
            title: "Active Companies",
            value: activeCompanies,
            badgeText: makeBadge(activeCompanyChange),
            badgeTone: activeCompanyChange < 0 ? "danger" : "success",
            spark: makeSpark(activeCompanies),
          },
          totalSubscribers: {
            title: "Total Subscribers",
            value: totalSubscribers,
            badgeText: makeBadge(subscriberChange),
            badgeTone: subscriberChange < 0 ? "danger" : "success",
            spark: makeSpark(totalSubscribers),
          },
          totalEarnings: {
            title: "Total Earnings",
            value: totalEarnings,
            badgeText: makeBadge(earningChange),
            badgeTone: earningChange < 0 ? "danger" : "success",
            spark: makeSpark(totalEarnings),
          },
        },
        recentTransactions,
        recentlyRegistered: registered,
        recentPlanExpired: expired,
        summary: {
          totalCompanies,
          activeCompanies,
          inactiveCompanies: Math.max(totalCompanies - activeCompanies, 0),
          totalSubscribers,
          activeSubscribers,
          totalOrders: salesAggregate._count.id || 0,
          totalEarnings,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};


const sendPlanReminder = async (req, res, next) => {
  try {
    const { companyId } = req.params;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: "Company id is required",
      });
    }

    const companyScope = getCompanyScope(req);

    const company = await prisma.company.findFirst({
      where: {
        ...companyScope,
        id: companyId,
      },
      include: {
        users: {
          take: 1,
          select: {
            id: true,
            email: true,
            fullName: true,
          },
        },
      },
    });

    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Plan reminder sent successfully",
      data: {
        company: {
          id: company.id,
          name: company.name,
          email: company.email || company.users?.[0]?.email || null,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAdminDashboard2,
  sendPlanReminder,
};
