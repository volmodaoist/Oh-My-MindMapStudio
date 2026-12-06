import { InlineFormatKind } from "@/src/domain/content";
import { ColorKind } from "./color-palette";
/** 格式栏向宿主请求的图标名称。 */
export enum FormatIcon {
  Highlighter = "highlighter",
  Eraser = "eraser",
  Link = "link",
  Split = "split",
}

import {
  createTextStyleControl,
  createTextStylePalette,
  type TextStyleChannel,
} from "./text-style";
/**
 * 选中文字时浮出的格式栏（加粗、斜体、删除线、下划线、高亮、常用文字颜色、荧光笔颜色、清除）。
 * 脑图的节点编辑框和 Markdown 笔记的实时预览共用这一个，按钮、颜色、写进文件的格式都一样
 */

import {
  type ColorMemory,
  colorFormat,
  createPalette,
  paintColor,
  refreshColorSplit,
  THEME_HIGHLIGHT,
} from "./color-palette";

import { type InlineFormat } from "@/src/domain/content";
import { paletteText, t } from "@/src/shared/i18n";

/** 颜色的说明：🔴 这些和主题高亮用文字，其余就是色值 */
export function colorTitle(color: string): string {
  return color === THEME_HIGHLIGHT ? t("palette.themeHighlight") : color;
}

enum FormatPopup {
  TextStyle = "style",
  Split = "split",
}

export interface FormatBarOptions {
  textColors: string[];
  highlightColors: string[];
  /** 下划线的快捷键说明，比如 ⌘U */
  underlineKey: string;
  icon: (name: FormatIcon) => HTMLElement;
  tip: (el: HTMLElement, text: string) => void;
  onFormat: (fmt: InlineFormat) => void;
  /** 上次用的颜色、最近使用（插件存在设置里）；不给就只记在这个格式栏里 */
  memory?: ColorMemory;
  /** 色板里点「自定义…」：系统取色器会让编辑器失焦，宿主先记下要上色的地方，返回之后上格式用的函数 */
  onCustom?: () => (fmt: InlineFormat) => void;
  /** 选中的字做成笔记链接（给了才有这个按钮）；linkKey 是快捷键说明，比如 ⌘K */
  onLink?: () => void;
  linkKey?: string;
  /** 「拆分」按钮的下拉：几种拆分方式（给了才有这个按钮） */
  split?: { title: string; items: { label: string; run: () => void }[] };
}

