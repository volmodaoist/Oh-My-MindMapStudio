/** 可播放媒体的渲染种类。 */
export enum MediaKind {
  Video = "video",
  Audio = "audio",
}

import { isImageTarget } from "@/src/domain/content";
import { noteHref } from "@/src/domain/content";
const BR_RE = /<br\s*\/?>/i;
import { carryAcrossBreaks, splitMarkers } from "@/src/domain/content";
/**
 * 节点标签的行内 Markdown 渲染：粗体、斜体、行内代码、删除线、高亮、
 * wiki 链接、普通链接、任务复选框、局部颜色。粗体、斜体、删除线、高亮和颜色里面可以再套格式；
 * 输出全部用 DOM API 构造，不拼 HTML。
 */

import { highlightColor } from "@/src/domain/content";
import { t } from "@/src/shared/i18n";
import { TOKEN_RE } from "@/src/domain/content";

export { TOKEN_RE };

export interface InlineOptions {
  onLink?: (href: string, internal: boolean, ev: MouseEvent) => void;
  /** 鼠标悬停在内部链接上（Obsidian 用来弹页面预览） */
  onHover?: (href: string, ev: MouseEvent, el: HTMLElement) => void;
  /** 渲染 $…$ 公式，返回 null 则退回显示原文 */
  renderMath?: (tex: string) => HTMLElement | null;
  /** 把 ![[图片]] 或 ![alt](url) 解析成可用的 src，返回 null 则只显示文字 */
  resolveImage?: (link: string) => string | null;
  /** 图片加载完成（尺寸变了，需要重新布局） */
  onImageLoad?: () => void;
  /**
   * PDF 截区 `![[文件.pdf#page=…&rect=…]]`：交给宿主渲染（PDF++ 画出裁切后的图），画好的图片交回 onImage。
   * 宿主画不了（没装 PDF++）返回 false，退回成指向那一页的链接
   */
  renderPdfCrop?: (
    link: string,
    el: HTMLElement,
    onImage: (img: HTMLImageElement) => void,
  ) => boolean;
  /** 点了 #标签 */
  onTag?: (tag: string, ev: MouseEvent) => void;
  /** 点了任务复选框 */
  onTaskToggle?: (ev: MouseEvent) => void;
  /** A document-aware badge; unknown definitions remain visible as their Markdown reference. */
  renderFootnote?: (id: string) => HTMLElement | null;
  /**
   * 取回这个节点上已经建好的 iframe。iframe 一旦从 DOM 里摘下来再插回去就会重新加载，
   * 所以视频这类内容必须复用同一个元素，不能每次重渲染都新建。
   */
  reuseFrame?: (src: string) => HTMLElement | null;
  /**
   * 节点里的 `![[另一张脑图]]`：宿主认出是脑图（或 .xmind）就返回一个只读预览框，不是返回 null，照常当图片 / 文字处理
   */
  mapPreview?: (link: string, param: string | undefined) => HTMLElement | null;
}

export function renderInline(el: HTMLElement, text: string, opts: InlineOptions = {}): void {
  el.textContent = "";
  const segments = carryAcrossBreaks(text.split(BR_RE));
  segments.forEach((seg, i) => {
    if (i > 0) {
      el.appendChild(createEl("br"));
    }
    renderSegment(el, seg, opts);
  });
  // 完成的任务（「完成的任务加删除线」用）：样式按这个类，不用 :has
  el.classList.toggle("has-done-task", !!el.querySelector(":scope > .mm-task.is-done"));
}

