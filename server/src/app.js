const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const routes = require("./routes");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const { env } = require("./config/env");

const app = express();

app.set("trust proxy", 1); // correct client IPs behind Render/other proxies (rate limiting)
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser clients (curl, health checks) and the configured frontend origins
      if (!origin || env.clientUrls.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
  })
);
app.use(express.json({ limit: "100kb" }));
if (env.nodeEnv !== "test") app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));

app.get("/", (_req, res) => res.json({ success: true, data: { name: "IncidentDesk API" } }));
app.use("/api", routes);

// Must come after all routes: JSON 404 for unknown routes, then the central error handler
app.use(notFound);
app.use(errorHandler);

module.exports = app;
