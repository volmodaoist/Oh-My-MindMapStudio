/** 对外 API 的 Obsidian 接线：路径、锁定、文件事件和视图打开；服务拥有文档事务。 */
export { ObsidianDocumentBackend } from "./documents";
export type { DocumentApiHost } from "./documents";
export { registerMindmapApi } from "./discovery";
