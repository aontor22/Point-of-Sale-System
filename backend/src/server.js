require("dotenv").config();

const app = require("./app");

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || "0.0.0.0";

app.listen(PORT, HOST, () => {
  console.log(`Zensoft POS Backend running on ${HOST}:${PORT}`);
});
