import { t } from "@/src/core/i18n";
import { formatSpans } from "@/src/domain/content";
/** 答案标记：背诵模式下带它的节点连同子树整个遮住，点一下揭开；截图题、文字题都能用 */
export const ANSWER_MARKER = "🙈";
/** 可加在节点开头的标记（emoji，存在文字里，任何地方都能显示） */
/** name 是界面上的分组名，用 getter 在用到时才查字典；emoji 本身是数据，不翻译 */
export const MARKER_GROUPS: { readonly name: string; emojis: string[]; exclusive: boolean }[] = [
  {
    get name() {
      return t("marker.priority");
    },
    emojis: ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"],
    exclusive: true,
  },
  {
    get name() {
      return t("marker.progress");
    },
    emojis: ["⏳", "✅", "❌"],
    exclusive: true,
  },
  {
    get name() {
      return t("marker.flags");
    },
    emojis: ["🚩", "🟧", "🟨", "🟩", "🟦", "🟪"],
    exclusive: false,
  },
  {
    get name() {
      return t("marker.symbols");
    },
    emojis: ["⭐", "❗", "❓", "💡", "⚠️", "🔥", "❤️", "📌"],
    exclusive: false,
  },
  {
    get name() {
      return t("marker.recite");
    },
    emojis: [ANSWER_MARKER],
    exclusive: false,
  },
];
const BUILTIN_GROUPS = MARKER_GROUPS.length;
let ALL_MARKERS = MARKER_GROUPS.flatMap((g) => g.emojis);

/**
 * 设置里填的自定义标记：一个字形一个标记，只认 emoji 和非 ASCII 的符号。
 * 字母、数字、ASCII 符号不行：它们出现在节点开头再正常不过（「A 方案」「# 标题」），会被误当成标记
 */
export function parseCustomMarkers(input: string): string[] {
  // Intl.Segmenter 不在这里的 TS lib 里，Electron 有；万一没有就按空白切
  type Seg = { segment(s: string): Iterable<{ segment: string }> };
  const Segmenter = (
    Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => Seg }
  ).Segmenter;
  const parts = Segmenter
    ? [...new Segmenter(undefined, { granularity: "grapheme" }).segment(input)].map(
        (x) => x.segment,
      )
    : input.split(/\s+/);
  const out: string[] = [];
  for (const segment of parts) {
    if (/^[\s,，、]+$/.test(segment)) {
      continue;
    }
    const emoji = /\p{Extended_Pictographic}|\u20e3/u.test(segment);
    const symbol =
      /^[\p{S}\p{P}]+$/u.test(segment) && ![...segment].some((ch) => ch.charCodeAt(0) < 0x80);
    if ((emoji || symbol) && !out.includes(segment)) {
      out.push(segment);
    }
  }
  return out;
}

/** 换掉自定义那一组（和内置重复的跳过）；空列表就是没有自定义组 */
export function setCustomMarkers(emojis: string[], exclusive: boolean): void {
  MARKER_GROUPS.splice(BUILTIN_GROUPS);
  const builtin = new Set(MARKER_GROUPS.flatMap((g) => g.emojis));
  const list = emojis.filter((e) => !builtin.has(e));
  if (list.length) {
    MARKER_GROUPS.push({
      get name() {
        return t("marker.custom");
      },
      emojis: list,
      exclusive,
    });
  }
  ALL_MARKERS = MARKER_GROUPS.flatMap((g) => g.emojis);
}

/** 标签开头连续的标记 emoji 与其余文字 */
export function splitMarkers(text: string): { markers: string[]; rest: string } {
  const markers: string[] = [];
  // 任务框写在最前面（「[ ] ⭐ 事项」，Obsidian 认得出是任务，#46）：先跳过它找标记，任务框留在 rest 开头。
  // 老写法「⭐ [ ] 事项」照样认：两种写法拆出来一样
  const lead = TASK_LEAD.exec(text);
  let rest = lead ? text.slice(lead[0].length) : text;
  for (;;) {
    const hit = ALL_MARKERS.find((m) => rest.startsWith(m));
    if (!hit) {
      break;
    }
    markers.push(hit);
    rest = rest.slice(hit.length).replace(/^\s+/, "");
  }
  if (lead) {
    rest = markers.length ? lead[0] + rest : text;
  }
  return { markers, rest };
}

