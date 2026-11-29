/** Markdown 围栏与正文片段能力；保留原文写入位置，不负责组件生命周期或文档事务。 */
export { findMindmapBlocks, locateBlock, replaceBlock } from "./codeblock";
export type { BlockRange } from "./codeblock";
export { fencedBlocks, replaceFencedBlock } from "./fenced-blocks";
export type { FencedBlock } from "./fenced-blocks";

/** 按原文写入位置拆分正文，不挂载组件、不保存文件。 */
export { contentParts, hasCodeTabs } from "./content-source";
export type { BodySlot, BodyPart } from "./content-source";
