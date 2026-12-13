const ApiError = require("../utils/ApiError");

// Any request that matched no route gets a JSON 404 (Express's default is an HTML page,
// which is what caused the original "Unexpected token '<'" error in the client)
function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  let error = err;

  if (!(error instanceof ApiError)) {
    if (err.type === "entity.parse.failed") {
      error = ApiError.badRequest("Request body is not valid JSON");
    } else if (err.type === "entity.too.large") {
      error = new ApiError(413, "Request body is too large", "PAYLOAD_TOO_LARGE");
    } else if (err.name === "ValidationError") {
      const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
      error = ApiError.badRequest(details[0]?.message || "Invalid input", details);
    } else if (err.name === "CastError") {
      error = ApiError.badRequest(`Invalid value for ${err.path}`);
    } else if (err.code === 11000) {
      const field = Object.keys(err.keyValue || {})[0] || "value";
      error = ApiError.conflict(`That ${field} is already in use`, "DUPLICATE");
    } else {
      // Unexpected: log the full error on the server, send a generic message to the client
      console.error(err);
      error = new ApiError(500, "Something went wrong on the server", "INTERNAL_ERROR");
    }
  }

  res.status(error.statusCode).json({
    success: false,
    error: { message: error.message, code: error.code, details: error.details },
  });
}

module.exports = { notFound, errorHandler };
