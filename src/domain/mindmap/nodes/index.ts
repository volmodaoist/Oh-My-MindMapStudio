/** 运行时树的创建、查询与修改；不读取 Markdown、不保存文件、不持有输入状态。 */
export {
  BRANCH_LAYOUTS,
  isBranchLayout,
  NODE_MIN_WIDTH,
  NODE_MAX_WIDTH,
  REL_SHAPES,
  newId,
  createNode,
  walk,
  walkAll,
  topicsOf,
  visibleTopics,
  isSummaryTopic,
  walkMap,
  fixTopics,
  fileChildren,
  withTopics,
  attachSummaryTopics,
  normalizeBoxes,
  boxGroups,
  shrinkGroupsAround,
  groupRange,
  groupLimits,
  setGroupRange,
  insertParents,
  summaryGroups,
  visibleChildren,
  pathOf,
  findByPath,
  findById,
  countDescendants,
  isAncestor,
  kindForNewChild,
  addChild,
  addSibling,
  allChildren,
  countHidden,
  stripHidden,
  hideNode,
  removeNode,
  removeNodeKeepChildren,
  moveNode,
  attachSubtree,
  cloneTree,
  orderedBullet,
  TYPED_NUMBER_RE,
  stripTypedNumbers,
  numberStart,
  numberLabel,
  adoptIds,
} from "./canvas-model";
export {
  type BranchLayout,
  type MindNode,
  type Relation,
  type FloatPos,
  type Boundary,
  type HiddenSpan,
  type Summary,
  type DocStyle,
  type MindDoc,
  GroupKind,
} from "./canvas-model";
export {
  isTreeRoot,
  isOnlyTreeRoot,
  sceneRoots,
  sceneDepth,
  ensureForest,
  addTree,
} from "./forest";
export { splitDocumentLinks, splitNodeLinks } from "./split-links";
export { reconcileSelection, visibleSubtreeOrigins } from "./selection";

/** 树状态操作只修改运行时节点；调用者负责会话事务、撤销与保存。 */
export { foldTarget, toggleSubtreeFolds } from "./folding";

export { NodeKind, RelShape } from "./canvas-model";

export { LayoutKind } from "./layout-kind";

export { NodeInsertion, insertionForDirection, insertRelativeNode } from "./insertion";
