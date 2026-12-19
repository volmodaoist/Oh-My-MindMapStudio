/** 导入阶段沿用上游构建/测试/Lint；能力迁移时再接入相应契约与视觉门禁。 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../../", import.meta.url));
for (const step of ["lint:fix", "build", "test", "lint:check"]) {
  console.log(`Checking ${step}`);
  const result = spawnSync(process.platform === "win32" ? "pnpm.cmd" : "pnpm", ["run", step], {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
