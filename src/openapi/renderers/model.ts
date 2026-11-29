/** 每次挂载或更新的上下文；source 是围栏正文，所有修改必须经 onChange 提交。 */
export interface RendererContext {
  container: HTMLElement;
  source: string;
  sourcePath: string;
  language: string;
  readOnly: boolean;
  signal: AbortSignal;
  /** expected 是编辑器开始编辑时的围栏正文；null 表示删除整块围栏。 */
  onChange(expected: string, next: string | null): Promise<void>;
  /** 内容或尺寸变化时调用，通知画布重测；不直接修改节点布局。 */
  changed(): void;
}

/** 活动组件拥有自己的 DOM 和事件；宿主在移除节点或卸载时 dispose。 */
export interface RendererHandle {
  update?(context: RendererContext): void | Promise<void>;
  prepare?(): void | Promise<void>;
  dispose(): void;
}

/** 一个注册项独占其语言；注销后恢复既有适配或官方 Markdown 渲染通道。 */
export interface RendererRegistration {
  id: string;
  languages: readonly string[];
  mount(context: RendererContext): RendererHandle | Promise<RendererHandle>;
}