function renderSegment(el: HTMLElement, text: string, opts: InlineOptions, nested = false): void {
  let rest = text;
  const taskBox = (task: RegExpExecArray) => {
    const box = createSpan();
    box.className = "mm-task" + (task[1] === " " ? "" : " is-done");
    box.title = t("inline.toggleTask");
    box.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    box.addEventListener("click", (ev) => {
      ev.stopPropagation();
      opts.onTaskToggle?.(ev);
    });
    el.appendChild(box);
  };
  // 任务框写在标记前面（「[ ] ⭐ 事项」，#46）：按文字里的顺序显示，复选框在前
  let leadTask: RegExpExecArray | null = null;
  if (!nested && el.childElementCount === 0) {
    const lead = /^\[( |x|X)\]\s+/.exec(rest);
    if (lead && splitMarkers(rest).markers.length) {
      leadTask = lead;
      taskBox(lead);
      rest = rest.slice(lead[0].length);
    }
  }
  if (!nested && (el.childElementCount === 0 || leadTask)) {
    const { markers, rest: afterMarkers } = splitMarkers(rest);
    if (markers.length) {
      const span = createSpan();
      span.className = "mm-markers";
      span.textContent = markers.join(" ");
      el.appendChild(span);
      rest = afterMarkers;
    }
  }
  const task = nested || leadTask ? null : /^\[( |x|X)\]\s+/.exec(rest);
  if (task) {
    taskBox(task);
    rest = rest.slice(task[0].length);
  }
  let last = 0;
  for (const m of rest.matchAll(TOKEN_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) {
      appendPlain(el, rest.slice(last, idx), opts);
    }
    last = idx + m[0].length;
    if (m[1] !== undefined) {
      el.appendChild(image(m[1], m[2], m[1], opts));
    } else if (m[3] !== undefined) {
      // Obsidian 的 Markdown 图片用 ![alt|宽度](url) 表示尺寸
      const [alt, param] = splitAltParam(m[3]);
      el.appendChild(image(m[4], param, alt, opts));
    } else if (m[5] !== undefined) {
      el.appendChild(
        math(m[0].startsWith("$$") && m[0].endsWith("$$") ? `\\displaystyle ${m[5]}` : m[5], opts),
      );
    } else if (m[6] !== undefined) {
      el.appendChild(link(m[7] ?? m[6], m[6], true, opts));
    } else if (m[8] !== undefined) {
      // [文字](笔记.md)：不是网址的是笔记链接；文字里能带格式（颜色做成链接时就是这样写的）
      const internal = !/^[a-z][\w+.-]*:/i.test(m[9]);
      const href = internal ? noteHref(m[9]) : m[9];
      const a = link("", href, internal, opts);
      renderSegment(a, m[8], opts, true);
      // 文字带颜色的链接加下划线：样式按这个类，不用 :has
      if (a.querySelector(".mm-color")) {
        a.classList.add("has-color");
      }
      el.appendChild(a);
    } else if (m[10] !== undefined || m[11] !== undefined) {
      el.appendChild(nest("strong", m[10] ?? m[11], opts));
    } else if (m[12] !== undefined) {
      el.appendChild(wrap("code", m[12]));
    } else if (m[13] !== undefined) {
      el.appendChild(nest("del", m[13], opts));
    } else if (m[14] !== undefined) {
      const hc = highlightColor(m[14]);
      const e = nest("mark", hc ? m[14].slice(hc.length) : m[14], opts);
      if (hc) {
        e.dataset.highlight = hc.color;
      }
      el.appendChild(e);
    } else if (m[25] !== undefined) {
      el.appendChild(nest("mark", m[25], opts));
    } else if (m[26] !== undefined) {
      el.appendChild(nest("u", m[26], opts));
    } else if (m[15] !== undefined || m[16] !== undefined) {
      el.appendChild(nest("em", m[15] ?? m[16], opts));
    } else if (m[17] !== undefined) {
      el.appendChild(tag(m[17], opts));
    } else if (m[18] !== undefined) {
      el.appendChild(link(m[18], m[18], false, opts));
    } else if (m[19] !== undefined) {
      el.appendChild(frame(m[19], m[0], opts));
    } else if (m[20] !== undefined) {
      el.appendChild(document.createTextNode(m[20]));
    } else if (m[21] !== undefined || m[23] !== undefined) {
      const e = createEl(m[21] !== undefined ? "span" : "mark");
      if (m[21] !== undefined) {
        e.style.color = m[21];
      } else {
        e.style.background = m[23];
      }
      e.classList.add(m[21] !== undefined ? "mm-color" : "mm-bg");
      renderSegment(e, m[22] ?? m[24], opts, true);
      el.appendChild(e);
    }
  }
  if (last < rest.length) {
    appendPlain(el, rest.slice(last), opts);
  }
}

