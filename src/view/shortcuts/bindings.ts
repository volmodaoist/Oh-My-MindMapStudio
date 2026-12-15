import type { KeyChord } from "@/src/shared/input";
import { NodeInsertion } from "@/src/domain/mindmap/nodes";
export type NodeShortcuts = Partial<Record<NodeInsertion, KeyChord>>;
/** 保留原有命令；录制的组合键作为可配置的补充入口。 */
export const DEFAULT_NODE_SHORTCUTS: Record<NodeInsertion, KeyChord> = {
  [NodeInsertion.Above]: { key: "Enter", mod: false, shift: true, alt: false },
  [NodeInsertion.Below]: { key: "Enter", mod: false, shift: false, alt: false },
  [NodeInsertion.Child]: { key: "Tab", mod: false, shift: false, alt: false },
  [NodeInsertion.Parent]: { key: "Enter", mod: true, shift: false, alt: false },
};
