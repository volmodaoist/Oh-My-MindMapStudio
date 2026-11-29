import { HighlightColor } from "@/src/domain/content";
import { InlineFormatKind } from "@/src/domain/content/format";
import assert from "node:assert/strict";
import test from "node:test";
import {
  applyInlineFormat,
  highlightColor,
  highlightOf,
  parseColorList,
  type InlineFormat,
} from "@/src/domain/content";

/** 用 [ ] 标出选区，返回格式化后的文字，新选区同样用 [ ] 标出 */
function run(marked: string, fmt: InlineFormat): string {
  const s = marked.indexOf("[");
  const e = marked.indexOf("]") - 1;
  const text = marked.replace("[", "").replace("]", "");
  const r = applyInlineFormat(text, s, e, fmt);
  return r.text.slice(0, r.start) + "[" + r.text.slice(r.start, r.end) + "]" + r.text.slice(r.end);
}
const RED = { kind: InlineFormatKind.Color, color: "#e03e3e" } as const;
const BLUE = { kind: InlineFormatKind.Color, color: "#2f80ed" } as const;
const YEL = { kind: InlineFormatKind.Bg, color: "#ffd43b" } as const;

test("粗体、斜体、高亮：包上和取消", () => {
  assert.equal(run("一段[文字]内容", { kind: InlineFormatKind.Bold }), "一段**[文字]**内容");
  assert.equal(run("一段**[文字]**内容", { kind: InlineFormatKind.Bold }), "一段[文字]内容");
  assert.equal(run("一段[**文字**]内容", { kind: InlineFormatKind.Bold }), "一段[文字]内容");
  assert.equal(run("一段[文字]内容", { kind: InlineFormatKind.Italic }), "一段*[文字]*内容");
  assert.equal(run("一段*[文字]*内容", { kind: InlineFormatKind.Italic }), "一段[文字]内容");
  assert.equal(run("一段[文字]内容", { kind: InlineFormatKind.Highlight }), "一段==[文字]==内容");
  assert.equal(run("一段==[文字]==内容", { kind: InlineFormatKind.Highlight }), "一段[文字]内容");
});

test("粗体里切斜体不会吃掉粗体的星号", () => {
  assert.equal(run("**[文字]**", { kind: InlineFormatKind.Italic }), "***[文字]***");
  assert.equal(run("***[文字]***", { kind: InlineFormatKind.Italic }), "**[文字]**");
  assert.equal(run("*[文字]*", { kind: InlineFormatKind.Bold }), "***[文字]***");
  assert.equal(run("***[文字]***", { kind: InlineFormatKind.Bold }), "*[文字]*");
});

test("选区两头的空白不进格式，跨行逐行包", () => {
  assert.equal(run("一段[ 文字 ]内容", { kind: InlineFormatKind.Bold }), "一段 **[文字]** 内容");
  assert.equal(
    run("[第一行\n第二行]", RED),
    '<span style="color:#e03e3e">[第一行</span>\n<span style="color:#e03e3e">第二行]</span>',
  );
});

test("没选文字：作用于整段", () => {
  const r = applyInlineFormat("整段文字", 2, 2, { kind: InlineFormatKind.Bold });
  assert.equal(r.text, "**整段文字**");
});

test("文字颜色：上色、同色取消、换色替换", () => {
  const red = run("一段[文字]内容", RED);
  assert.equal(red, '一段<span style="color:#e03e3e">[文字]</span>内容');
  assert.equal(run('一段<span style="color:#e03e3e">[文字]</span>内容', RED), "一段[文字]内容");
  assert.equal(
    run('一段<span style="color:#e03e3e">[文字]</span>内容', BLUE),
    '一段<span style="color:#2f80ed">[文字]</span>内容',
  );
  // 连标签一起选中也认
  assert.equal(run('一段[<span style="color:#e03e3e">文字</span>]内容', RED), "一段[文字]内容");
});

test("在一段颜色中间改一部分：拆开，不嵌套", () => {
  assert.equal(
    run('<span style="color:#e03e3e">甲[乙]丙</span>', BLUE),
    '<span style="color:#e03e3e">甲</span><span style="color:#2f80ed">[乙]</span><span style="color:#e03e3e">丙</span>',
  );
  assert.equal(
    run('<span style="color:#e03e3e">甲[乙]丙</span>', RED),
    '<span style="color:#e03e3e">甲</span>[乙]<span style="color:#e03e3e">丙</span>',
  );
  // 选区盖住已有颜色的一部分：扩到整段再上色
  assert.equal(
    run('[甲<span style="color:#e03e3e">乙]丙</span>', BLUE),
    '<span style="color:#2f80ed">[甲乙丙]</span>',
  );
});

