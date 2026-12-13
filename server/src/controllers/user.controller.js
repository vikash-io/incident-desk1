const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const { WORKER_ROLES } = require("../config/constants");

// GET /users?assignable=true -> active users who can be assigned incidents
async function list(req, res) {
  const filter = req.query.assignable === "true" ? { role: { $in: WORKER_ROLES }, isActive: true } : {};
  const users = await User.find(filter).sort({ name: 1 }).limit(500);
  res.json({ success: true, data: users });
}

// PATCH /users/:id  (admin) -> change role or activate/deactivate
async function update(req, res) {
  const { role, isActive } = req.valid.body;
  if (String(req.params.id) === String(req.user._id)) {
    throw ApiError.badRequest("You cannot change your own role or status");
  }

  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound("User not found");
  if (role !== undefined) user.role = role;
  if (isActive !== undefined) user.isActive = isActive;
  await user.save();

  res.json({ success: true, data: user });
}

module.exports = { list, update };
