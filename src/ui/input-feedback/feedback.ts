import { t } from "@/src/core/i18n";

/** 当前输入的可视反馈；只读鼠标/按键，不参与快捷键判定或节点编辑。 */
export class InputFeedback {
  readonly element: HTMLButtonElement;
  private mouse = new Set<number>();
  private keys = new Set<string>();
  private held = false;
  private recent = "";
  private previousKey = "";
  private previousAt = 0;
  private repetitions = 0;
  private timer = 0;
  private cleanups: (() => void)[] = [];

  constructor(
    private host: HTMLElement,
    private enabled: () => boolean,
    openGuide: () => void,
  ) {
    const doc = host.ownerDocument;
    this.element = doc.createElement("button");
    this.element.className = "mm-input-feedback";
    this.element.type = "button";
    this.element.title = t("shortcuts.title");
    this.element.setAttribute("aria-label", t("shortcuts.title"));
    this.element.addEventListener("pointerdown", (event) => event.stopPropagation());
    this.element.addEventListener("click", (event) => {
      event.stopPropagation();
      openGuide();
    });
    host.append(this.element);
    this.listen(host, "pointerdown", (event: PointerEvent) => {
      if (this.element.contains(event.target as Node) || event.pointerType !== "mouse") {
        return;
      }
      this.mouse.add(event.button);
      this.modifiers(event);
      this.refresh();
    });
    this.listen(doc, "pointerup", (event: PointerEvent) => {
      this.mouse.delete(event.button);
      this.held = false;
      this.refresh();
    });
    this.listen(doc, "pointercancel", () => this.reset());
    this.listen(doc, "keydown", (event: KeyboardEvent) => {
      if (!this.active() || event.isComposing || !this.enabled()) {
        return;
      }
      // 正文输入不是快捷键；避免把正在输入的内容显示在角落。
      const target = event.target as HTMLElement | null;
      const modifier = event.metaKey || event.ctrlKey || event.altKey;
      if (!modifier && target?.closest("input,textarea,[contenteditable=true]")) {
        return;
      }
      this.modifiers(event);
      const key = displayKey(event.key);
      if (["Meta", "Control", "Alt", "Shift"].includes(event.key)) {
        this.refresh();
        return;
      }
      this.keys.add(key);
      if (!event.repeat) {
        const now = performance.now();
        this.repetitions =
          this.previousKey === key && now - this.previousAt <= 350 ? this.repetitions + 1 : 1;
        this.previousKey = key;
        this.previousAt = now;
        this.recent =
          [...this.keys].join(" + ") + (this.repetitions > 1 ? ` × ${this.repetitions}` : "");
      }
      this.expire();
      this.refresh();
    });
    this.listen(doc, "keyup", (event: KeyboardEvent) => {
      this.keys.delete(displayKey(event.key));
      this.modifiers(event);
      this.refresh();
    });
    if (doc.defaultView) {
      this.listen(doc.defaultView, "blur", () => this.reset());
    }
    this.listen(doc, "visibilitychange", () => {
      if (doc.hidden) {
        this.reset();
      }
    });
    this.refresh();
  }

  /** 长按识别由画布提供，反馈层不另设一套手势计时。 */
  setHeld(value: boolean): void {
    this.held = value;
    if (value) {
      this.mouse.add(0);
    }
    this.refresh();
  }

  /** 设置切换后立即更新；所有状态仅属于当前画布。 */
  refresh(): void {
    this.element.hidden = !this.enabled();
    const mouse = [...this.mouse].map((button) =>
      button === 0
        ? t(this.held ? "shortcuts.mouseHold" : "shortcuts.mouseLeft")
        : t(button === 2 ? "shortcuts.mouseRight" : "shortcuts.mouseMiddle"),
    );
    const keyboard = this.recent || [...this.keys].join(" + ");
    this.element.textContent =
      [...mouse, keyboard].filter(Boolean).join(" + ") || t("shortcuts.title");
  }

  dispose(): void {
    this.reset();
    for (const cleanup of this.cleanups) {
      cleanup();
    }
    this.element.remove();
  }

  private active(): boolean {
    return this.mouse.size > 0 || this.host.contains(this.host.ownerDocument.activeElement);
  }

  private modifiers(event: KeyboardEvent | PointerEvent): void {
    for (const [key, down] of [
      ["⌘", event.metaKey],
      ["Ctrl", event.ctrlKey],
      ["Alt", event.altKey],
      ["Shift", event.shiftKey],
    ] as const) {
      if (down) {
        this.keys.add(key);
      } else {
        this.keys.delete(key);
      }
    }
  }

  private expire(): void {
    const win = this.host.ownerDocument.defaultView!;
    win.clearTimeout(this.timer);
    this.timer = win.setTimeout(() => {
      this.recent = "";
      this.refresh();
    }, 1000);
  }

  private reset(): void {
    this.host.ownerDocument.defaultView?.clearTimeout(this.timer);
    this.mouse.clear();
    this.keys.clear();
    this.held = false;
    this.recent = "";
    this.previousKey = "";
    this.refresh();
  }

  private listen<K extends keyof DocumentEventMap>(
    target: EventTarget,
    type: K,
    handler: (event: DocumentEventMap[K]) => void,
  ): void {
    const listener = handler as EventListener;
    target.addEventListener(type, listener, true);
    this.cleanups.push(() => target.removeEventListener(type, listener, true));
  }
}

/** 使用固定名称显示不可见按键；普通字符保持用户实际按出的键。 */
export function displayKey(key: string): string {
  const names: Record<string, string> = {
    Meta: "⌘",
    Control: "Ctrl",
    " ": "Space",
    ArrowUp: "↑",
    ArrowDown: "↓",
    ArrowLeft: "←",
    ArrowRight: "→",
  };
  return names[key] ?? (key.length === 1 ? key.toUpperCase() : key);
}