test("荧光笔和文字颜色可以叠加，清除格式两种都去掉", () => {
  const both = run('<span style="color:#e03e3e">[文字]</span>', YEL);
  assert.equal(
    both,
    '<span style="color:#e03e3e"><mark style="background:#ffd43b">[文字]</mark></span>',
  );
  assert.equal(
    run('<span style="color:#e03e3e"><mark style="background:#ffd43b">[文字]</mark></span>', {
      kind: InlineFormatKind.Clear,
    }),
    "[文字]",
  );
  // Highlightr 的写法也认
  assert.equal(
    run('<mark style="background: #FFB8EBA6;">[文字]</mark>', { kind: InlineFormatKind.Clear }),
    "[文字]",
  );
});

test("颜色列表：逗号或空格隔开，非法的忽略", () => {
  assert.deepEqual(parseColorList("#e03e3e, #2f80ed，red  rgba(1,2,3,0.5) 不是颜色 #12"), [
    "#e03e3e",
    "#2f80ed",
    "red",
    "rgba(1,2,3,0.5)",
  ]);
});

test("选区两头带上了看不见的标签：剥掉再格式化，标签不交错", () => {
  const GREEN = { kind: InlineFormatKind.Bg, color: "#69db7c99" } as const;
  // 编辑框里 </span> 藏着，从末尾往回选「了」会把它一起选上
  assert.equal(
    run('阿<span style="color:#27ae60">[了</span>]', GREEN),
    '阿<span style="color:#27ae60"><mark style="background:#69db7c99">[了]</mark></span>',
  );
  assert.equal(
    run('阿<span style="color:#27ae60">[了</span>]', { kind: InlineFormatKind.Bold }),
    '阿<span style="color:#27ae60">**[了]**</span>',
  );
  // 只选中了一个看不见的标签：什么都不做
  assert.equal(
    run('阿<span style="color:#27ae60">了[</span>]', GREEN),
    '阿<span style="color:#27ae60">了[</span>]',
  );
});

test("选区只框住另一种颜色标签的一半：扩到整对，结构保持完整", () => {
  const out = run('[甲<span style="color:#e03e3e">乙]丙</span>', {
    kind: InlineFormatKind.Bg,
    color: "#ffd43b",
  });
  assert.equal(
    out,
    '<mark style="background:#ffd43b">[甲<span style="color:#e03e3e">乙丙</span>]</mark>',
  );
});

test("Obsidian 彩色高亮：包上、同色取消、换色只换 emoji、和普通高亮互换", () => {
  const R = { kind: InlineFormatKind.Highlight, color: HighlightColor.Red } as const;
  const G = { kind: InlineFormatKind.Highlight, color: HighlightColor.Green } as const;
  assert.equal(run("一段[文字]内容", R), "一段==🔴[文字]==内容");
  assert.equal(run("一段==🔴[文字]==内容", R), "一段[文字]内容");
  assert.equal(run("一段==🔴[文字]==内容", G), "一段==🟢[文字]==内容");
  assert.equal(run("一段==[文字]==内容", R), "一段==🔴[文字]==内容");
  assert.equal(
    run("一段==🔴[文字]==内容", { kind: InlineFormatKind.Highlight }),
    "一段==[文字]==内容",
  );
  // 方块 emoji 也认，同色算同一种
  assert.equal(run("一段==🟥[文字]==内容", R), "一段[文字]内容");
  // 连标记一起选中
  assert.equal(run("一段[==🔴文字==]内容", R), "一段[文字]内容");
  assert.equal(run("一段[==🔴文字==]内容", G), "一段==🟢[文字]==内容");
  // 跨行逐行包
  assert.equal(run("[甲\n乙]", R), "==🔴[甲==\n==🔴乙]==");
});

test("清除颜色：彩色高亮去掉颜色、留下普通高亮，选区外的不动", () => {
  assert.equal(
    run("[==🔴甲== 乙] ==🟢丙==", { kind: InlineFormatKind.Clear }),
    "[==甲== 乙] ==🟢丙==",
  );
  assert.equal(run("==🔴[甲]==", { kind: InlineFormatKind.Clear }), "==[甲]==");
});

