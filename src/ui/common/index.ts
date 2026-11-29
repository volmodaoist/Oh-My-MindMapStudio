/** common 能力的具名入口。 */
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
export type {
  ColorKind,
  ColorMemory,
  PaletteText,
  PaletteOptions,
  ColorSplitOptions,
} from "./color-palette";
export { colorTitle, createFormatBar } from "./format-bar";
export type { FormatBarOptions } from "./format-bar";
export { MINDMAP_ICON, MINDMAP_LIST_ICON, MARKDOWN_ICON } from "./icon";
export { paintSelection } from "./selection";
export { HoverPreview } from "./hover-preview";
export { colorLabel } from "./color-label";
export { markerGroups } from "./marker-groups";
export { TextStyleChannel, createTextStyleControl, createTextStylePalette } from "./text-style";
export type { TextStyleControlOptions, TextStylePaletteOptions } from "./text-style";
