import "dotenv/config";
import bcrypt from "bcryptjs";
import fs from "fs/promises";
import path from "path";
import { config } from "../src/config.js";

async function ensureDir(p) {
  await fs.mkdir(path.dirname(p), { recursive: true });
}

async function createAdmin() {
  // Get credentials from command line args or env vars
  const args = process.argv.slice(2);
  let username = process.env.ADMIN_USERNAME || "admin";
  let password = process.env.ADMIN_PASSWORD || null;
  let name = process.env.ADMIN_NAME || "Admin User";
  let email = process.env.ADMIN_EMAIL || "admin@example.com";

  // Parse command line arguments
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--username" && args[i + 1]) {
      username = args[i + 1];
      i++;
    } else if (args[i] === "--password" && args[i + 1]) {
      password = args[i + 1];
      i++;
    } else if (args[i] === "--name" && args[i + 1]) {
      name = args[i + 1];
      i++;
    } else if (args[i] === "--email" && args[i + 1]) {
      email = args[i + 1];
      i++;
    }
  }

  if (!password) {
    console.error("Error: Password is required.");
    console.error("\nUsage:");
    console.error("  node scripts/createAdmin.js --username <username> --password <password> [--name <name>] [--email <email>]");
    console.error("\nOr set environment variables:");
    console.error("  ADMIN_USERNAME=admin ADMIN_PASSWORD=yourpassword node scripts/createAdmin.js");
    process.exit(1);
  }

  if (password.length < 6) {
    console.error("Error: Password must be at least 6 characters long.");
    process.exit(1);
  }

  const usersPath = config.paths.usersPath;
  await ensureDir(usersPath);

  let users = [];
  try {
    const raw = await fs.readFile(usersPath, "utf8");
    users = JSON.parse(raw);
  } catch {
    // File doesn't exist, will create new
    console.log(`Creating new users file at ${usersPath}`);
  }

  // Check if user already exists
  const existingIndex = users.findIndex((u) => u.username === username);
  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);

  if (existingIndex >= 0) {
    // Update existing user
    users[existingIndex] = {
      ...users[existingIndex],
      name,
      email,
      passwordHash,
      role: "admin"
    };
    console.log(`Updated admin user "${username}" in ${usersPath}`);
  } else {
    // Create new user
    const newId = `user-${Date.now()}`;
    users.push({
      id: newId,
      username,
      name,
      email,
      role: "admin",
      passwordHash
    });
    console.log(`Created admin user "${username}" in ${usersPath}`);
  }

  await fs.writeFile(usersPath, JSON.stringify(users, null, 2), "utf8");
  console.log(`\nAdmin user credentials:`);
  console.log(`  Username: ${username}`);
  console.log(`  Password: ${password}`);
  console.log(`\nYou can now use these credentials to log in at /admin/auth/login`);
}

createAdmin().catch((e) => {
  console.error("Error creating admin user:", e);
  process.exit(1);
});

