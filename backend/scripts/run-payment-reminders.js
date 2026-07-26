"use strict";

require("dotenv").config();

const prisma = require("../src/config/prisma");
const {
  runPaymentReminders,
} = require("../src/modules/sale/paymentReminder.scheduler");

const getArgument = (name) => {
  const prefix = `--${name}=`;
  return process.argv.find((item) => item.startsWith(prefix))?.slice(prefix.length) || "";
};

const main = async () => {
  const result = await runPaymentReminders({
    companyId: getArgument("company"),
    maxCompanies: Number(getArgument("max-companies") || 25),
  });

  console.log(JSON.stringify(result, null, 2));
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
