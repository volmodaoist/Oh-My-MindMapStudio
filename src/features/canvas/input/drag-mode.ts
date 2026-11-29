/** Empty-canvas drag semantics. The primary modifier reverses the configured default; Shift adds selection. */
export function selectionDrag(
  event: {
    button: number;
    pointerType: string;
    shiftKey: boolean;
    metaKey: boolean;
    ctrlKey: boolean;
  },
  selectByDefault: boolean,
): boolean {
  if (event.button !== 0 || event.pointerType !== "mouse") {
    return false;
  }
  return event.shiftKey || selectByDefault !== (event.metaKey || event.ctrlKey);
}