test("荧光笔颜色表：可以填 🔴 这些，文字颜色表不认", () => {
  assert.deepEqual(parseColorList("#ffd43b99, 🔴 🟢", true), ["#ffd43b99", "🔴", "🟢"]);
  assert.deepEqual(parseColorList("#ffd43b99, 🔴", false), ["#ffd43b99"]);
  assert.equal(highlightOf("🟦"), "blue");
  assert.equal(highlightOf("#ffd43b"), null);
  assert.deepEqual(highlightColor("🟣字"), { color: "purple", length: 2 });
  assert.equal(highlightColor("字"), null);
});

test("删除线：加上、紧挨着 ~~ 时去掉、连 ~~ 选中也去掉、多行每行各包一层", () => {
  assert.deepEqual(applyInlineFormat("完成任务", 0, 2, { kind: InlineFormatKind.Strike }), {
    text: "~~完成~~任务",
    start: 2,
    end: 4,
  });
  assert.deepEqual(applyInlineFormat("~~完成~~任务", 2, 4, { kind: InlineFormatKind.Strike }), {
    text: "完成任务",
    start: 0,
    end: 2,
  });
  assert.deepEqual(applyInlineFormat("~~完成~~任务", 0, 6, { kind: InlineFormatKind.Strike }), {
    text: "完成任务",
    start: 0,
    end: 2,
  });
  assert.equal(
    applyInlineFormat("一\n二", 0, 3, { kind: InlineFormatKind.Strike }).text,
    "~~一~~\n~~二~~",
  );
  // 选区为空：整段
  assert.equal(applyInlineFormat("全部", 1, 1, { kind: InlineFormatKind.Strike }).text, "~~全部~~");
});

test("下划线：加上、去掉（选里面的字或连标签一起选）、多行各包各的", () => {
  assert.deepEqual(applyInlineFormat("学校与教科书", 0, 2, { kind: InlineFormatKind.Underline }), {
    text: "<u>学校</u>与教科书",
    start: 3,
    end: 5,
  });
  assert.deepEqual(
    applyInlineFormat("<u>学校</u>与教科书", 3, 5, { kind: InlineFormatKind.Underline }),
    {
      text: "学校与教科书",
      start: 0,
      end: 2,
    },
  );
  assert.deepEqual(
    applyInlineFormat("<u>学校</u>与教科书", 0, 9, { kind: InlineFormatKind.Underline }),
    {
      text: "学校与教科书",
      start: 0,
      end: 2,
    },
  );
  assert.equal(
    applyInlineFormat("甲\n乙", 0, 3, { kind: InlineFormatKind.Underline }).text,
    "<u>甲</u>\n<u>乙</u>",
  );
  // 选区为空：整段
  assert.equal(
    applyInlineFormat("学校", 1, 1, { kind: InlineFormatKind.Underline }).text,
    "<u>学校</u>",
  );
});

test("去掉荧光笔：==高亮==（主题、彩色）和 <mark style> 都去掉", () => {
  const at = (t: string, w: string) => [t.indexOf(w), t.indexOf(w) + w.length] as const;
  const go = (t: string, w: string, fmt: Parameters<typeof applyInlineFormat>[3]) => {
    const [s, e] = at(t, w);
    const r = applyInlineFormat(t, s, e, fmt);
    return [r.text, r.text.slice(r.start, r.end)];
  };
  assert.deepEqual(go("这是==重点==内容", "重点", { kind: InlineFormatKind.Nobg }), [
    "这是重点内容",
    "重点",
  ]);
  assert.deepEqual(go("这是==🔴重点==内容", "重点", { kind: InlineFormatKind.Nobg }), [
    "这是重点内容",
    "重点",
  ]);
  assert.deepEqual(go("这是==重点==内容", "==重点==", { kind: InlineFormatKind.Nobg }), [
    "这是重点内容",
    "重点",
  ]);
  assert.deepEqual(
    go('这是<mark style="background:#ffd43b99">重点</mark>内容', "重点", {
      kind: InlineFormatKind.Nobg,
    }),
    ["这是重点内容", "重点"],
  );
});

test("荧光笔换成指定颜色：原来的 ==高亮== 去掉，不叠两层", () => {
  const t = "这是==重点==内容";
  const s = t.indexOf("重点");
  const r = applyInlineFormat(t, s, s + 2, { kind: InlineFormatKind.Bg, color: "#51cf6699" });
  assert.equal(r.text, '这是<mark style="background:#51cf6699">重点</mark>内容');
  assert.equal(r.text.slice(r.start, r.end), "重点");
});
