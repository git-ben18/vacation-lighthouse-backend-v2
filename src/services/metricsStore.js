import fs from "fs/promises";
import path from "path";
import lockfile from "proper-lockfile";
import { atomicWriteFile } from "../utils/atomicWrite.js";
import { config } from "../config.js";

function metricsPath() {
  // store under ./data by default
  const p = path.join(path.dirname(config.paths.auditLogPath), "blog-metrics.json");
  return p;
}

async function readMetrics() {
  try {
    const raw = await fs.readFile(metricsPath(), "utf8");
    const obj = JSON.parse(raw);
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

async function writeMetrics(obj) {
  await fs.mkdir(path.dirname(metricsPath()), { recursive: true });
  await atomicWriteFile(metricsPath(), JSON.stringify(obj, null, 2) + "\n");
}

export async function getMetrics(postIdOrSlug) {
  const lockTarget = metricsPath();
  await fs.mkdir(path.dirname(lockTarget), { recursive: true });
  try {
    await fs.access(lockTarget);
  } catch {
    await atomicWriteFile(lockTarget, "{}\n");
  }

  const release = await lockfile.lock(lockTarget, { retries: 5 });
  try {
    const m = await readMetrics();
    const entry = m[postIdOrSlug] || { likes: 0, shares: 0, views: 0 };
    return entry;
  } finally {
    await release.release().catch(() => {});
  }
}

export async function incrementMetric(postIdOrSlug, field) {
  const lockTarget = metricsPath();
  await fs.mkdir(path.dirname(lockTarget), { recursive: true });
  try {
    await fs.access(lockTarget);
  } catch {
    await atomicWriteFile(lockTarget, "{}\n");
  }

  const release = await lockfile.lock(lockTarget, { retries: 5 });
  try {
    const m = await readMetrics();
    const entry = m[postIdOrSlug] || { likes: 0, shares: 0, views: 0 };
    if (field === "likes") entry.likes += 1;
    if (field === "shares") entry.shares += 1;
    if (field === "views") entry.views += 1;
    m[postIdOrSlug] = entry;
    await writeMetrics(m);
    return entry;
  } finally {
    await release.release().catch(() => {});
  }
}
