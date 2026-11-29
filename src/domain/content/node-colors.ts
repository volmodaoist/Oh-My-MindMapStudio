/** 调色盘名称仅属于 UI；文件中统一存六位颜色值。 */
export const NODE_COLORS = {
  red: "#f9a3a3",
  orange: "#fbc98d",
  yellow: "#f7e48e",
  green: "#a3e5a2",
  teal: "#93e3d6",
  blue: "#8edbf7",
  purple: "#d4b5f5",
  pink: "#f8b8da",
  gray: "#dcdce2",
} as const;
export function persistentColor(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  const named = NODE_COLORS[value as keyof typeof NODE_COLORS];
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
