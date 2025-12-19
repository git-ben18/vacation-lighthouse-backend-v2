import { fail } from "../utils/responses.js";

export function notFoundHandler(req, res) {
  return fail(res, 404, "Not found", "NOT_FOUND");
}

export function errorHandler(err, req, res, next) {
  console.error("[ERROR]", err);
  return fail(res, 500, "Internal server error", "INTERNAL_ERROR");
}
