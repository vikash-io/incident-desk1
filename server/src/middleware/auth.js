const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const { env } = require("../config/env");

// Verifies "Authorization: Bearer <token>" and loads the current user into req.user
async function authenticate(req, _res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) throw ApiError.unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    throw ApiError.unauthorized(
      err.name === "TokenExpiredError" ? "Session expired, please log in again" : "Invalid token"
    );
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw ApiError.unauthorized("Account not found or disabled");

  req.user = user;
  next();
}

// Allows the request only if the current user has one of the given roles
function authorize(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.user.role)) throw ApiError.forbidden();
    next();
  };
}

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

module.exports = { authenticate, authorize, signToken };
