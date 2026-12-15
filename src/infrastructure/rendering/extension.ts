import { createSerialQueue } from "@/src/shared/concurrency";
import { assertApiActive } from "@/src/infrastructure/openapi/errors";
import type {
  RendererContext,
  RendererHandle,
  RendererRegistration,
} from "@/src/infrastructure/openapi/renderers";

/** 活动扩展生命周期：串行更新、迟到句柄释放、无 update 时重挂载；不拥有文档事务。 */
export class RendererMount {
  ready: Promise<void>;
  private handle?: RendererHandle;
  private controller = new AbortController();
  private closed = false;
  private pending?: RendererContext;
  private queued = false;
  private readonly serial = createSerialQueue();
  private readonly abort = () => this.dispose();

  constructor(
    private registration: RendererRegistration,
    private context: RendererContext,
    private onError: (error: unknown) => void,
  ) {
    context.signal.addEventListener("abort", this.abort, { once: true });
    if (context.signal.aborted) {
      this.dispose();
    }
    this.ready = this.mount(context);
  }

  private async mount(context: RendererContext): Promise<void> {
    if (this.closed) {
      return;
    }
    try {
      const handle = await this.registration.mount(this.renderContext(context));
      if (this.closed) {
        handle.dispose();
      } else {
        this.handle = handle;
      }
    } catch (error) {
      if (!this.closed) {
        throw error;
      }
    }
  }

  /** 旧句柄重挂载后也不能保存；组件信号独立于宿主节点信号。 */
  private renderContext(context: RendererContext): RendererContext {
    const signal = this.controller.signal;
    return {
      ...context,
      signal,
      onChange: async (expected, next) => {
        assertApiActive(signal);
        await context.onChange(expected, next);
      },
      changed: () => {
        if (!signal.aborted) {
          context.changed();
        }
      },
    };
  }

  /** 不同步等待 provider.update，保存回调触发重排时不会形成互相等待。 */
  update(context: RendererContext): void {
    if (this.closed) {
      return;
    }
    this.pending = context;
    if (this.queued) {
      return;
    }
    this.queued = true;
    void this.serial(async () => {
      await this.ready.catch(() => undefined);
      this.queued = false;
      const next = this.pending;
      this.pending = undefined;
      if (this.closed || !next) {
        return;
      }
      if (this.handle?.update) {
        await this.handle.update(this.renderContext(next));
      } else {
        // 重挂载只释放本组件的信号；不取消宿主原始节点的生命周期。
        this.controller.abort();
        this.handle?.dispose();
        this.handle = undefined;
        this.controller = new AbortController();
        next.container.replaceChildren();
        this.ready = this.mount(next);
        await this.ready;
      }
    }).catch((error) => {
      this.queued = false;
      if (!this.closed) {
        this.onError(error);
      }
    });
  }

  async prepare(): Promise<void> {
    // 更新中的保存回调可能排入下一次更新；先排空这些任务再准备导出。
    do {
      await this.serial(async () => undefined);
    } while (!this.closed && (this.pending || this.queued));
    await this.ready;
    await this.serial(async () => {
      if (!this.closed) {
        await this.handle?.prepare?.();
      }
    });
  }

  dispose(): void {
    if (this.closed) {
      return;
    }
    this.closed = true;
    this.pending = undefined;
    this.context.signal.removeEventListener("abort", this.abort);
    this.controller.abort();
    this.handle?.dispose();
    this.handle = undefined;
  }
}
