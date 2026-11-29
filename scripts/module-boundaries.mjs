import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

/** 唯一依赖矩阵：Lint 与真实导入图测试共用，不在两处复制分层规则。 */
export const MODULE_DEPENDENCIES = {
  core: [],
  domain: [],
  engine: ["core", "domain"],
  markdown: ["core", "domain", "engine"],
  services: ["core", "domain", "markdown"],
  openapi: ["core", "domain"],
  integrations: ["core", "domain", "openapi"],
  platform: [
    "core",
    "domain",
    "engine",
    "markdown",
    "services",
    "integrations",
    "openapi",
    "table",
  ],
  ui: ["core", "domain", "engine", "markdown"],
  features: [
    "core",
    "domain",
    "engine",
    "markdown",
    "services",
    "platform",
    "ui",
    "integrations",
    "openapi",
    "table",
  ],
  table: [],
};

/** 所有源文件必须归入已登记模块；组合根和全局声明分别明确处理。 */
export function moduleGroup(file) {
  const path = file.replaceAll("\\", "/");
  if (path === "src/main.ts") {
    return "main";
  }
  if (path === "src/markdown-text.d.ts") {
    return "core";
  }
  const group = path.startsWith("src/") ? path.split("/")[1] : null;
  return Object.hasOwn(MODULE_DEPENDENCIES, group) ? group : null;
}

/** 解析项目别名和相对模块路径；npm 包与项目外的资源不参与内部依赖矩阵。 */
export function dependencyTarget(file, specifier) {
  if (specifier.startsWith("@/src/")) {
    return specifier.slice(2);
  }
  if (specifier.startsWith(".")) {
    return relative(root, resolve(root, dirname(file), specifier)).replaceAll("\\", "/");
  }
  return null;
}

export function dependencyViolation(file, specifier) {
  const from = moduleGroup(file);
  if (!from) {
    return `未登记源码模块：${file}`;
  }
  const target = dependencyTarget(file, specifier);
  if (!target?.startsWith("src/")) {
    return null;
  }
  const to = moduleGroup(target);
  if (!to) {
    return `未登记目标模块：${target}`;
  }
  if (from === "main" || from === to) {
    return null;
  }
  if (to === "main" || !MODULE_DEPENDENCIES[from].includes(to)) {
    return `${file} 不得依赖 ${target}（${from} → ${to}）`;
  }
  return null;
}

/** 宿主 Lint 使用同一矩阵检查静态导入、重导出和动态导入。 */
export const moduleBoundaryRule = {
  meta: {
    type: "problem",
    docs: { description: "Keep module dependencies within their declared responsibilities" },
    schema: [],
    messages: { boundary: "{{reason}}" },
  },
  create(context) {
    const file = relative(root, context.filename).replaceAll("\\", "/");
    if (!file.startsWith("src/")) {
      return {};
    }
    const check = (node, source) => {
      if (typeof source?.value !== "string") {
        return;
      }
      const reason = dependencyViolation(file, source.value);
      if (reason) {
        context.report({ node, messageId: "boundary", data: { reason } });
      }
    };
    return {
      ImportDeclaration: (node) => check(node, node.source),
      ExportNamedDeclaration: (node) => check(node, node.source),
      ExportAllDeclaration: (node) => check(node, node.source),
      ImportExpression: (node) => check(node, node.source),
      TSImportType: (node) => check(node, node.argument?.literal),
    };
  },
};
