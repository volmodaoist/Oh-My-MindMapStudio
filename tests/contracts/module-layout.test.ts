import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

test("源码和测试清单完整登记，测试能力目录与 src 对齐", () => {
  const index = readFileSync(".agents/index.md", "utf8");
  for (const directory of ["src", "tests"]) {
    for (const name of readdirSync(directory, { recursive: true }) as string[]) {
      if (!name.endsWith(".ts") && !name.endsWith(".json") && !name.endsWith(".css")) {
        continue;
      }
      const file = join(directory, name).replace(/\\/g, "/");
      assert(index.includes(`](../${file})`), `索引缺少 ${file}`);
      if (directory !== "tests") {
        continue;
      }
      const parent = dirname(name).replace(/\\/g, "/");
      if ([".", "contracts", "fixtures", "helpers"].includes(parent)) {
        continue;
      }
      assert(existsSync(join("src", parent)), `${file} 没有对应源码能力目录`);
    }
  }
});

test("引擎节点入口不再导出 Markdown 投影，原平铺模型已移除", () => {
  assert(!existsSync("src/model.ts"));
  const entry = readFileSync("src/domain/mindmap/nodes/index.ts", "utf8");
  assert(entry.includes("createNode"));
  assert(entry.includes("MindNode"));
  assert(!entry.includes("export *"));
  assert(!entry.includes("document-projection"));
  assert(existsSync("src/domain/markdown/projection/index.ts"));
});

test("组合根之外的源码与测试不再平铺", () => {
  assert.deepEqual(
    readdirSync("src")
      .filter((file) => file.endsWith(".ts"))
      .sort(),
    ["main.ts", "markdown-text.d.ts"],
  );
  assert.deepEqual(
    readdirSync("tests").filter((file) => file.endsWith(".test.ts")),
    [],
  );
  for (const entry of [
    "domain/content",
    "domain/document",
    "shared/content",
    "domain/mindmap/nodes",
    "domain/mindmap/layout",
    "view/canvas",
    "view/view",
    "view/components/themes",
  ]) {
    assert(existsSync(`src/${entry}/index.ts`), `${entry} 缺少公开入口`);
  }
});
