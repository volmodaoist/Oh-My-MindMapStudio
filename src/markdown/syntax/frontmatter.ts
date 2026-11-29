export function frontmatterValue(frontmatter: string, key: string): string | null {
  const re = new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:[ \\t]*(.*?)[ \\t]*$`, "m");
  const m = re.exec(frontmatter);
  if (!m) {
    return null;
  }
  const raw = m[1];
  // 带引号的值取引号里面的；不带引号的，按 YAML 的规矩去掉行尾 ` # 注释`（README 的示例就这么写，Obsidian 的属性面板也这样读）
  const q = /^(["'])(.*)\1(?:[ \t]+#.*)?$/.exec(raw);
  if (q) {
    return q[2];
  }
  return raw.replace(/[ \t]+#.*$/, "").replace(/^["']|["']$/g, "");
}

/** 设置或替换 frontmatter 里的一个标量键 */
export function setFrontmatterValue(
  frontmatter: string,
  key: string,
  value: string | null,
): string {
  const lines = frontmatter ? frontmatter.split("\n") : ["---", "---"];
  const body = lines.slice(1, -1).filter((l) => !new RegExp(`^${key}:`).test(l));
  if (value !== null) {
    body.push(`${key}: ${value}`);
  }
  if (body.length === 0) {
    return "";
  }
  return ["---", ...body, "---"].join("\n");
}

/**
 * 新建脑图的模板：替换 {{title}} {{date}} {{time}}，也认 {{date:YYYY-MM-DD}} 这种带格式的写法，
 * 和核心插件「模板」一样；format 按 moment 的格式串出日期。其余文字原样保留（Templater 的 <% %> 交给它自己处理）
 */
export function fillTemplate(
  template: string,
  title: string,
  format: (pattern: string) => string,
): string {
  return template.replace(
    /\{\{\s*(title|date|time)\s*(?::([^}]*))?\}\}/gi,
    (_, key: string, pattern?: string) => {
      const k = key.toLowerCase();
      if (k === "title") {
        return title;
      }
      return format(pattern?.trim() || (k === "date" ? "YYYY-MM-DD" : "HH:mm"));
    },
  );
}

/** 往文本的 frontmatter 里补上几个键（没有 frontmatter 就新建一个）；keep 里的键已经有了就不动 */
export function withFrontmatter(
  content: string,
  values: [key: string, value: string][],
  keep: string[] = [],
): string {
  const m = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(content);
  let fm = m ? m[0].replace(/\r?\n$/, "").replace(/\r\n/g, "\n") : "";
  const rest = m ? content.slice(m[0].length) : content;
  for (const [key, value] of values) {
    if (keep.includes(key) && frontmatterValue(fm, key) !== null) {
      continue;
    }
    fm = setFrontmatterValue(fm, key, value);
  }
  return `${fm}\n${m ? "" : "\n"}${rest}`;
}
