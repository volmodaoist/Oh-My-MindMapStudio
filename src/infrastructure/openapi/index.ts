/** 公开接入面：持久文档快照和受控更新、渲染注册；内部运行时与宿主对象不外泄。 */
export { createMindmapApi } from "./api";
export type { MindmapApi, MindmapApiRequest } from "./api";
export { MindmapApiError, MindmapErrorCode } from "./errors";
export type { DocumentSnapshot } from "./documents";
export type { RendererContext, RendererHandle, RendererRegistration } from "./renderers";
