import paletteCss from "@/src/shared/styles/named-node-colors.css";

/** 将共享色板的亮色值用作持久化编码，使同一文件在不同主题下写入相同的颜色。 */
const lightPalette = /^:root\s*\{([^}]+)\}/m.exec(paletteCss)?.[1] ?? "";
export const NODE_COLORS: Readonly<Record<string, string | undefined>> = Object.fromEntries(
  [...lightPalette.matchAll(/--mm-c-([a-z]+):\s*(#[\da-f]{6});/gi)]
    .filter(([, name]) => name !== "fg")
    .map(([, name, color]) => [name, color.toLowerCase()]),
);

/** 内置色名和三位 HEX 转为文件契约要求的六位 HEX。 */
export function persistentColor(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  const named = Object.prototype.hasOwnProperty.call(NODE_COLORS, value) && NODE_COLORS[value];
  if (named) {
    return named;
  }
  if (/^#[\da-f]{3}$/i.test(value)) {
    return (
      "#" +
      [...value.slice(1)]
        .map((c) => c + c)
        .join("")
        .toLowerCase()
    );
  }
  return value.toLowerCase();
}
