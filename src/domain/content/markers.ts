/** 解析出的任务完成状态；非任务仍返回 null。 */
export enum TaskState {
  Done = "done",
  Todo = "todo",
}

/** 任务复选框的切换操作。 */
export enum TaskToggleMode {
  Check = "check",
  AddRemove = "add-remove",
}

/** 标记分组的业务身份，不包含语言或界面标签。 */
export enum MarkerGroupKind {
  Priority = "priority",
  Progress = "progress",
  Flags = "flags",
  Symbols = "symbols",
  Recite = "recite",
  Custom = "custom",
}

/** 背诵模式的答案标记；节点文字中的 emoji 随正文保存。 */
export const ANSWER_MARKER = "🙈";
/** 可加在节点开头的标记（emoji，存在文字里，任何地方都能显示） */
/** 分组种类与 emoji 属于业务数据；显示名由 UI 翻译。 */
export const MARKER_GROUPS: { kind: MarkerGroupKind; emojis: string[]; exclusive: boolean }[] = [
  {
    kind: MarkerGroupKind.Priority,
    emojis: ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"],
    exclusive: true,
  },
  {
    kind: MarkerGroupKind.Progress,
    emojis: ["⏳", "✅", "❌"],
    exclusive: true,
  },
  {
    kind: MarkerGroupKind.Flags,
    emojis: ["🚩", "🟧", "🟨", "🟩", "🟦", "🟪"],
    exclusive: false,
  },
  {
    kind: MarkerGroupKind.Symbols,
    emojis: ["⭐", "❗", "❓", "💡", "⚠️", "🔥", "❤️", "📌"],
    exclusive: false,
  },
  {
    kind: MarkerGroupKind.Recite,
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
      kind: MarkerGroupKind.Custom,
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
export function toggleTask(text: string, mode: TaskToggleMode = TaskToggleMode.Check): string {
  const flip = (box: string) => (box === " " ? "[x]" : "[ ]");
  const lead = TASK_RE.exec(text);
  if (lead) {
    const after = text.slice(lead[0].length);
    return mode === TaskToggleMode.AddRemove ? after : `${flip(lead[1])} ${after}`;
  }
  const { markers, rest } = splitMarkers(text);
  const m = TASK_RE.exec(rest);
  if (!m) {
    return `[ ] ${text}`;
  }
  const body = rest.slice(m[0].length);
  if (mode === TaskToggleMode.AddRemove) {
    // 老写法「⭐ [ ] 🌟事项」是 0.88 及以前从「⭐🌟事项」加出来的：任务框两边的空格都是当时插的。
    // 去掉时后面紧跟 emoji、符号就贴回标记（「⭐🌟事项」），跟着文字照旧空一格（「🙈 [ ] 事项」→「🙈 事项」，#46）
    const glue = /^[\p{Extended_Pictographic}\p{Emoji_Presentation}]/u.test(body);
    return markers.join(" ") + (glue ? "" : " ") + body;
  }
  return [...markers, `${flip(m[1])} ${body}`].join(" ");
}

/** 节点是不是一个选择题选项：[x] 是正确选项，[ ] 是错误选项，不是选项返回 null */
export function taskState(text: string): TaskState | null {
  const m = TASK_RE.exec(splitMarkers(text).rest);
  return m ? (m[1] === " " ? TaskState.Todo : TaskState.Done) : null;
}
