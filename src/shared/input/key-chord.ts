/** 键名来自 KeyboardEvent，不另定义宿主按键枚举。 */
export interface KeyChord {
  key: string;
  mod: boolean;
  alt: boolean;
  shift: boolean;
}
/** 将 Cmd/Ctrl 统一为 Mod，保留实际键名和额外修饰键。 */
export function keyChord(
  event: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey">,
): KeyChord {
  return {
    key: event.key,
    mod: event.metaKey || event.ctrlKey,
    alt: event.altKey,
    shift: event.shiftKey,
  };
}
/** 严格匹配全部修饰键，避免额外按键误触发已录制命令。 */
export function matchesChord(
  event: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey">,
  chord: KeyChord,
): boolean {
  const actual = keyChord(event);
  return (
    actual.key.toLowerCase() === chord.key.toLowerCase() &&
    actual.mod === chord.mod &&
    actual.alt === chord.alt &&
    actual.shift === chord.shift
  );
}
