import test from "node:test";
import assert from "node:assert/strict";
import { keyChord, matchesChord } from "@/src/shared/input";
test("录制组合键严格匹配修饰键，Mod 兼容 Cmd/Ctrl", () => {
  const event = { key: "k", metaKey: true, ctrlKey: false, altKey: false, shiftKey: true };
  const chord = keyChord(event);
  assert(matchesChord({ ...event, key: "K", metaKey: false, ctrlKey: true }, chord));
  assert(!matchesChord({ ...event, shiftKey: false }, chord));
});
