/** 画布输入能力；手势反馈与文档修改分别由视觉端口和画布协调层承担。 */
export { StrokeGesture } from "./stroke-gesture";
export type { StrokeFeedback, StrokeResult } from "./stroke-gesture";
export {
  StrokeAction,
  StrokeHits,
  strokeAction,
  strokeFoldTarget,
  toggleStrokeFolds,
} from "./stroke";
export type { StrokePoint, StrokeTarget } from "./stroke";
export { selectionDrag, rootDragPans } from "./drag-mode";
