const { env, assertRequiredEnv } = require("../src/config/env");
const { connectDB } = require("../src/config/db");
const app = require("../src/app");

module.exports = async function handler(req, res) {
  try {
    assertRequiredEnv();
    await connectDB(env.mongoUri);
  } catch (error) {
    console.error("Serverless initialization error:", error.message);
    const isHealth = req.url === "/api/health" || req.url?.startsWith("/api/health?");
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    return res.end(
      JSON.stringify({
        success: false,
        ...(isHealth
          ? { data: { status: "degraded", database: "disconnected" } }
          : { error: { message: "Service temporarily unavailable", code: "SERVICE_UNAVAILABLE" } }),
      })
    );
  }

  return app(req, res);
};
