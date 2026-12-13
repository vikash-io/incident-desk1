const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const { signToken } = require("../middleware/auth");
const { ROLES } = require("../config/constants");

async function register(req, res) {
  const { name, email, password } = req.valid.body;
  if (await User.exists({ email })) throw ApiError.conflict("An account with this email already exists", "DUPLICATE");

  // Public sign-up always creates a responder; admins promote users from the Users page
  const user = await User.create({ name, email, password, role: ROLES.RESPONDER });
  res.status(201).json({ success: true, data: { user, token: signToken(user) } });
}

async function login(req, res) {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select("+password");

  // Same message for unknown email and wrong password, so accounts can't be discovered
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized("Invalid email or password");
  }
  if (!user.isActive) throw ApiError.forbidden("This account has been disabled");

  res.json({ success: true, data: { user, token: signToken(user) } });
}

async function me(req, res) {
  res.json({ success: true, data: req.user });
}

async function updateMe(req, res) {
  req.user.name = req.valid.body.name;
  await req.user.save();
  res.json({ success: true, data: req.user });
}

module.exports = { register, login, me, updateMe };
