/** 每文件共享的权威文档、撤销与保存；通过读写端口接线，不拥有画布、DOM 或输入状态。 */
export { DocumentSession } from "./session";
export type { DocumentPort, DocumentChange } from "./session";
export { DocumentRegistry } from "./registry";
export type { DocumentStorage } from "./registry";
