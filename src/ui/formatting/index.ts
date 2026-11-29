/** 可复用文字格式控件：呈现颜色与高亮并报告选择；不持有画布或直接保存文档。 */
export {
  THEME_HIGHLIGHT,
  highlightFormat,
  colorFormat,
  paintColor,
  PALETTE_GRID,
  RECENT_MAX,
  withAlpha,
  alphaOf,
  pushRecent,
  createPalette,
  createColorSplit,
  refreshColorSplit,
} from "./color-palette";
export {
  ColorKind,
  type ColorMemory,
  type PaletteText,
  type PaletteOptions,
  type ColorSplitOptions,
} from "./color-palette";
export { colorTitle, createFormatBar } from "./format-bar";
export type { FormatBarOptions } from "./format-bar";
export { colorLabel } from "./color-label";
export { markerGroups } from "./marker-groups";
export {
  BACKGROUND_PALETTE_ROWS,
  type TextStyleChannel,
  createTextStyleControl,
  createTextStylePalette,
} from "./text-style";
export type { TextStyleControlOptions, TextStylePaletteOptions } from "./text-style";
