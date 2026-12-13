const { env, assertRequiredEnv } = require("./config/env");
const { connectDB } = require("./config/db");
const app = require("./app");

async function start() {
  try {
    assertRequiredEnv();
    await connectDB(env.mongoUri);
    app.listen(env.port, () => console.log(`IncidentDesk API listening on port ${env.port}`));
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

start();
