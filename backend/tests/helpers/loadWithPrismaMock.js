"use strict";

const path = require("node:path");

const loadWithPrismaMock = (relativeModulePath, prismaMock) => {
  const backendRoot = path.resolve(__dirname, "../..");
  const prismaPath = path.resolve(backendRoot, "src/config/prisma.js");
  const modulePath = path.resolve(backendRoot, relativeModulePath);

  delete require.cache[modulePath];
  require.cache[prismaPath] = {
    id: prismaPath,
    filename: prismaPath,
    loaded: true,
    exports: prismaMock,
    children: [],
    paths: [],
  };

  return require(modulePath);
};

module.exports = {
  loadWithPrismaMock,
};