/** 开头的任务框（和 TASK_RE 一样，放在这里是因为 splitMarkers 先用到） */
const TASK_LEAD = /^\[( |x|X)\]\s+/;

/** 标记和后面的文字拼回去：后面以任务框开头时任务框放最前面（「[ ] ⭐ 事项」），Obsidian 才认得出是任务（#46） */
export function joinMarkers(markers: readonly string[], rest: string): string {
  const task = markers.length ? TASK_LEAD.exec(rest) : null;
  if (task) {
    return [task[0].trimEnd(), ...markers, rest.slice(task[0].length)].filter(Boolean).join(" ");
  }
  return [...markers, rest].filter(Boolean).join(" ");
}

/** 切换一个标记：同组互斥的会替换，已有的会移除 */
export function toggleMarker(text: string, emoji: string): string {
  const { markers, rest } = splitMarkers(text);
  const group = MARKER_GROUPS.find((g) => g.emojis.includes(emoji));
  let next: string[];
  if (markers.includes(emoji)) {
    next = markers.filter((m) => m !== emoji);
  } else if (group?.exclusive) {
    next = [...markers.filter((m) => !group.emojis.includes(m)), emoji];
  } else {
    next = [...markers, emoji];
  }
  // 组内顺序固定：优先级、进度、旗帜、符号
  next.sort((a, b) => ALL_MARKERS.indexOf(a) - ALL_MARKERS.indexOf(b));
  return joinMarkers(next, rest);
}

/** 节点开头有没有答案标记 */
export function isAnswer(text: string): boolean {
  return splitMarkers(text).markers.includes(ANSWER_MARKER);
}

const TASK_RE = /^\[( |x|X)\]\s+/;

/**
 * 切换任务复选框。check（点节点上的复选框）：[ ] ⇄ [x]，没有就加 [ ]；
 * add-remove（菜单「任务复选框」）：有就去掉，没有就加 [ ]。
 * 新加的任务框放在最前面、标记之前（「[ ] ⭐ 事项」）：放在标记后面 Obsidian 就不当它是任务了（#46）。
 * 已经有的（包括老写法「⭐ [ ] 事项」）在原地切换、去掉，不挪位置
 */
export function toggleTask(text: string, mode: "check" | "add-remove" = "check"): string {
  const flip = (box: string) => (box === " " ? "[x]" : "[ ]");
  const lead = TASK_RE.exec(text);
  if (lead) {
    const after = text.slice(lead[0].length);
    return mode === "add-remove" ? after : `${flip(lead[1])} ${after}`;
  }
  const { markers, rest } = splitMarkers(text);
  const m = TASK_RE.exec(rest);
  if (!m) {
    return `[ ] ${text}`;
  }
  const body = rest.slice(m[0].length);
  if (mode === "add-remove") {
    // 老写法「⭐ [ ] 🌟事项」是 0.88 及以前从「⭐🌟事项」加出来的：任务框两边的空格都是当时插的。
    // 去掉时后面紧跟 emoji、符号就贴回标记（「⭐🌟事项」），跟着文字照旧空一格（「🙈 [ ] 事项」→「🙈 事项」，#46）
    const glue = /^[\p{Extended_Pictographic}\p{Emoji_Presentation}]/u.test(body);
    return markers.join(" ") + (glue ? "" : " ") + body;
  }
  return [...markers, `${flip(m[1])} ${body}`].join(" ");
}

/** 节点是不是一个选择题选项：[x] 是正确选项，[ ] 是错误选项，不是选项返回 null */
export function taskState(text: string): "done" | "todo" | null {
  const m = TASK_RE.exec(splitMarkers(text).rest);
  return m ? (m[1] === " " ? "todo" : "done") : null;
}

const WIKILINK_ONLY = /^\s*\[\[([^\]|]+)(?:\|([^\]]+))?\]\]\s*$/;

