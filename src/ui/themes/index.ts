/** themes 能力的具名入口。 */
export {
  CUSTOM_PREFIX,
  PREVIEW_ID,
  SPACING_LAYOUT,
  setCustomThemes,
  getCustomThemes,
  setPreviewTheme,
  getCustomTheme,
  normalizeCustomTheme,
  alignedTiers,
  newCustomThemeId,
  toHex,
  darkVariant,
  customThemeCss,
  tierOf,
} from "./custom-theme";
export { Spacing, type TierStyle, type CustomTheme } from "./custom-theme";
export {
  EDGE_STYLES,
  isEdgeStyle,
  edgeFromFrontmatter,
  isUnderlineAt,
  THEMES,
  THEME_LIST,
  resolveTheme,
  baseThemeOf,
  isThemeId,
  themeIds,
  themeShortLabel,
  themeLabel,
  isThemeName,
  BRANCH_COLOR_COUNT,
} from "./theme";
export { ThemeName, EdgeStyle, type EdgeOptions, type Theme, type ThemeId } from "./theme";

export { BorderStyle } from "./custom-theme";
