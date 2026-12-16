/** 真正键盘输入：标题 Enter → 原地 note，换行、保存/撤销、清空、草稿和双视图同步。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const artifact = "/tmp/mindmap-inline-annotation-plugin";
await mkdir(artifact, { recursive: true });
await copyFile("dist/main.js", join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const source = "# Root\n\n## Topic[^r]\n\n正文保持独立[^r]\n\n[^r]: 脚注说明。\n";
const host = await launchObsidianHost(source, [{ id: "oh-my-mindmap-studio", path: artifact }]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  await host.page.evaluate(async () => {
    const win = require("@electron/remote").getCurrentWindow();
    win.show();
    win.focus();
    const leaf = app.workspace.getLeaf(true);
    await leaf.setViewState({
      type: "mindmap-view",
      state: { file: "Test.mindmap.md" },
      active: true,
    });
    window.__inlineAnnotation = leaf.view;
  });
  await host.page.waitForFunction(() => __inlineAnnotation.canvas?.layout);
  await host.page.evaluate(() => {
    app.setting.close();
    const c = __inlineAnnotation.canvas;
    c.userFit();
    c.startEdit(c.doc.root);
  });
  await host.page.keyboard.press("Enter");
  await host.page.waitForFunction(() => __inlineAnnotation.canvas.nodeEditor?.hasAnnotation);
  await host.page.evaluate(() => {
    const editor = __inlineAnnotation.canvas.nodeEditor.activeEditor;
    const caret = editor.view.coordsAtPos(0);
    const line = editor.view.contentDOM.querySelector(".cm-line").getBoundingClientRect();
    if (
      editor.host.querySelector(".cm-placeholder") ||
      getComputedStyle(editor.view.contentDOM).textAlign !== "left" ||
      !caret ||
      Math.abs(caret.left - line.left) > 2
    ) {
      throw Error("Root annotation must be empty with a left-aligned cursor");
    }
  });
  await host.page.screenshot({ path: "/tmp/mindmap-inline-annotation-empty-root.png" });
  await host.page.keyboard.press("Escape");
  await host.page.evaluate(() => {
    const c = __inlineAnnotation.canvas;
    c.startEdit(c.doc.root.children[0]);
  });
  await host.page.keyboard.insertText("真值泄露[^r]");
  await host.page.keyboard.press("Enter");
  await host.page.waitForFunction(() => {
    const editor = __inlineAnnotation.canvas.nodeEditor;
    return editor?.hasAnnotation && editor.activeEditor !== editor;
  });
  await host.page.evaluate(() => {
    const editor = __inlineAnnotation.canvas.nodeEditor.activeEditor;
    if (editor.host.querySelector(".cm-placeholder") || editor.text !== "") {
      throw Error("Empty inline annotation must not show placeholder text");
    }
    if (getComputedStyle(editor.view.contentDOM).textAlign !== "left") {
      throw Error("Annotation cursor must align with the left edge");
    }
    const caret = editor.view.coordsAtPos(0);
    const line = editor.view.contentDOM.querySelector(".cm-line").getBoundingClientRect();
    if (!caret || Math.abs(caret.left - line.left) > 2) {
      throw Error("Empty annotation cursor is offset from the line start");
    }
  });
  await host.page.keyboard.insertText("解决方案：裁剪非必要 Git 上下文。");
  await host.page.keyboard.press("Shift+Enter");
  await host.page.keyboard.insertText("**批注第二行**");
  await host.page.evaluate(() => {
    const c = __inlineAnnotation.canvas;
    const editor = c.nodeEditor;
    const note = editor.activeEditor;
    const before = note.text;
    note.select(0, 4);
    c.formatText({ kind: "bold" });
    if (!note.savedText.startsWith("**解决方案**") || editor.savedText !== "真值泄露[^r]") {
      throw Error(
        `Annotation formatting changed the title: ${JSON.stringify({ note: note.savedText, title: editor.savedText, before })}`,
      );
    }
    note.setText(before, before.length);
  });
  await host.page.screenshot({ path: "/tmp/mindmap-inline-annotation-editing.png" });
  await host.page.keyboard.press("Enter");
  await host.page.waitForFunction(() => !__inlineAnnotation.canvas.editing);
  const report = await host.page.evaluate(async () => {
    const v = __inlineAnnotation;
    const c = v.canvas;
    await v.save();
    const node = c.doc.root.children[0];
    const note = c.els.get(node.id).querySelector(".mm-annotation-text");
    const expected = "解决方案：裁剪非必要 Git 上下文。\n**批注第二行**";
    if (
      node.annotation !== expected ||
      !v.data.includes('note:"解决方案：裁剪非必要 Git 上下文。\\n**批注第二行**"')
    ) {
      throw Error("Annotation was saved outside note or lost a line");
    }
    if (!v.data.includes("正文保持独立[^r]") || !v.data.includes("[^r]: 脚注说明。")) {
      throw Error("Annotation modified body or footnotes");
    }
    if (
      !note ||
      note.querySelector("strong")?.textContent !== "批注第二行" ||
      getComputedStyle(note).borderLeftWidth !== "2px"
    ) {
      throw Error("Callout-style annotation is not visible");
    }
    const saved = v.data;
    v.undo();
    await v.save();
    if (c.doc.root.children[0].text !== "Topic[^r]" || c.doc.root.children[0].annotation) {
      throw Error("Title and annotation did not undo together");
    }
    v.redo();
    await v.save();
    return {
      saved,
      inline: true,
      noteAttribute: true,
      multiline: true,
      bodyIndependent: true,
      oneUndo: true,
    };
  });
  await host.page.screenshot({ path: "/tmp/mindmap-inline-annotation-view.png" });
  await host.page.evaluate(() =>
    __inlineAnnotation.canvas.startEdit(__inlineAnnotation.canvas.doc.root.children[0]),
  );
  await host.page.keyboard.press("Enter");
  await host.page.keyboard.press("Meta+A");
  await host.page.keyboard.insertText("Cancelled draft");
  await host.page.keyboard.press("Escape");
  await host.page.evaluate(async (saved) => {
    await __inlineAnnotation.save();
    if (__inlineAnnotation.data !== saved) {
      throw Error("Escape changed the committed annotation");
    }
  }, report.saved);
  // 批注中的链接操作也必须写到 note，不可替换标题。
  await host.page.evaluate(() =>
    __inlineAnnotation.canvas.startEdit(__inlineAnnotation.canvas.doc.root.children[0]),
  );
  await host.page.keyboard.press("Enter");
  await host.page.evaluate(async () => {
    const v = __inlineAnnotation;
    const c = v.canvas;
    c.nodeEditor.activeEditor.select(0, 4);
    const debug = {
      active: c.nodeEditor.activeEditor !== c.nodeEditor,
      selection: c.nodeEditor.activeEditor.visibleSelection,
      text: c.nodeEditor.activeEditor.text,
    };
    const picker = c.opts.host.pickNote;
    c.opts.host.pickNote = async () => "LinkTarget";
    try {
      await c.linkEditSelection();
    } finally {
      c.opts.host.pickNote = picker;
    }
    await v.save();
    if (
      c.doc.root.children[0].text !== "真值泄露[^r]" ||
      !c.doc.root.children[0].annotation.includes("LinkTarget")
    ) {
      throw Error(
        "Annotation link modified its title " +
          JSON.stringify({
            title: c.doc.root.children[0].text,
            note: c.doc.root.children[0].annotation,
            saved: v.data,
            debug,
          }),
      );
    }
    v.undo();
    await v.save();
  });
  // 保存正在输入的批注，另一个导图视图得到相同 note，原地编辑器仍存活。
  await host.page.evaluate(async () => {
    const leaf = app.workspace.getLeaf("split", "vertical");
    await leaf.setViewState({
      type: "mindmap-view",
      state: { file: "Test.mindmap.md" },
      active: false,
    });
    window.__annotationPeer = leaf.view;
    __inlineAnnotation.canvas.startEdit(__inlineAnnotation.canvas.doc.root.children[0]);
  });
  await host.page.keyboard.press("Enter");
  await host.page.keyboard.press("Meta+A");
  await host.page.keyboard.insertText("共享批注草稿");
  await host.page.evaluate(async () => {
    await __inlineAnnotation.save();
  });
  await host.page.waitForFunction(
    () => __annotationPeer.canvas?.doc.root.children[0].annotation === "共享批注草稿",
  );
  if (
    !(await host.page.evaluate(
      () => __inlineAnnotation.canvas.nodeEditor?.annotationDraft === "共享批注草稿",
    ))
  ) {
    throw Error("Draft editor was replaced during save");
  }
  await host.page.keyboard.press("Enter");
  // 清空批注，标题、正文和脚注仍然保留。
  await host.page.evaluate(() =>
    __inlineAnnotation.canvas.startEdit(__inlineAnnotation.canvas.doc.root.children[0]),
  );
  await host.page.keyboard.press("Enter");
  await host.page.keyboard.press("Meta+A");
  await host.page.keyboard.press("Backspace");
  await host.page.keyboard.press("Enter");
  await host.page.evaluate(async () => {
    const v = __inlineAnnotation;
    await v.save();
    if (
      v.data.includes("note:") ||
      !v.data.includes("真值泄露[^r]") ||
      !v.data.includes("正文保持独立[^r]")
    ) {
      throw Error("Deleting annotation affected other content");
    }
  });
  console.log(
    JSON.stringify({ report, cancel: true, sharedDraft: true, deleteIndependent: true, errors }),
  );
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
} finally {
  await host.close();
}
