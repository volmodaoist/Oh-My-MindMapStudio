/** 运行时树的布局与连线几何；返回布局结果，视口与 DOM 更新由调用者负责。 */
export { layoutForest } from "./forest-layout";
export {
  STRUCTURES,
  isFishbone,
  isTimeline,
  isTimelineH,
  isStructure,
  DEFAULT_LAYOUT,
  TREE_INDENT,
  BOX_PAD,
  BOX_TITLE_H,
  SUMMARY_GAP,
  BRACE_W,
  SUMMARY_LABEL_GAP,
  CALLOUT_GAP,
  NOTE_GAP,
  allSpines,
  branchStructure,
  splitSides,
  layoutTree,
  layoutMap,
  edgeGeometry,
  ribGeometry,
  edgePath,
  curvePath,
  curvePathVertical,
  elbowPath,
  elbowPathVertical,
  treePath,
  treeUpPath,
  defaultRelOffset,
  relGeometry,
} from "./layout";
export type {
  Structure,
  Side,
  Size,
  LayoutOptions,
  Placed,
  Bounds,
  PlacedBox,
  PlacedSummary,
  PlacedCallout,
  PlacedNote,
  LayoutResult,
  Spine,
  Segment,
  EdgeGeometry,
  Pt,
  RelGeometry,
} from "./layout";

/** 查询布局中心，不持有选中态，也不改变视口。 */
export { centerTarget } from "./view-center";

export { LayoutSide } from "./layout";
