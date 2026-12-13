require("dotenv").config();

const isTest = process.env.NODE_ENV === "test";

const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5001,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET || (isTest ? "test-only-secret" : undefined),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "1d",
  // Comma-separated list of allowed browser origins, e.g. "http://localhost:5173,https://app.vercel.app"
  clientUrls: (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean),
};

function assertRequiredEnv() {
  const missing = [];
  if (!env.mongoUri) missing.push("MONGODB_URI");
  if (!env.jwtSecret) missing.push("JWT_SECRET");
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
}

module.exports = { env, assertRequiredEnv };