function appendPlain(el: HTMLElement, text: string, opts: InlineOptions): void {
  let position = 0;
  for (const match of text.matchAll(/\[\^([^\]\n]+)\]/g)) {
    const badge = opts.renderFootnote?.(match[1]);
    if (!badge) {
      continue;
    }
    if (match.index > position) {
      el.appendChild(plainNode(text.slice(position, match.index)));
    }
    el.append(badge);
    position = match.index + match[0].length;
  }
  if (position < text.length) {
    el.appendChild(plainNode(text.slice(position)));
  }
}

/** 普通文字：&nbsp; 显示成不换行空格（Obsidian 渲染 Markdown 也是这样），不露出字样；代码里的照原样 */
function plainNode(s: string): Text {
  return document.createTextNode(s.includes("&nbsp;") ? s.replace(/&nbsp;/g, "\u00a0") : s);
}

function math(tex: string, opts: InlineOptions): HTMLElement {
  const rendered = opts.renderMath?.(tex);
  if (rendered) {
    rendered.classList.add("mm-math");
    return rendered;
  }
  const code = wrap("code", `$${tex}$`);
  code.className = "mm-math-fallback";
  return code;
}

/** 图片节点允许的宽度范围（像素）：最小值固定，最大值是设置「图片最大宽度」（默认 800） */
export const IMAGE_MIN_WIDTH = 40;
export const IMAGE_MAX_WIDTH_DEFAULT = 800;
let imageMaxWidth = IMAGE_MAX_WIDTH_DEFAULT;
export function setImageMaxWidth(w: number): void {
  imageMaxWidth = Math.max(IMAGE_MIN_WIDTH, w);
}
export function getImageMaxWidth(): number {
  return imageMaxWidth;
}

function splitAltParam(alt: string): [string, string | undefined] {
  const i = alt.lastIndexOf("|");
  return i >= 0 ? [alt.slice(0, i), alt.slice(i + 1)] : [alt, undefined];
}

const IMG_WIKI_RE = /!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/;
const IMG_MD_RE = /!\[([^\]]*)\]\(([^)\s]+)\)/;

/** 改写标签里第一张图片的宽度参数；width 为 null 则去掉参数 */
export function setImageWidth(text: string, width: number | null): string {
  const w = width === null ? null : Math.max(1, Math.round(width));
  const wiki = IMG_WIKI_RE.exec(text);
  const md = IMG_MD_RE.exec(text);
  const first =
    wiki && md ? (wiki.index <= md.index ? "wiki" : "md") : wiki ? "wiki" : md ? "md" : null;
  if (first === "wiki" && wiki) {
    // 非数字参数（别名）保留；「别名|宽度」只换掉最后那段宽度，不然每拖一次就多接一段
    const segs = (wiki[2] ?? "").split("|");
    if (segs.length && /^\d+$/.test(segs[segs.length - 1].trim())) {
      segs.pop();
    }
    const keep = segs.join("|") || undefined;
    const parts = [wiki[1], ...(keep ? [keep] : []), ...(w !== null ? [String(w)] : [])];
    return (
      text.slice(0, wiki.index) +
      `![[${parts.join("|")}]]` +
      text.slice(wiki.index + wiki[0].length)
    );
  }
  if (first === "md" && md) {
    const [alt, param] = splitAltParam(md[1]);
    const keepAlt = param !== undefined && !/^\d+$/.test(param.trim()) ? md[1] : alt;
    const newAlt = w !== null ? `${keepAlt}|${w}` : keepAlt;
    return text.slice(0, md.index) + `![${newAlt}](${md[2]})` + text.slice(md.index + md[0].length);
  }
  return text;
}

/**
 * 改写 `<iframe …>` 上的 width / height。传 null 恢复默认 560×315
 * （iframe 没有「原始尺寸」这回事，属性本身就是尺寸）。
 */
