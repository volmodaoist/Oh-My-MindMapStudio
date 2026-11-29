import { t } from "@/src/core/i18n";
import {
  createColorSplit,
  paintColor,
  PALETTE_GRID,
  THEME_HIGHLIGHT,
  type ColorMemory,
} from "./color-palette";

/** 背景色按行排列；每列保持一个色相，依次为浅色、常用色和深色。 */
export const BACKGROUND_PALETTE_ROWS: readonly (readonly string[])[] = [0, 3, 5].map((level) =>
  PALETTE_GRID.map((column) => column[level]),
);

/** 共用入口中的两种独立格式；背景高亮不改变节点填充颜色。 */
export enum TextStyleChannel {
  Text = "text",
  Background = "bg",
}

export interface TextStyleControlOptions {
  current(channel: TextStyleChannel): string | null;
  onApply(): void;
  onOpen(anchor: HTMLElement): void;
  tip(el: HTMLElement, text: string): void;
}

/** 一个 A 按钮展示前景色条与高亮底色，下拉提供两种颜色的选择。 */
export function createTextStyleControl(
  doc: Document,
  options: TextStyleControlOptions,
): HTMLElement {
  let face: HTMLElement;
  return createColorSplit({
    doc,
    cls: "is-text-color mm-text-style-control",
    title: t("bar.textColor"),
    caretTitle: t("bar.textColor"),
    face: (el) => {
      face = el;
      face.textContent = "A";
    },
    current: () => options.current(TextStyleChannel.Text),
    paintBar: (bar, color) => {
      paintColor(bar, color, "text");
      paintColor(face, options.current(TextStyleChannel.Background), "bg");
    },
    tip: (el, text) => options.tip(el, text),
    onApply: () => options.onApply(),
    onOpen: (anchor) => options.onOpen(anchor),
  });
}

export interface TextStylePaletteOptions {
  textColors: readonly string[];
  memory: ColorMemory;
  onPick(channel: TextStyleChannel, color: string | null): void;
  /** 更多色阶、透明度和原生取色继续交给已有调色板。 */
  onMore(channel: TextStyleChannel): void;
  onClose(): void;
  tip(el: HTMLElement, text: string): void;
}

/** 同一个紧凑面板分别选择字体颜色和文字背景；选择时保留编辑器焦点。 */
export function createTextStylePalette(
  doc: Document,
  options: TextStylePaletteOptions,
): HTMLElement {
  const panel = doc.createElement("div");
  panel.className = "mm-palette mm-text-style-palette";
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", t("bar.textColor"));
  panel.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
  panel.addEventListener("mousedown", (event) => event.preventDefault());
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      options.onClose();
    }
  });
  for (const channel of [TextStyleChannel.Text, TextStyleChannel.Background]) {
    const section = doc.createElement("section");
    section.dataset.channel = channel;
    const heading = doc.createElement("div");
    heading.className = "mm-text-style-heading";
    heading.textContent = t(
      channel === TextStyleChannel.Text ? "palette.textColor" : "palette.backgroundColor",
    );
    const row = doc.createElement("div");
    row.className = "mm-text-style-colors";
    const swatch = (color: string | null, target = row) => {
      const button = doc.createElement("button");
      button.type = "button";
      button.className = "mm-palette-swatch";
      const title =
        (color === THEME_HIGHLIGHT ? t("palette.themeHighlight") : color) ??
        t(channel === TextStyleChannel.Text ? "palette.noText" : "palette.noHighlight");
      button.setAttribute("aria-label", title);
      button.dataset.color = color ?? "";
      options.tip(button, title);
      if (channel === TextStyleChannel.Text) {
        button.textContent = "A";
        button.classList.add("mm-text-color-sample");
        button.style.color = color ?? "var(--text-normal)";
      } else {
        paintColor(button, color, "bg");
        button.classList.toggle("is-none", color === null);
      }
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        options.onPick(channel, color);
      });
      target.append(button);
    };
    if (channel === TextStyleChannel.Background) {
      const controls = doc.createElement("div");
      controls.className = "mm-text-style-options";
      swatch(null, controls);
      swatch(THEME_HIGHLIGHT, controls);
      heading.append(controls);
      row.classList.add("is-scale");
      for (const color of BACKGROUND_PALETTE_ROWS.flat()) {
        swatch(color);
      }
    } else {
      swatch(null);
      const values = [...new Set([...options.textColors, ...options.memory.recent(channel)])];
      for (const color of values) {
        swatch(color);
      }
    }
    const more = doc.createElement("button");
    more.type = "button";
    more.className = "mm-text-style-more";
    more.textContent = t("palette.moreColors");
    more.addEventListener("click", (event) => {
      event.stopPropagation();
      options.onMore(channel);
    });
    section.append(heading, row, more);
    panel.append(section);
  }
  return panel;
}
