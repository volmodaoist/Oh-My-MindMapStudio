import test from "node:test";
import assert from "node:assert/strict";
import { InputFeedback } from "@/src/ui/input-feedback";

/** 只模拟事件与元素生命周期；视觉和真实指针仍由 Obsidian 回归覆盖。 */
class ElementStub extends EventTarget {
  hidden = false;
  textContent = "";
  removed = false;
  contains(target: unknown): boolean {
    return target === this;
  }
  append(): void {}
  setAttribute(): void {}
  remove(): void {
    this.removed = true;
  }
}
const keyboard = (target: EventTarget, key: string, ctrlKey = false) => {
  const event = new Event("keydown");
  Object.assign(event, { key, ctrlKey, metaKey: false, altKey: false, shiftKey: false });
  target.dispatchEvent(event);
};

test("反馈包含长按与组合键，设置关闭、失焦和销毁会清理界面状态", () => {
  const button = new ElementStub();
  const host = new ElementStub();
  const win = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
  const doc = Object.assign(new EventTarget(), {
    createElement: () => button,
    defaultView: win,
    activeElement: host,
    closest: () => null,
  });
  Object.assign(host, { ownerDocument: doc });
  let enabled = true;
  const feedback = new InputFeedback(host as unknown as HTMLElement, () => enabled);
  assert(button.hidden);
  assert.equal(button.textContent, "");
  feedback.setHeld(true);
  keyboard(doc, "w");
  keyboard(doc, "w");
  assert.match(button.textContent, /W × 2/);
  assert.match(button.textContent, /Hold|长按/);
  win.dispatchEvent(new Event("blur"));
  assert.doesNotMatch(button.textContent, /W × 2/);
  assert(button.hidden);
  keyboard(doc, "Enter", true);
  assert.match(button.textContent, /Ctrl \+ Enter/);
  enabled = false;
  feedback.refresh();
  assert(button.hidden);
  feedback.dispose();
  assert(button.removed);
  keyboard(doc, "a");
  assert.doesNotMatch(button.textContent, /Ctrl \+ A/);
});
