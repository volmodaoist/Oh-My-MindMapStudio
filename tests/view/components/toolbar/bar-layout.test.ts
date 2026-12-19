import { BarItemKind } from "@/src/view/components/toolbar/bar-layout";
import assert from "node:assert/strict";
import test from "node:test";
import {
  mergeLayout,
  moveItem,
  moveTo,
  NODEBAR_DEFAULT,
  nodebarDefault,
  sameAsDefault,
  visibleSeps,
  TOOLBAR_DEFAULT,
} from "@/src/view/components/toolbar";

test("没存过：就是默认清单，关联线默认显示，其余可选按钮默认不显示", () => {
  const l = mergeLayout(undefined, NODEBAR_DEFAULT);
  assert.equal(l.length, NODEBAR_DEFAULT.length);
  assert.deepEqual(
    l.filter((x) => !x.on).map((x) => x.id),
    ["media", "table", "fold", "moveUp", "moveDown"],
  );
  assert.ok(sameAsDefault(l, NODEBAR_DEFAULT));
});

test("文字与背景颜色只占一个工具栏配置项", () => {
  const items = mergeLayout(["highlight", "textColor"], NODEBAR_DEFAULT);
  assert.equal(items.filter((item) => item.id === "textColor").length, 1);
  assert(!items.some((item) => item.id === "highlight"));
});

test("手机上默认多开「插入图片或视频」（#40），顺序和电脑一样；电脑上存的清单（没有这个按钮）到手机上也是开着的", () => {
  const m = mergeLayout(undefined, nodebarDefault(true));
  assert.deepEqual(
    m.map((x) => x.id),
    mergeLayout(undefined, nodebarDefault(false)).map((x) => x.id),
  );
  assert.equal(m.find((x) => x.id === "media")?.on, true);
  assert.equal(
    mergeLayout(undefined, nodebarDefault(false)).find((x) => x.id === "media")?.on,
    false,
  );
  const old = NODEBAR_DEFAULT.filter((id) => id !== "!media");
  assert.equal(mergeLayout(old, nodebarDefault(true)).find((x) => x.id === "media")?.on, true);
  assert.equal(mergeLayout(old, nodebarDefault(false)).find((x) => x.id === "media")?.on, false);
});

test("存的清单：认不得的丢掉、重复的去掉、新加的按默认位置插回去", () => {
  const l = mergeLayout(
    ["trash", "!colors", "gone", "trash", "child"],
    ["colors", "child", "sibling", "trash", "!rel"],
  );
  assert.deepEqual(l.map((x) => x.id).sort(), ["child", "colors", "rel", "sibling", "trash"]);
  // sibling 默认跟在 child 后面
  const ids = l.map((x) => x.id);
  assert.equal(ids.indexOf("sibling"), ids.indexOf("child") + 1);
  assert.equal(l.find((x) => x.id === "colors")!.on, false);
  assert.equal(l.find((x) => x.id === "rel")!.on, false);
});

test("挪一格、拖到任意位置", () => {
  const l = mergeLayout(undefined, ["a", "b", "c", "d"]);
  assert.deepEqual(
    moveItem(l, 0, 1).map((x) => x.id),
    ["b", "a", "c", "d"],
  );
  assert.deepEqual(
    moveItem(l, 0, -1).map((x) => x.id),
    ["a", "b", "c", "d"],
  );
  assert.deepEqual(
    moveTo(l, 0, 3).map((x) => x.id),
    ["b", "c", "d", "a"],
  );
  assert.deepEqual(
    moveTo(l, 3, 0).map((x) => x.id),
    ["d", "a", "b", "c"],
  );
  assert.deepEqual(
    moveTo(l, 1, 2).map((x) => x.id),
    ["a", "c", "b", "d"],
  );
});

test("分隔线：头尾、连着两条、两边没有看得见的按钮时不显示", () => {
  assert.deepEqual(
    visibleSeps([
      BarItemKind.Sep,
      BarItemKind.Tool,
      BarItemKind.Sep,
      BarItemKind.Tool,
      BarItemKind.Sep,
    ]),
    [false, false, true, false, false],
  );
  assert.deepEqual(
    visibleSeps([BarItemKind.Tool, BarItemKind.Sep, BarItemKind.Sep, BarItemKind.Tool]),
    [false, false, true, false],
  );
  assert.deepEqual(
    visibleSeps([
      BarItemKind.Tool,
      BarItemKind.Sep,
      BarItemKind.Gone,
      BarItemKind.Sep,
      BarItemKind.Tool,
    ]),
    [false, false, false, true, false],
  );
});

test("旧工具栏配置中的大纲按钮自动移除，保留缩略图", () => {
  const layout = mergeLayout(["outline", "edge", "minimap"], TOOLBAR_DEFAULT);
  assert.equal(
    layout.some((item) => item.id === "outline"),
    false,
  );
  assert.equal(
    layout.some((item) => item.id === "minimap" && item.on),
    true,
  );
});

test("创建按钮由键盘教学替代，旧创建按钮配置不再显示", () => {
  const items = mergeLayout(["child", "sibling", "parent", "copy"], NODEBAR_DEFAULT);
  assert(!items.some((item) => ["child", "sibling", "parent"].includes(item.id)));
  assert(TOOLBAR_DEFAULT.includes("keyboard"));
});

test("默认键盘教学入口位于设置按钮左侧", () => {
  const keyboard = TOOLBAR_DEFAULT.indexOf("keyboard");
  assert.equal(TOOLBAR_DEFAULT[keyboard + 1], "quick");
});
