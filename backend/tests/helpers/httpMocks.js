"use strict";

const createResponse = () => ({
  statusCode: 200,
  body: undefined,
  headers: {},
  cookiesSet: {},
  cookiesCleared: {},
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.body = payload;
    return this;
  },
  send(payload) {
    this.body = payload;
    return this;
  },
  setHeader(name, value) {
    this.headers[String(name).toLowerCase()] = value;
    return this;
  },
  cookie(name, value, options = {}) {
    this.cookiesSet[name] = { value, options };
    return this;
  },
  clearCookie(name, options = {}) {
    this.cookiesCleared[name] = { options };
    return this;
  },
});

const createNext = () => {
  const calls = [];
  const next = (error) => {
    calls.push(error);
  };

  next.calls = calls;
  return next;
};

module.exports = {
  createResponse,
  createNext,
};
