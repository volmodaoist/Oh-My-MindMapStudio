import { App, Modal, Notice, Platform, Setting } from "obsidian";
import {
  Direction,
  DEFAULT_CREATION_KEYS,
  keyChord,
  matchesChord,
  type CreationKeys,
  type KeyChord,
} from "@/src/shared/input";
import { NodeInsertion } from "@/src/domain/mindmap/nodes";
import { t } from "@/src/shared/i18n";
import { DEFAULT_NODE_SHORTCUTS, type NodeShortcuts } from "./bindings";

/** 教学与录制共用一个原生面板；关闭时释放录制监听，不干预其它视图键位。 */
export class ShortcutsModal extends Modal {
  private keys: CreationKeys;
  private shortcuts: NodeShortcuts;
  private cancelRecording: (() => void) | null = null;
  constructor(
    app: App,
    keys: CreationKeys | undefined,
    shortcuts: NodeShortcuts | undefined,
    private save: (keys: CreationKeys, shortcuts: NodeShortcuts) => Promise<void>,
  ) {
    super(app);
    this.keys = { ...DEFAULT_CREATION_KEYS, ...keys };
    this.shortcuts = { ...shortcuts };
  }
  onOpen(): void {
    this.renderContents();
  }
  onClose(): void {
    this.cancelRecording?.();
    this.contentEl.empty();
  }
  private label(chord: KeyChord): string {
    return [
      chord.mod ? (Platform.isMacOS ? "⌘" : "Ctrl") : "",
      chord.alt ? "Alt" : "",
      chord.shift ? "Shift" : "",
      chord.key,
    ]
      .filter(Boolean)
      .join(" + ");
  }
  private async persist(): Promise<void> {
    try {
      await this.save({ ...this.keys }, { ...this.shortcuts });
    } catch (error) {
      new Notice(String(error));
    }
    this.renderContents();
  }
  private renderContents(): void {
    this.setTitle(t("shortcuts.title"));
    this.contentEl.empty();
    this.contentEl.createEl("p", { text: t("shortcuts.holdHelp") });
    const directionNames: Record<Direction, string> = {
      [Direction.Up]: t("shortcuts.up"),
      [Direction.Down]: t("shortcuts.down"),
      [Direction.Left]: t("shortcuts.left"),
      [Direction.Right]: t("shortcuts.right"),
    };
    for (const direction of Object.values(Direction)) {
      new Setting(this.contentEl)
        .setName(directionNames[direction])
        .setDesc(this.keys[direction].toUpperCase() + " × 2")
        .addButton((button) =>
          button.setButtonText(t("shortcuts.record")).onClick(() => {
            this.record(button.buttonEl, (event) => {
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                (!/^[a-z0-9]$/i.test(event.key) && !event.key.startsWith("Arrow"))
              ) {
                return false;
              }
              const key = event.key.toLowerCase();
              if (
                Object.values(Direction).some(
                  (other) => other !== direction && this.keys[other].toLowerCase() === key,
                )
              ) {
                new Notice(t("shortcuts.duplicate"));
                return false;
              }
              this.keys[direction] = key;
              void this.persist();
              return true;
            });
          }),
        );
    }
    this.contentEl.createEl("h3", { text: t("shortcuts.commands") });
    const names: Record<NodeInsertion, string> = {
      [NodeInsertion.Above]: t("menu.insertBefore"),
      [NodeInsertion.Below]: t("bar.sibling"),
      [NodeInsertion.Child]: t("bar.child"),
      [NodeInsertion.Parent]: t("bar.parent"),
    };
    for (const action of Object.values(NodeInsertion)) {
      new Setting(this.contentEl)
        .setName(names[action])
        .setDesc(this.label(this.shortcuts[action] ?? DEFAULT_NODE_SHORTCUTS[action]))
        .addButton((button) =>
          button.setButtonText(t("shortcuts.record")).onClick(() =>
            this.record(button.buttonEl, (event) => {
              const chord = keyChord(event);
              if (
                Object.values(NodeInsertion).some(
                  (other) =>
                    other !== action &&
                    (matchesChord(event, this.shortcuts[other] ?? DEFAULT_NODE_SHORTCUTS[other]) ||
                      matchesChord(event, DEFAULT_NODE_SHORTCUTS[other])),
                )
              ) {
                new Notice(t("shortcuts.duplicate"));
                return false;
              }
              this.shortcuts[action] = chord;
              void this.persist();
              return true;
            }),
          ),
        );
    }
    this.contentEl.createEl("p", { text: t("shortcuts.legacy") });
    new Setting(this.contentEl).addButton((button) =>
      button.setButtonText(t("shortcuts.reset")).onClick(() => {
        this.keys = { ...DEFAULT_CREATION_KEYS };
        this.shortcuts = {};
        void this.persist();
      }),
    );
  }
  private record(button: HTMLButtonElement, accept: (event: KeyboardEvent) => boolean): void {
    this.cancelRecording?.();
    const previous = button.textContent;
    button.textContent = t("shortcuts.listening");
    const doc = this.contentEl.ownerDocument;
    const stop = () => {
      doc.removeEventListener("keydown", listen, true);
      button.textContent = previous;
      this.cancelRecording = null;
    };
    const listen = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key === "Escape") {
        stop();
        return;
      }
      if (
        event.repeat ||
        event.isComposing ||
        ["Meta", "Control", "Alt", "Shift"].includes(event.key)
      ) {
        return;
      }
      if (accept(event)) {
        stop();
      }
    };
    doc.addEventListener("keydown", listen, true);
    this.cancelRecording = stop;
  }
}
