import { Direction } from "./direction";

export type CreationKeys = Record<Direction, string>;
export const DEFAULT_CREATION_KEYS: CreationKeys = {
  [Direction.Up]: "w",
  [Direction.Down]: "s",
  [Direction.Left]: "a",
  [Direction.Right]: "d",
};
export interface CreationKeyEvent {
  key: string;
  repeat: boolean;
  isComposing: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
}
export interface CreationPress {
  consumed: boolean;
  node?: string;
  direction?: Direction;
}
/** 只识别按住鼠标后的双击方向键；移动、松开与失焦由宿主取消。时间单位为毫秒。 */
export class HoldCreation {
  private held: {
    node: string;
    x: number;
    y: number;
    at: number;
    key?: string;
    last?: number;
  } | null = null;
  begin(node: string, x: number, y: number, at: number): void {
    this.held = { node, x, y, at };
  }
  cancel(): void {
    this.held = null;
  }
  move(x: number, y: number): void {
    if (this.held && Math.hypot(x - this.held.x, y - this.held.y) >= 3) {
      this.cancel();
    }
  }
  ready(at: number): boolean {
    return !!this.held && at - this.held.at >= 450;
  }
  press(event: CreationKeyEvent, at: number, keys: CreationKeys): CreationPress {
    const held = this.held;
    if (
      !held ||
      !this.ready(at) ||
      event.isComposing ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    ) {
      return { consumed: false };
    }
    const key = event.key.toLowerCase();
    const direction = Object.values(Direction).find(
      (direction) => keys[direction].toLowerCase() === key,
    );
    if (!direction) {
      return { consumed: false };
    }
    if (event.repeat) {
      return { consumed: true };
    }
    const double = held.key === key && held.last !== undefined && at - held.last <= 350;
    held.key = double ? undefined : key;
    held.last = at;
    return { consumed: true, node: held.node, ...(double ? { direction } : {}) };
  }
}
