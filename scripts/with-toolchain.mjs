// Runs a command with the project-local Rust toolchain in .toolchain/ (if present).
// A Node launcher instead of a .ps1, so Windows' script execution policy can't block it.
// Usage: node scripts/with-toolchain.mjs tauri dev
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join, delimiter } from "node:path";

const root = join(import.meta.dirname, "..");
const toolchain = join(root, ".toolchain");
const env = { ...process.env };

if (existsSync(toolchain)) {
  env.RUSTUP_HOME = join(toolchain, "rustup");
  env.CARGO_HOME = join(toolchain, "cargo");
  // Windows spells it "Path"; adding a second "PATH" key would hide npm's node_modules/.bin.
  const pathKey = Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
  env[pathKey] = join(env.CARGO_HOME, "bin") + delimiter + env[pathKey];
}
// Otherwise fall back to a globally installed Rust, which is what most contributors have.

const command = process.argv.slice(2).join(" ");
const child = spawn(command, { cwd: root, env, stdio: "inherit", shell: true });
child.on("exit", (code) => process.exit(code ?? 1));
