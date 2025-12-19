import fs from "fs/promises";
import path from "path";
import { config } from "../config.js";

export async function audit(event) {
  const line =
    JSON.stringify({
      ts: new Date().toISOString(),
      ...event
    }) + "\n";

  await fs.mkdir(path.dirname(config.paths.auditLogPath), { recursive: true });
  await fs.appendFile(config.paths.auditLogPath, line, "utf8");
}