/** 格式记号：颜色、荧光笔、下划线的标签，换行，加粗、斜体、高亮、删除线的符号 */
const MARKUP_RE = /(<\/?(?:span|mark|u)\b[^>]*>|<br\s*\/?>|\*\*|\*|==(?:🔴|🟠|🟡|🟢|🔵|🟣)?|~~)/u;
const WIKILINK_G = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
/** Markdown 链接 [文字](地址)：文字里可以有转义的方括号 */
const MDLINK_G = /\[((?:\\.|[^\]\\])+)\]\(([^)\s]+)\)/g;

/** [文字](笔记.md) 的地址 → 笔记名（去掉 .md，还原 %20 这类转义） */
export function noteHref(href: string): string {
  let h = href.replace(/^<|>$/g, "");
  try {
    h = decodeURI(h);
  } catch {
    // 不是合法的转义：原样
  }
  return h.replace(/\.md$/i, "");
}

const isUrl = (href: string) => /^[a-z][\w+.-]*:/i.test(href);

/**
 * 标签整个就是一个笔记链接时，返回目标与别名。带格式的节点做成链接后，是好几段指向同一篇的链接
 * （[[笔记|前面]][<span style="color:…">红字</span>](笔记.md)），去掉格式记号后只剩这些链接的也算
 */
export function wikilinkOf(text: string): { target: string; alias?: string } | null {
  const m = WIKILINK_ONLY.exec(text);
  if (m) {
    return { target: m[1].trim(), alias: m[2]?.trim() };
  }
  // Markdown 写的笔记链接先换成 [[笔记]]，再按段检查
  const t = text.replace(MDLINK_G, (all, _label: string, href: string) =>
    isUrl(href) ? all : `[[${noteHref(href)}]]`,
  );
  const parts = t.split(MARKUP_RE).filter((p, i) => i % 2 === 0 && p.trim());
  if (!parts.length) {
    return null;
  }
  let target: string | null = null;
  for (const p of parts) {
    // 这一段只能是挨着的几个链接，中间不能有别的字
    if (p.replace(WIKILINK_G, "").trim()) {
      return null;
    }
    for (const one of p.matchAll(WIKILINK_G)) {
      const tg = one[1].trim();
      if (target !== null && tg !== target) {
        return null;
      }
      target = tg;
    }
  }
  return target ? { target } : null;
}

/** 笔记名写进 Markdown 链接的地址：空格这类转义，加上 .md */
function mdHref(target: string): string {
  return `${target.replace(/ /g, "%20").replace(/\(/g, "%28").replace(/\)/g, "%29")}.md`;
}
const escLabel = (s: string) => s.replace(/[[\]]/g, (c) => `\\${c}`);

