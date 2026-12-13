const express = require("express");
const { rateLimit } = require("express-rate-limit");
const mongoose = require("mongoose");

const auth = require("../controllers/auth.controller");
const users = require("../controllers/user.controller");
const incidents = require("../controllers/incident.controller");
const stats = require("../services/stats.service");
const { authenticate, authorize } = require("../middleware/auth");
const { validate, validateObjectId } = require("../middleware/validate");
const s = require("../validators/schemas");
const { ROLES, WORKER_ROLES, COORDINATOR_ROLES } = require("../config/constants");

const router = express.Router();
const id = validateObjectId("id");

// Limits brute-force attempts on login/register (disabled in tests)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  handler: (_req, res) =>
    res.status(429).json({ success: false, error: { message: "Too many attempts, try again later", code: "RATE_LIMITED" } }),
});

// ---- Health (public) ----
router.get("/health", (_req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(dbConnected ? 200 : 503).json({
    success: dbConnected,
    data: { status: dbConnected ? "ok" : "degraded", database: dbConnected ? "connected" : "disconnected" },
  });
});

// ---- Auth ----
router.post("/auth/register", authLimiter, validate(s.registerSchema), auth.register);
router.post("/auth/login", authLimiter, validate(s.loginSchema), auth.login);
router.get("/auth/me", authenticate, auth.me);
router.patch("/auth/me", authenticate, validate(s.updateProfileSchema), auth.updateMe);

// ---- Users ----
router.get("/users", authenticate, authorize(...COORDINATOR_ROLES), users.list);
router.patch("/users/:id", authenticate, authorize(ROLES.ADMIN), id, validate(s.updateUserSchema), users.update);

// ---- Incidents ----
router.get("/incidents", authenticate, validate(s.listIncidentsSchema, "query"), incidents.list);
router.post("/incidents", authenticate, authorize(...WORKER_ROLES), validate(s.createIncidentSchema), incidents.create);
router.get("/incidents/:id", authenticate, id, incidents.getOne);
router.patch("/incidents/:id", authenticate, authorize(...WORKER_ROLES), id, validate(s.updateIncidentSchema), incidents.update);
router.delete("/incidents/:id", authenticate, authorize(ROLES.ADMIN), id, incidents.remove);
router.post("/incidents/:id/status", authenticate, authorize(...WORKER_ROLES), id, validate(s.transitionSchema), incidents.transition);
router.patch("/incidents/:id/assign", authenticate, authorize(...COORDINATOR_ROLES), id, validate(s.assignSchema), incidents.assign);
router.post("/incidents/:id/notes", authenticate, authorize(...WORKER_ROLES), id, validate(s.noteSchema), incidents.addNote);

// ---- Stats ----
router.get("/stats/summary", authenticate, validate(s.statsQuerySchema, "query"), async (req, res) => {
  res.json({ success: true, data: await stats.summary(req.valid.query) });
});

module.exports = router;
