import { t, type Key } from "@/src/shared/i18n";

/** 颜色名（写进 %%color%% 的数据）→ 界面上显示的名字的字典键 */
const COLOR_LABEL_KEYS: Record<string, Key> = {
  red: "color.red",
  orange: "color.orange",
  yellow: "color.yellow",
  green: "color.green",
  teal: "color.teal",
  blue: "color.blue",
  purple: "color.purple",
  pink: "color.pink",
  gray: "color.gray",
};

export function colorLabel(color: string): string {
  const key = COLOR_LABEL_KEYS[color];
  return key ? t(key) : color;
}
