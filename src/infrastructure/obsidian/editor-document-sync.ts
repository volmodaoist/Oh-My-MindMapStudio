import { EditorView } from "@codemirror/view";
import type { Text } from "@codemirror/state";
import { editorInfoField, MarkdownView, type Editor, type Plugin, type TFile } from "obsidian";
import { textChange } from "@/src/shared/content";

interface EditPort {
  readonly text: string;
  submitText(candidate: string, baseline: string, origin?: object): boolean;
}
interface Pending {
  file: TFile;
  view: MarkdownView;
  before: Text;
  after: Text;
  timer: number;
}

/** Full-file editors publish transaction baselines; embedded note/code editors never submit their fragments as documents. */
export function registerEditorDocumentSync(
  plugin: Plugin,
  portFor: (file: TFile) => EditPort | undefined,
): void {
  const pending = new Map<Editor, Pending>();
  plugin.registerEditorExtension(
    EditorView.updateListener.of((update) => {
      if (!update.docChanged) {
        return;
      }
      const info = update.state.field(editorInfoField, false);
      const editor = info?.editor;
      const file = info?.file;
      if (!editor || !file || !portFor(file)) {
        return;
      }
      const view = plugin.app.workspace
        .getLeavesOfType("markdown")
        .map((leaf) => leaf.view)
        .find(
          (candidate): candidate is MarkdownView =>
            candidate instanceof MarkdownView &&
            candidate.editor === editor &&
            candidate.file === file,
        );
      if (!view) {
        return;
      }
      const previous = pending.get(editor);
      if (previous) {
        view.containerEl.win.clearTimeout(previous.timer);
      }
      const batch: Pending = {
        file,
        view,
        before: previous?.file === file ? previous.before : update.startState.doc,
        after: update.state.doc,
        timer: 0,
      };
      batch.timer = view.containerEl.win.setTimeout(() => {
        pending.delete(editor);
        if (view.file !== file) {
          return;
        }
        const port = portFor(file);
        if (!port) {
          return;
        }
        const candidate = batch.after.toString();
        port.submitText(candidate, batch.before.toString(), editor);
        // Merge peers into the native buffer too, so its subsequent native save cannot write an older snapshot.
        if (editor.getValue() === candidate) {
          const patch = textChange(candidate, port.text);
          if (patch) {
            editor.replaceRange(
              patch.insert,
              editor.offsetToPos(patch.from),
              editor.offsetToPos(patch.to),
            );
          }
        }
      }, 150);
      pending.set(editor, batch);
    }),
  );
  plugin.register(() => {
    for (const batch of pending.values()) {
      batch.view.containerEl.win.clearTimeout(batch.timer);
    }
    pending.clear();
  });
}
