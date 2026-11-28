/** Build and install the three runtime files; use make install vault="/path/to/vault". */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, mkdirSync, mkdtempSync, copyFileSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url));
if (process.argv.includes("--help")) {
  console.log(
    'make build | make check | make install vault="/path/to/vault"\nDefault vault: ~/Nutstore Files/我的坚果云/云笔记\nInstall builds first; backups go to a temporary directory. Reload Obsidian to use the new code.',
  );
} else {
  const input = process.env.MINDMAP_STUDIO_VAULT || process.env.OBSIDIAN_VAULT;
  if (!input) {
    throw Error('Pass a vault path: make install vault="/path/to/vault"');
  }
  const vault = resolve(input.startsWith("~/") ? join(homedir(), input.slice(2)) : input);
  if (!existsSync(join(vault, ".obsidian")) || !statSync(vault).isDirectory()) {
    throw Error("Not an initialized Obsidian vault: " + vault);
  }
  const result = spawnSync(process.platform === "win32" ? "pnpm.cmd" : "pnpm", ["run", "build"], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.id)) {
    throw Error("Invalid plugin ID");
  }
  const destination = join(vault, ".obsidian", "plugins", manifest.id);
  if (existsSync(destination)) {
    const backup = mkdtempSync(join(tmpdir(), "oh-my-mindmap-studio-install-"));
    for (const file of ["main.js", "manifest.json", "styles.css", "data.json"]) {
      if (existsSync(join(destination, file))) {
        copyFileSync(join(destination, file), join(backup, file));
      }
    }
    console.log("Backup: " + backup);
  }
  mkdirSync(destination, { recursive: true });
  for (const file of ["main.js", "manifest.json", "styles.css"]) {
    copyFileSync(join(root, file === "main.js" ? "dist/main.js" : file), join(destination, file));
  }
  console.log("Installed: " + destination);
}
