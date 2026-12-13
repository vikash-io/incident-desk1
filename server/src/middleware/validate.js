const mongoose = require("mongoose");
const ApiError = require("../utils/ApiError");

/**
 * Validates part of the request with a Zod schema.
 * Express 5 makes req.query read-only, so parsed values are stored on req.valid[source].
 */
function validate(schema, source = "body") {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));
      throw ApiError.badRequest(details[0]?.message || "Invalid input", details);
    }
    req.valid = { ...(req.valid || {}), [source]: result.data };
    next();
  };
}

// Rejects malformed ids with 400 before they reach the database
function validateObjectId(param = "id") {
  return (req, _res, next) => {
    if (!mongoose.isValidObjectId(req.params[param])) {
      throw ApiError.badRequest(`Invalid ${param}`, [{ field: param, message: "Invalid id" }]);
    }
    next();
  };
}

module.exports = { validate, validateObjectId };