/** 一段不含 HTML 标签的文字做成链接：格式符号之间的每段字各自 [[笔记|字]]，已经带链接的那段不动 */
function linkPlain(text: string, target: string): string {
  return text
    .split(MARKUP_RE)
    .map((p, i) => {
      if (i % 2 === 1 || !p.trim() || /\[\[|\]\(/.test(p)) {
        return p;
      }
      const lead = /^\s*/.exec(p)![0];
      const tail = /\s*$/.exec(p)![0];
      const body = p.trim();
      return `${lead}${body === target ? `[[${target}]]` : `[[${target}|${body}]]`}${tail}`;
    })
    .join("");
}

const HTML_TAG = /<(span|mark|u)\b[^>]*>|<\/(span|mark|u)>/gi;

/**
 * 把一段文字做成指向 target 的链接，保留格式：
 * - 包在颜色、荧光笔、下划线这些 HTML 标签里的部分，写成 [<span …>文字</span>](笔记.md)：Obsidian 的实时预览不解析标签里面的
 *   [[链接]]，会原样露出方括号；Markdown 链接的文字里放标签，阅读视图、实时预览、脑图里都显示成带颜色的链接
 * - 其余部分写成 [[笔记|文字]]，加粗这些符号留在链接外面
 * 没有格式时就是 [[笔记|文字]]（文字和笔记同名时 [[笔记]]）
 */
export function linkWholeText(text: string, target: string): string {
  let out = "";
  let last = 0;
  let depth = 0;
  let segStart = -1;
  for (const m of text.matchAll(HTML_TAG)) {
    const i = m.index ?? 0;
    if (m[1]) {
      if (depth === 0) {
        out += linkPlain(text.slice(last, i), target);
        segStart = i;
      }
      depth++;
    } else if (depth > 0) {
      depth--;
      if (depth === 0) {
        const end = i + m[0].length;
        const seg = text.slice(segStart, end);
        out += /\[\[|\]\(/.test(seg) ? seg : `[${escLabel(seg)}](${mdHref(target)})`;
        last = end;
      }
    }
  }
  // 没配对的标签：剩下的原样当普通文字处理
  out += depth > 0 ? text.slice(segStart) : linkPlain(text.slice(last), target);
  return out;
}

/**
 * 把 text 里 [from, to) 这段字做成链接（编辑时选中一段字按 ⌘K）。选区落在一段颜色（HTML 标签）中间时，
 * 在选区两头把那段颜色断开，选中的字单独做成带颜色的链接，不把 [[链接]] 塞进标签里
 */
export function linkRange(text: string, from: number, to: number, target: string): string {
  const html = formatSpans(text).filter((s) => s.html && s.innerFrom <= from && to <= s.innerTo);
  const outer = [...html].sort((a, b) => a.from - b.from);
  const opens = outer.map((s) => text.slice(s.from, s.innerFrom)).join("");
  const closes = [...outer]
    .reverse()
    .map((s) => text.slice(s.innerTo, s.to))
    .join("");
  const part = text.slice(from, to);
  const linked = html.length
    ? `[${escLabel(opens + part + closes)}](${mdHref(target)})`
    : linkWholeText(part, target);
  const joined = text.slice(0, from) + closes + linked + opens + text.slice(to);
  // 断开时两头可能留下空的标签对：<span …></span>
  return joined.replace(/<(span|mark|u)\b[^>]*><\/\1>/gi, "");
}

/** 取消链接：指向 target 的 [[target|文字]] 换回文字，[[target]] 换回 target，[文字](target.md) 换回文字；格式原样留着 */
export function unlinkText(text: string, target: string): string {
  return text
    .replace(WIKILINK_G, (all, tg: string, alias?: string) =>
      tg.trim() === target ? (alias ?? tg).trim() : all,
    )
    .replace(MDLINK_G, (all, label: string, href: string) =>
      !isUrl(href) && noteHref(href) === target ? label.replace(/\\([[\]])/g, "$1") : all,
    );
}

const TAG_RE = /<(span|mark|u)\b[^>]*>|<\/(span|mark|u)>/gi;
const MD_DELIMS = ["**", "==", "~~"];

/**
 * 按 <br> 切开的几行：一个格式跨了行（<span style="color:…">第一行<br>第二行</span>、**粗<br>体**），
 * 在这一行末尾先收尾、下一行开头再接上，每一行自己就是完整的，才认得出来。只改显示，不动存的文字
 */
export function carryAcrossBreaks(segments: string[]): string[] {
  if (segments.length < 2) {
    return segments;
  }
  const open: { name: string; tag: string }[] = [];
  const md = new Set<string>();
  return segments.map((seg) => {
    const prefix = open.map((o) => o.tag).join("") + MD_DELIMS.filter((d) => md.has(d)).join("");
    for (const m of seg.matchAll(TAG_RE)) {
      if (m[1]) {
        open.push({ name: m[1].toLowerCase(), tag: m[0] });
      } else {
        const name = m[2].toLowerCase();
        for (let i = open.length - 1; i >= 0; i--) {
          if (open[i].name === name) {
            open.splice(i, 1);
            break;
          }
        }
      }
    }
    for (const d of MD_DELIMS) {
      if ((seg.split(d).length - 1) % 2) {
        if (md.has(d)) {
          md.delete(d);
        } else {
          md.add(d);
        }
      }
    }
    const suffix =
      MD_DELIMS.filter((d) => md.has(d))
        .reverse()
        .join("") +
      [...open]
        .reverse()
        .map((o) => `</${o.name}>`)
        .join("");
    return prefix + seg + suffix;
  });
}

/** 节点标签里的 <br> 是多行文本的存储形式（标题里放不下真正的换行） */
