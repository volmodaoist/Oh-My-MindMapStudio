/** 画布功能组合层：协调输入、编辑与渲染；树和几何使用 engine，持久修改进入 services 会话。 */
export {
  flattenMenu,
  setSpacingScale,
  nodeDecor,
  redrawAllCanvases,
  noteKey,
  refreshAllBars,
  refreshAllNodebars,
  syncNotesExpandedAll,
  findSubpathNode,
  MindMapCanvas,
} from "./canvas";
export type {
  CanvasHost,
  TooltipPlacement,
  LinkTarget,
  MenuEntry,
  ReviewHooks,
  MapReviewDriver,
  QuickSetting,
  DroppedFile,
  CanvasOptions,
  ToolbarPosition,
  PopoverSize,
  NodeCommand,
  ViewState,
} from "./canvas";
