/** 可供接入方稳定判断的错误码；消息仅用于展示，不作为程序分支。 */
export enum MindmapErrorCode {
  Disposed = "disposed",
  NotFound = "not-found",
  UnsupportedFile = "unsupported-file",
  ReadOnly = "read-only",
  Conflict = "conflict",
  DuplicateRenderer = "duplicate-renderer",
  InvalidRenderer = "invalid-renderer",
}

/** 公开 API 的契约错误；保留原始异常给宿主日志处理。 */
export class MindmapApiError extends Error {
  constructor(
    readonly code: MindmapErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "MindmapApiError";
  }
}

/** 异步读取后必须再次检查，卸载不能继续打开视图或提交文档。 */
export function assertApiActive(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new MindmapApiError(MindmapErrorCode.Disposed, "Mindmap API 已卸载");
  }
}
