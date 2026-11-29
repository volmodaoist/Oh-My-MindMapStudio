/** 主题编辑器只需要样式更新与窗口登记，不持有插件主类。 */
export interface ThemeEditorHost {
  injectCustomCss(doc: Document): void;
  refreshCustomCss(): void;
  openThemeEditors: Set<{ close(): void }>;
}
