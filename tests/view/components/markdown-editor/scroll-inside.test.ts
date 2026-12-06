import test from "node:test";
import assert from "node:assert/strict";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { scrollInsideEditor } from "@/src/view/components/markdown-editor/scroll-inside";

test("节点滚动处理先排队测量，不在 CodeMirror 更新期间读取坐标", () => {
  const state = EditorState.create({ extensions: [scrollInsideEditor()] });
  const handler = state.facet(EditorView.scrollHandler)[0];
  let read: (() => unknown) | undefined;
  let position = -1;
  const view = {
    state: EditorState.create({ doc: "abcd" }),
    requestMeasure: (request: { read: () => unknown }) => {
      read = request.read;
    },
    coordsAtPos: (pos: number) => {
      position = pos;
      return null;
    },
  } as unknown as EditorView;
  assert(handler(view, { head: 3 } as never, {} as never));
  assert.equal(position, -1);
  assert(read);
  read();
  assert.equal(position, 3);
});
