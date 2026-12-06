import test from "node:test";
import assert from "node:assert/strict";
import { InputFeedback } from "@/src/view/components/input-feedback";

/** 模拟输入事件与输出端口；通知区域的位置由真实 Obsidian 回归覆盖。 */
class HostStub extends EventTarget {
  contains(target: unknown): boolean {
    return target === this;
  }
}
const keyboard = (target: EventTarget, key: string, ctrlKey = false) => {
  const event = new Event("keydown");
  Object.assign(event, { key, ctrlKey, metaKey: false, altKey: false, shiftKey: false });
  target.dispatchEvent(event);
};

test("组合键由宿主显示，关闭设置、失焦和销毁会清理自己的提示", () => {
  const host = new HostStub();
  const win = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
  const doc = Object.assign(new EventTarget(), {
    defaultView: win,
    activeElement: host,
    closest: () => null,
  });
  Object.assign(host, { ownerDocument: doc });
  let enabled = true;
  let text = "";
  let disposed = false;
  const feedback = new InputFeedback(host as unknown as HTMLElement, () => enabled, {
    update: (value) => {
      text = value;
    },
    dispose: () => {
      disposed = true;
    },
  });
  assert.equal(text, "");
  feedback.setHeld(true);
  keyboard(doc, "w");
  keyboard(doc, "w");
  assert.match(text, /W × 2/);
  assert.match(text, /Hold|长按/);
  win.dispatchEvent(new Event("blur"));
  assert.equal(text, "");
  keyboard(doc, "Enter", true);
  assert.match(text, /Ctrl \+ Enter/);
  enabled = false;
  feedback.refresh();
  assert.equal(text, "");
  feedback.dispose();
  assert(disposed);
  keyboard(doc, "a");
  assert.equal(text, "");
});
