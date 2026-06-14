const prisma = require("../../config/prisma");

const PRODUCT_INCLUDE = {
  category: true,
  unit: true,
  brand: true,
  store: true,
  warehouse: true,
};

const SALE_INCLUDE = {
  customer: true,
  store: true,
  warehouse: true,
  items: {
    include: {
      product: true,
    },
  },
  payments: true,
};

const toNumber = (value) => Number(value || 0);

const makeInvoiceNo = () => {
  return `POS-${Date.now()}`;
};

const makeTransactionNo = () => {
  return `TXN-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
};

const normalizeOptionalId = (value) => {
  if (!value || value === "all" || value === "none" || value === "walk-in") {
    return null;
  }

  return value;
};

const getPosOptions = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;

    const [categories, customers, stores, warehouses] = await Promise.all([
      prisma.category.findMany({
        where: {
          companyId,
          status: true,
        },
        orderBy: { name: "asc" },
        include: {
          _count: {
            select: { products: true },
          },
        },
      }),

      prisma.customer.findMany({
        where: {
          companyId,
          status: true,
        },
        orderBy: { name: "asc" },
      }),

      prisma.store.findMany({
        where: {
          companyId,
          status: true,
        },
        orderBy: { name: "asc" },
      }),

      prisma.warehouse.findMany({
        where: {
          companyId,
          status: true,
        },
        orderBy: { name: "asc" },
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: "POS options fetched successfully",
      data: {
        categories,
        customers,
        stores,
        warehouses,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getPosProducts = async (req, res, next) => {
  try {
    const { search, categoryId, storeId, warehouseId, limit = 100 } = req.query;

    const where = {
      companyId: req.user.companyId,
      status: true,
      quantity: { gt: 0 },
      ...(categoryId && categoryId !== "all" && { categoryId }),
      ...(storeId && storeId !== "all" && storeId !== "none" && { storeId }),
      ...(warehouseId && warehouseId !== "all" && warehouseId !== "none" && {
        warehouseId,
      }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { sku: { contains: search, mode: "insensitive" } },
          { itemCode: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const products = await prisma.product.findMany({
      where,
      take: Number(limit),
      orderBy: { createdAt: "desc" },
      include: PRODUCT_INCLUDE,
    });

    return res.status(200).json({
      success: true,
      message: "POS products fetched successfully",
      data: {
        products,
      },
    });
  } catch (error) {
    next(error);
  }
};

const createPosOrder = async (req, res, next) => {
  try {
    const {
      customerId,
      storeId,
      warehouseId,
      status = "COMPLETED",
      paymentMethod = "CASH",
      paidAmount,
      discount = 0,
      tax = 0,
      shipping = 0,
      items = [],
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one product is required",
      });
    }

    const allowedStatuses = [
      "DRAFT",
      "HOLD",
      "COMPLETED",
      "VOID",
      "CANCELLED",
      "RETURNED",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid POS order status",
      });
    }

    const allowedPaymentMethods = [
      "CASH",
      "CARD",
      "SCAN",
      "POINTS",
      "DEPOSIT",
      "CHEQUE",
      "BANK",
      "BKASH",
      "NAGAD",
      "ROCKET",
      "PAYPAL",
      "STRIPE",
      "MULTIPLE",
    ];

    if (!allowedPaymentMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method",
      });
    }

    const productIds = items.map((item) => item.productId);

    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        companyId: req.user.companyId,
        status: true,
      },
    });

    const productMap = new Map(products.map((product) => [product.id, product]));

    for (const item of items) {
      const product = productMap.get(item.productId);

      if (!product) {
        return res.status(404).json({
          success: false,
          message: "Product not found",
        });
      }

      const requestedQty = Number(item.quantity || 0);

      if (requestedQty <= 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid quantity for ${product.name}`,
        });
      }

      if (status === "COMPLETED" && Number(product.quantity || 0) < requestedQty) {
        return res.status(400).json({
          success: false,
          message: `${product.name} has only ${product.quantity} stock available`,
        });
      }
    }

    const saleItems = items.map((item) => {
      const product = productMap.get(item.productId);
      const quantity = Number(item.quantity || 0);
      const price = Number(item.price ?? product.price ?? 0);

      return {
        productId: product.id,
        batchNo: item.batchNo || null,
        quantity,
        price,
        subtotal: quantity * price,
      };
    });

    const subtotal = saleItems.reduce((sum, item) => sum + item.subtotal, 0);
    const discountValue = Number(discount || 0);
    const taxValue = Number(tax || 0);
    const shippingValue = Number(shipping || 0);
    const grandTotal = subtotal + taxValue + shippingValue - discountValue;
    const finalPaidAmount =
      paidAmount !== undefined && paidAmount !== null
        ? Number(paidAmount || 0)
        : status === "COMPLETED"
        ? grandTotal
        : 0;
    const dueAmount = Math.max(grandTotal - finalPaidAmount, 0);
    const normalizedCustomerId = normalizeOptionalId(customerId);
    const normalizedStoreId = normalizeOptionalId(storeId);
    const normalizedWarehouseId = normalizeOptionalId(warehouseId);

    const sale = await prisma.$transaction(async (tx) => {
      const createdSale = await tx.sale.create({
        data: {
          companyId: req.user.companyId,
          storeId: normalizedStoreId,
          warehouseId: normalizedWarehouseId,
          customerId: normalizedCustomerId,
          invoiceNo: makeInvoiceNo(),
          transactionNo: makeTransactionNo(),
          status,
          subtotal,
          tax: taxValue,
          shipping: shippingValue,
          discount: discountValue,
          grandTotal,
          paidAmount: finalPaidAmount,
          dueAmount,
          createdById: req.user.id,
          items: {
            create: saleItems.map((item) => ({
              productId: item.productId,
              batchNo: item.batchNo,
              quantity: item.quantity,
              price: item.price,
              subtotal: item.subtotal,
            })),
          },
          payments:
            status === "COMPLETED"
              ? {
                  create: {
                    companyId: req.user.companyId,
                    paymentMethod,
                    amount: finalPaidAmount,
                    referenceNo: makeTransactionNo(),
                    status: dueAmount > 0 ? "PARTIAL" : "PAID",
                  },
                }
              : undefined,
        },
        include: SALE_INCLUDE,
      });

      if (status === "COMPLETED") {
        for (const item of saleItems) {
          await tx.product.update({
            where: { id: item.productId },
            data: {
              quantity: {
                decrement: item.quantity,
              },
            },
          });

          await tx.stockMovement.create({
            data: {
              companyId: req.user.companyId,
              productId: item.productId,
              warehouseId: normalizedWarehouseId,
              storeId: normalizedStoreId,
              type: "SALE",
              quantity: item.quantity,
              referenceNo: createdSale.invoiceNo,
              note: "POS sale completed",
              createdById: req.user.id,
            },
          });
        }
      }

      return createdSale;
    });

    return res.status(201).json({
      success: true,
      message:
        status === "COMPLETED"
          ? "POS order completed successfully"
          : "POS order saved successfully",
      data: {
        sale,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPosOptions,
  getPosProducts,
  createPosOrder,
};