export function setFrameSize(text: string, size: { w: number; h: number } | null): string {
  const m = FRAME_TAG_RE.exec(text);
  if (!m) {
    return text;
  }
  const w = size ? Math.max(FRAME_MIN, Math.min(FRAME_MAX, Math.round(size.w))) : FRAME_DEFAULT_W;
  const h = size ? Math.max(FRAME_MIN, Math.min(FRAME_MAX, Math.round(size.h))) : FRAME_DEFAULT_H;
  let attrs = m[1].replace(/\s*(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/gi, "");
  attrs = `width="${w}" height="${h}"${attrs.startsWith(" ") ? "" : " "}${attrs}`.trimEnd();
  return (
    text.slice(0, m.index) + `<iframe ${attrs}>${m[2] ?? ""}` + text.slice(m.index + m[0].length)
  );
}

/** 节点里嵌入的脑图预览的尺寸 */
export const MAP_MIN_W = 160;
export const MAP_MAX_W = 1200;
export const MAP_MIN_H = 100;
export const MAP_MAX_H = 900;
export const MAP_DEFAULT_W = 320;
export const MAP_DEFAULT_H = 200;

/** `![[脑图|参数]]` 的参数 → 预览大小：`400` 定宽、高按 5:8；`480x300` 宽高都定；别的（没写、80%）是默认 320×200 */
export function mapSize(param: string | undefined): { w: number; h: number } {
  const p = (param ?? "").trim();
  const clampW = (v: number) => Math.max(MAP_MIN_W, Math.min(MAP_MAX_W, Math.round(v)));
  const clampH = (v: number) => Math.max(MAP_MIN_H, Math.min(MAP_MAX_H, Math.round(v)));
  const both = /^(\d+)\s*[x×]\s*(\d+)$/i.exec(p);
  if (both) {
    return { w: clampW(Number(both[1])), h: clampH(Number(both[2])) };
  }
  if (/^\d+$/.test(p)) {
    const w = clampW(Number(p));
    return { w, h: clampH((w * 5) / 8) };
  }
  return { w: MAP_DEFAULT_W, h: MAP_DEFAULT_H };
}

/** 把文字里第一个指向 link 的 `![[…]]` 的大小改成 宽x高（size 为 null 去掉，恢复默认） */
export function setMapSize(
  text: string,
  link: string,
  size: { w: number; h: number } | null,
): string {
  const re = /!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g;
  for (const m of text.matchAll(re)) {
    if (m[1].trim() !== link.trim()) {
      continue;
    }
    const param = size ? `|${Math.round(size.w)}x${Math.round(size.h)}` : "";
    const idx = m.index ?? 0;
    return text.slice(0, idx) + `![[${m[1]}${param}]]` + text.slice(idx + m[0].length);
  }
  return text;
}

const FRAME_TAG_RE = /<iframe\s([^>]*?)\/?>(\s*<\/iframe>)?/i;

export const FRAME_MIN = 80;
export const FRAME_MAX = 1200;
export const FRAME_DEFAULT_W = 560;
export const FRAME_DEFAULT_H = 315;

const ATTR_RE = /([A-Za-z][\w-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/** 把 `<iframe …>` 的属性串拆成键值对，键统一小写 */
function parseAttrs(raw: string): Map<string, string> {
  const out = new Map<string, string>();
  for (let m = ATTR_RE.exec(raw); m; m = ATTR_RE.exec(raw)) {
    out.set(m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? "");
  }
  ATTR_RE.lastIndex = 0;
  return out;
}

function frameSize(v: string | undefined, fallback: number): number {
  const n = Number.parseInt(v ?? "", 10);
  if (!Number.isFinite(n)) {
    return fallback;
  }
  return Math.max(FRAME_MIN, Math.min(FRAME_MAX, n));
}

/**
 * 默认不自动播放。B 站这类播放器不带参数就直接开播，而 iframe 的 allow 权限策略在
 * Obsidian 的 Electron 里拦不住（实测给不给 autoplay 权限都照播），只有 URL 参数管用。
 * `autoplay=0` 是各家播放器通用的写法，认不出这个参数的站点会忽略它，没有副作用。
 * 用户自己写了 autoplay= 就听用户的。只改渲染用的地址，笔记里的原文不动。
 */
export function noAutoplay(src: string): string {
  if (/[?&]autoplay=/i.test(src)) {
    return src;
  }
  return src + (src.includes("?") ? "&" : "?") + "autoplay=0";
}

/**
 * `<iframe …>` 嵌入。只接 http(s) 的 src —— javascript:／data: 一律退回显示原文，
 * 免得节点文本变成可执行的东西。宽高钳在 80–1200 之间，防止一个节点把画布撑爆。
 */
function frame(attrsRaw: string, original: string, opts: InlineOptions): HTMLElement {
  const attrs = parseAttrs(attrsRaw);
  const src = attrs.get("src") ?? "";
  if (!/^https?:\/\//i.test(src)) {
    return wrap("span", original);
  }
  const w = frameSize(attrs.get("width"), FRAME_DEFAULT_W);
  const h = frameSize(attrs.get("height"), FRAME_DEFAULT_H);
  const finalSrc = noAutoplay(src);
  // 复用已有的那个，不然每次重渲染视频都从头开始
  const kept = opts.reuseFrame?.(finalSrc);
  const existing = kept?.tagName === "IFRAME" ? (kept as HTMLIFrameElement) : null;
  const f = existing ?? createEl("iframe");
  f.className = "mm-frame";
  // 拖手柄改大小时写的是行内样式，复用时先清掉，让下面的属性说了算
  f.setCssStyles({ width: "", height: "" });
  f.width = String(w);
  f.height = String(h);
  const title = attrs.get("title");
  if (title) {
    f.title = title;
  }
  if (attrs.has("allowfullscreen")) {
    f.allowFullscreen = true;
  }
  if (attrs.has("allow")) {
    f.allow = attrs.get("allow")!;
  }
  if (!existing) {
    f.src = finalSrc;
  }
  // 盖一层挡板：跨域 iframe 里点了哪儿我们看不见，不挡的话随手一点就跳去源站。
  // 挡板吃掉所有鼠标事件，节点照常能选能拖；双击挡板才把播放器放开（见 canvas.ts）。
  return shielded(f);
}

/** 播放器外面包一层挡板：平时点它是选中、拖动节点，双击或点「激活」才轮到播放器自己（见 canvas.ts） */
function shielded(player: HTMLElement): HTMLElement {
  const box = createSpan();
  box.className = "mm-frame-box";
  const shield = createSpan();
  shield.className = "mm-frame-shield";
  // 双击画面之外再给一个明确的按钮，不用猜交互（点击处理在 canvas.ts 里挂）
  const activate = createEl("button");
  activate.type = "button";
  activate.className = "mm-frame-activate";
  activate.textContent = t("inline.activate");
  shield.append(activate);
  box.append(player, shield);
  return box;
}

/** Obsidian 自己能嵌入播放的视频、音频格式 */
const VIDEO_EXTS = new Set(["mp4", "webm", "ogv", "mov", "mkv", "m4v"]);
const AUDIO_EXTS = new Set(["mp3", "wav", "m4a", "ogg", "3gp", "flac", "aac", "opus"]);

/** `![[片段.mp4]]` 这类嵌入是视频还是音频；都不是返回 null */
export function mediaKind(link: string): MediaKind | null {
  const ext = /\.([a-z0-9]+)$/i.exec(link.split(/[#?]/)[0])?.[1]?.toLowerCase() ?? "";
  return VIDEO_EXTS.has(ext) ? MediaKind.Video : AUDIO_EXTS.has(ext) ? MediaKind.Audio : null;
}

/**
 * 视频、音频（#40）：和网页播放器一样外面盖挡板，单击选中节点、拖得动，双击或点「激活」后才能点播放。
 * 视频的宽度参数（`![[片段.mp4|400]]`）和图片一样，高度跟着画面比例走。复用已经建好的元素，重渲染不会从头播
 */
function media(
  kind: MediaKind,
  link: string,
  param: string | undefined,
  alt: string,
  opts: InlineOptions,
): HTMLElement {
  const src = opts.resolveImage ? opts.resolveImage(link) : /^https?:\/\//.test(link) ? link : null;
  if (!src) {
    return wrap("span", alt || link);
  }
  const reused = opts.reuseFrame?.(src);
  const existing =
    reused && reused.tagName.toLowerCase() === String(kind) ? (reused as HTMLMediaElement) : null;
  const m = existing ?? createEl(kind);
  m.className = `mm-frame mm-media is-${kind}`;
  m.setCssStyles({ width: "" });
  const width =
    kind === MediaKind.Video && param && /^\d+$/.test(param.trim()) ? Number(param) : null;
  if (width) {
    m.style.width = `${Math.max(IMAGE_MIN_WIDTH, Math.min(imageMaxWidth, width))}px`;
    m.classList.add("has-size");
  }
  if (!existing) {
    m.controls = true;
    m.preload = "metadata";
    if (kind === MediaKind.Video) {
      (m as HTMLVideoElement).playsInline = true;
    }
    // 视频要等读到画面尺寸才知道多高
    m.addEventListener("loadedmetadata", () => opts.onImageLoad?.());
    m.addEventListener("error", () => {
      m.closest(".mm-frame-box")?.replaceWith(wrap("span", alt || link));
      opts.onImageLoad?.();
    });
    m.src = src;
  }
  return shielded(m);
}

/** 图片：`![[文件|宽度]]` 的参数若是数字就当宽度；解析不到就显示文字 */
function image(
  link: string,
  param: string | undefined,
  alt: string,
  opts: InlineOptions,
): HTMLElement {
  if (isPdfCrop(link)) {
    return pdfCrop(link, param, opts);
  }
  const kind = mediaKind(link);
  if (kind) {
    return media(kind, link, param, alt, opts);
  }
  // 不是图片扩展名的（笔记、.xmind）先问宿主是不是脑图
  if (opts.mapPreview && mayBeMap(link)) {
    const preview = opts.mapPreview(link, param);
    if (preview) {
      return preview;
    }
  }
  const src = opts.resolveImage ? opts.resolveImage(link) : /^https?:\/\//.test(link) ? link : null;
  if (!src) {
    return wrap("span", alt || link);
  }
  const img = createEl("img");
  img.className = "mm-img";
  img.src = src;
  img.alt = alt;
  img.draggable = false;
  const width = param && /^\d+$/.test(param.trim()) ? Number(param) : null;
  if (width) {
    // 明确设了宽度就以它为准，不受默认缩略图上限约束
    img.style.width = `${Math.max(IMAGE_MIN_WIDTH, Math.min(imageMaxWidth, width))}px`;
    img.classList.add("has-size");
  }
  img.addEventListener("load", () => opts.onImageLoad?.());
  img.addEventListener("error", () => {
    img.replaceWith(wrap("span", alt || link));
    opts.onImageLoad?.();
  });
  return img;
}

/** 图片扩展名：这些不用问宿主是不是脑图 */

/** `![[…]]` 可能指向一张脑图（笔记、.xmind）：不是图片、音视频、PDF、网址 */
export function mayBeMap(link: string): boolean {
  const path = link.split(/[#|]/)[0].trim();
  if (!path || /^[a-z][\w+.-]*:/i.test(path)) {
    return false;
  }
  if (isImageTarget(path) || mediaKind(path) || /\.pdf$/i.test(path)) {
    return false;
  }
  return !/\.[a-z0-9]+$/i.test(path) || /\.(md|xmind)$/i.test(path);
}

/** PDF++ 的截区嵌入：链接指向 PDF 里的一块矩形（`#page=1&rect=x1,y1,x2,y2`） */
export function isPdfCrop(link: string): boolean {
  return /\.pdf#/i.test(link) && /[#&]rect=/i.test(link);
}

/**
 * PDF 截区：参数里最后一段是数字就当宽度（和普通图片一样拖手柄改），其余是 PDF++ 写的显示文字。
 * 宿主（PDF++）画出来的图片挂上 mm-img，看大图、复制图片、改宽度都和普通图片一样
 */
function pdfCrop(target: string, param: string | undefined, opts: InlineOptions): HTMLElement {
  const parts = (param ?? "").split("|");
  const last = parts[parts.length - 1].trim();
  const width = /^\d+$/.test(last) ? Number(last) : null;
  const label = parts
    .filter((p, i) => p.trim() && !(i === parts.length - 1 && width !== null))
    .join("|");
  const box = createSpan();
  box.className = "mm-pdf-crop";
  const ok = opts.renderPdfCrop?.(target, box, (img) => {
    img.classList.add("mm-img");
    img.draggable = false;
    if (width) {
      img.style.width = `${Math.max(IMAGE_MIN_WIDTH, Math.min(imageMaxWidth, width))}px`;
      img.classList.add("has-size");
    }
    opts.onImageLoad?.();
  });
  if (ok) {
    // 截区整块是图片（单击选中、双击看大图），跳回 PDF 走角上的按钮，和选区节点点文字跳过去一样
    const jump = createEl("button", { cls: "mm-pdf-jump" });
    jump.type = "button";
    jump.textContent = "↗";
    jump.setAttribute("aria-label", t("canvas.jumpToPdf"));
    jump.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    jump.addEventListener("dblclick", (ev) => ev.stopPropagation());
    jump.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      opts.onLink?.(target, true, ev);
    });
    box.append(jump);
    return box;
  }
  // 画不了截区：显示成指向那一页的链接
  const file = target.split("#")[0].split("/").pop() ?? target;
  const page = /[#&]page=(\d+)/.exec(target)?.[1];
  return link(
    label || (page ? `${file}, p.${page}` : file),
    target.replace(/&rect=[^&]*/i, ""),
    true,
    opts,
  );
}

function tag(name: string, opts: InlineOptions): HTMLElement {
  const a = createEl("a");
  a.className = "tag mm-tag";
  a.textContent = `#${name}`;
  a.href = "#";
  a.addEventListener("pointerdown", (ev) => ev.stopPropagation());
  a.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    opts.onTag?.(`#${name}`, ev);
  });
  return a;
}

/** 粗体、斜体这类里面还能再有格式（比如粗体里的一段颜色） */
function nest(tag: keyof HTMLElementTagNameMap, text: string, opts: InlineOptions): HTMLElement {
  const e = createEl(tag);
  renderSegment(e, text, opts, true);
  return e;
}

function wrap(tag: keyof HTMLElementTagNameMap, text: string): HTMLElement {
  const e = createEl(tag);
  e.textContent = text;
  return e;
}

function link(label: string, href: string, internal: boolean, opts: InlineOptions): HTMLElement {
  const a = createEl("a");
  a.textContent = label;
  a.className = internal ? "internal-link mm-link" : "external-link mm-link";
  a.setAttribute("data-href", href);
  a.href = internal ? "#" : href;
  if (!internal) {
    a.target = "_blank";
    a.rel = "noopener";
  }
  a.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    opts.onLink?.(href, internal, ev);
  });
  if (internal && opts.onHover) {
    a.addEventListener("mouseover", (ev) => opts.onHover?.(href, ev, a));
  }
  return a;
}

/** 编辑框里的换行 ⇄ 存储用的 <br> */
export function toEditableText(text: string, keepEdgeSpaces = false): string {
  // 跨行的格式在换行处收尾、下一行再接上：编辑框一行一行认格式，跨行的认不出来会露出源码
  const lines = carryAcrossBreaks(text.split(/<br\s*\/?>/i));
  return (keepEdgeSpaces ? lines.map(edgeNbspToSpaces) : lines).join("\n");
}
/**
 * 设置「保留节点开头结尾的空格」：Markdown 列表项、标题开头结尾的空格存不住，文件里写成 &nbsp;，编辑框里显示成普通空格（群里反馈）。
 * 只认每行开头、结尾连着的 &nbsp;；中间的不动
 */
export function edgeNbspToSpaces(line: string): string {
  return line
    .replace(/^(?:&nbsp;)+/, (m) => " ".repeat(m.length / 6))
    .replace(/(?:&nbsp;)+$/, (m) => " ".repeat(m.length / 6));
}
export function edgeSpacesToNbsp(line: string): string {
  // 制表符这类别的空白照旧去掉，只留普通空格；整行都是空白的算空行
  const l = line.replace(/^[^\S ]+|[^\S ]+$/g, "");
  if (!l.trim()) {
    return "";
  }
  return l
    .replace(/^ +/, (m) => "&nbsp;".repeat(m.length))
    .replace(/ +$/, (m) => "&nbsp;".repeat(m.length));
}
export function fromEditableText(
  text: string,
  keepBlankLines = false,
  keepEdgeSpaces = false,
): string {
  const lines = text
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => (keepEdgeSpaces ? edgeSpacesToNbsp(l) : l.trim()));
  if (!keepBlankLines) {
    return lines.filter(Boolean).join("<br>");
  }
  // 设置「保留节点里的空行」：中间的空行原样留着（连着的 <br><br>），只去掉开头、结尾多出来的空行
  while (lines.length && !lines[0]) {
    lines.shift();
  }
  while (lines.length && !lines[lines.length - 1]) {
    lines.pop();
  }
  return lines.join("<br>");
}
