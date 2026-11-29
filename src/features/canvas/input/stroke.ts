/** 输入语义只负责将修饰键映射为操作；命中与树状态修改由 engine 提供。 */
/** 操作在按下右键时确定；值同时用于选择对应的 CSS 光效。 */
export enum StrokeAction {
  Fold = "fold",
  Delete = "delete",
}

/** Cmd/Ctrl 选择删除，其余右键手势选择折叠。 */
export function strokeAction(event: { metaKey: boolean; ctrlKey: boolean }): StrokeAction {
  return event.metaKey || event.ctrlKey ? StrokeAction.Delete : StrokeAction.Fold;
}