/** 造一个格式栏（还没挂到页面上）。按下按钮不会让编辑器失焦，选区留着 */
export function createFormatBar(doc: Document, o: FormatBarOptions): HTMLElement {
  const bar = doc.createElement("div");
  bar.className = "mm-format-bar";
  bar.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
  });
  bar.addEventListener("mousedown", (ev) => ev.preventDefault());
  const btn = (
    cls: string,
    title: string,
    fmt: InlineFormat,
    fill?: (b: HTMLButtonElement) => void,
  ) => {
    const b = doc.createElement("button");
    b.className = `mm-format-btn ${cls}`;
    b.type = "button";
    b.setAttribute("aria-label", title);
    o.tip(b, title);
    fill?.(b);
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      o.onFormat(fmt);
    });
    bar.append(b);
    return b;
  };
  const sep = () => {
    const s = doc.createElement("span");
    s.className = "mm-format-sep";
    bar.append(s);
  };
  btn("is-bold", t("format.bold"), { kind: InlineFormatKind.Bold }, (b) => (b.textContent = "B"));
  btn(
    "is-italic",
    t("format.italic"),
    { kind: InlineFormatKind.Italic },
    (b) => (b.textContent = "I"),
  );
  btn(
    "is-strike",
    t("format.strike"),
    { kind: InlineFormatKind.Strike },
    (b) => (b.textContent = "S"),
  );
  btn(
    "is-underline",
    t("format.underline", { key: o.underlineKey }),
    { kind: InlineFormatKind.Underline },
    (b) => (b.textContent = "U"),
  );
  sep();
  // 文字颜色、荧光笔：左半边套用上次的颜色，▾ 打开色板（和节点浮动工具栏一样）
  const local: Record<string, string> = {};
  const mem: ColorMemory = o.memory ?? {
    last: (k) => local[k] ?? null,
    recent: () => [],
    remember: (k, c) => (local[k] = c),
  };
  const common = (kind: TextStyleChannel) =>
    kind === ColorKind.Text ? o.textColors : o.highlightColors;
  const current = (kind: TextStyleChannel) =>
    mem.last(kind) ?? common(kind)[0] ?? (kind === ColorKind.Bg ? THEME_HIGHLIGHT : null);
  let open: { kind: TextStyleChannel | FormatPopup; el: HTMLElement } | null = null;
  const closePalette = () => {
    open?.el.remove();
    open = null;
  };
  const openMore = (kind: TextStyleChannel, anchor: HTMLElement) => {
    if (open?.kind === kind) {
      closePalette();
      return;
    }
    closePalette();
    const pick = (c: string | null, apply: (fmt: InlineFormat) => void = o.onFormat) => {
      closePalette();
      if (c !== null) {
        mem.remember(kind, c);
      }
      refreshColorSplit(anchor);
      apply(colorFormat(kind, c));
    };
    const pal = createPalette(doc, {
      text: paletteText(),
      common: common(kind),
      recent: mem.recent(kind),
      alpha: true,
      defaultAlpha: kind === ColorKind.Text ? 100 : 60,
      paint: (b, c) => paintColor(b, c, kind),
      label: colorTitle,
      noneLabel: kind === ColorKind.Text ? t("palette.noText") : t("palette.noHighlight"),
      extras:
        kind === ColorKind.Bg && !common(ColorKind.Bg).includes(THEME_HIGHLIGHT)
          ? [
              {
                value: THEME_HIGHLIGHT,
                label: t("palette.themeHighlight"),
                paint: (b) => paintColor(b, THEME_HIGHLIGHT, ColorKind.Bg),
              },
            ]
          : [],
      onPick: (c) => pick(c),
      onCustom: () => {
        const apply = o.onCustom?.() ?? o.onFormat;
        return (c) => pick(c, apply);
      },
      tip: o.tip,
    });
    pal.classList.add("mm-format-palette");
    bar.append(pal);
    pal.style.left = `${Math.max(0, anchor.offsetLeft)}px`;
    open = { kind, el: pal };
  };
  const textStyle = createTextStyleControl(doc, {
    current: (channel) => current(channel),
    tip: o.tip,
    onApply: () => {
      const color = current(ColorKind.Text);
      if (color) {
        closePalette();
        o.onFormat(colorFormat(ColorKind.Text, color));
      }
    },
    onOpen: (anchor) => {
      const wasOpen = open?.kind === FormatPopup.TextStyle;
      closePalette();
      if (wasOpen) {
        return;
      }
      const panel = createTextStylePalette(doc, {
        textColors: o.textColors,
        memory: mem,
        tip: o.tip,
        onClose: closePalette,
        onPick: (channel, color) => {
          closePalette();
          if (color !== null) {
            mem.remember(channel, color);
          }
          refreshColorSplit(anchor);
          o.onFormat(colorFormat(channel, color));
        },
        onMore: (channel) => openMore(channel, anchor),
      });
      panel.classList.add("mm-format-palette");
      bar.append(panel);
      panel.style.left = `${Math.max(0, anchor.offsetLeft)}px`;
      open = { kind: FormatPopup.TextStyle, el: panel };
    },
  });
  bar.append(textStyle);
  sep();
  if (o.onLink) {
    const onLink = o.onLink;
    const b = doc.createElement("button");
    b.className = "mm-format-btn is-link";
    b.type = "button";
    const title = t("format.link", { key: o.linkKey ?? "" });
    b.setAttribute("aria-label", title);
    o.tip(b, title);
    b.append(o.icon(FormatIcon.Link));
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      onLink();
    });
    bar.append(b);
  }
  btn("is-clear", t("format.clear"), { kind: InlineFormatKind.Clear }, (b) =>
    b.append(o.icon(FormatIcon.Eraser)),
  );
  // 拆分：点开是一列拆分方式（和右键「拆成子节点」的二级菜单一样），选一种就把选中的文字拆成子节点
  if (o.split?.items.length) {
    const split = o.split;
    sep();
    const b = doc.createElement("button");
    b.className = "mm-format-btn is-split";
    b.type = "button";
    b.setAttribute("aria-label", split.title);
    o.tip(b, split.title);
    b.append(o.icon(FormatIcon.Split));
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (open?.kind === FormatPopup.Split) {
        return closePalette();
      }
      closePalette();
      const menu = doc.createElement("div");
      menu.className = "mm-palette mm-format-palette mm-split-menu";
      menu.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      menu.addEventListener("mousedown", (e) => e.preventDefault());
      for (const it of split.items) {
        const item = doc.createElement("button");
        item.type = "button";
        item.className = "mm-split-item";
        item.textContent = it.label;
        item.addEventListener("click", (e) => {
          e.stopPropagation();
          closePalette();
          it.run();
        });
        menu.append(item);
      }
      bar.append(menu);
      menu.style.left = `${Math.max(0, b.offsetLeft)}px`;
      open = { kind: FormatPopup.Split, el: menu };
    });
    bar.append(b);
  }
  return bar;
}
