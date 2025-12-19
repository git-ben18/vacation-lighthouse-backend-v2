export function ok(res, data, status = 200) {
  return res.status(status).json({ success: true, status, data });
}

export function fail(res, status, message, code = "INTERNAL_ERROR", details) {
  const payload = { success: false, status, message, code };
  if (details && typeof details === "object") payload.details = details;
  return res.status(status).json(payload);
}
