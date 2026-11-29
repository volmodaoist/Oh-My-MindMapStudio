/** CodeTab 协议适配：封装外部活动句柄与更新契约；不拥有导图布局或文档会话。 */
export { CodeTabSession, getCodeTabApi, renderCodeTab } from "./code-tab";
export type {
  CodeTabApi,
  CodeTabHandle,
  CodeTabRenderOptions,
  CodeTabSnapshot,
  CodeTabUpdate,
} from "./code-tab-api";
