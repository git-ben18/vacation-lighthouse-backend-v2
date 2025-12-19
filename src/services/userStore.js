import fs from "fs/promises";
import path from "path";
import bcrypt from "bcryptjs";
import { config } from "../config.js";

async function ensureDir(p) {
  await fs.mkdir(path.dirname(p), { recursive: true });
}

export async function ensureBootstrapAdmin() {
  const usersPath = config.paths.usersPath;

  try {
    await fs.access(usersPath);
    return;
  } catch {
    // bootstrap
  }

  await ensureDir(usersPath);

  const username = process.env.ADMIN_USERNAME || "admin";
  const password = process.env.ADMIN_PASSWORD || "change-me-now";
  const name = process.env.ADMIN_NAME || "Admin User";
  const email = process.env.ADMIN_EMAIL || "admin@example.com";

  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);

  const users = [
    {
      id: "user-1",
      username,
      name,
      role: "admin",
      email,
      passwordHash
    }
  ];

  await fs.writeFile(usersPath, JSON.stringify(users, null, 2), "utf8");
  console.log(`[BOOTSTRAP] Created ${usersPath} with admin user "${username}".`);
}

export async function findUserByUsername(username) {
  const raw = await fs.readFile(config.paths.usersPath, "utf8");
  const users = JSON.parse(raw);
  return users.find((u) => u.username === username) || null;
}

export async function findUserById(id) {
  const raw = await fs.readFile(config.paths.usersPath, "utf8");
  const users = JSON.parse(raw);
  return users.find((u) => u.id === id) || null;
}
