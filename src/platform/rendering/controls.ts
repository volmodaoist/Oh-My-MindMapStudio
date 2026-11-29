import type { Component } from "obsidian";

/** 只隔离交互控件的输入；节点和正文卡片其它区域继续使用画布拖拽与编辑。 */
export function isolateContentControls(el: HTMLElement, scope: Component): void {
  const stop = (event: Event) => {
    if (
      (event.target as Element).closest(
        "button,input,textarea,select,[contenteditable],.cm-editor,[role=tab]",
      )
    ) {
      event.stopPropagation();
    }
  };
  const types = ["pointerdown", "dblclick", "keydown", "keyup", "contextmenu"];
  for (const type of types) {
    el.addEventListener(type, stop);
  }
  scope.register(() => {
    for (const type of types) {
      el.removeEventListener(type, stop);
    }
  });
}
