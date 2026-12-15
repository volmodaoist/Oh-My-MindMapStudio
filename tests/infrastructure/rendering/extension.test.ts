import test from "node:test";
import assert from "node:assert/strict";
import { RendererMount } from "@/src/infrastructure/rendering/extension";
import { MindmapErrorCode } from "@/src/infrastructure/openapi";
import type { RendererContext, RendererHandle } from "@/src/infrastructure/openapi/renderers";

function context(source = "A"): RendererContext {
  return {
    container: { replaceChildren() {} } as unknown as HTMLElement,
    source,
    sourcePath: "a.md",
    language: "chart",
    readOnly: false,
    signal: new AbortController().signal,
    onChange: async () => undefined,
    changed() {},
  };
}
const unexpected = (error: unknown) => {
  throw error;
};

test("取消异步挂载后迟到句柄立即释放，外部组件不能再更新", async () => {
  const ctx = context();
  const controller = new AbortController();
  ctx.signal = controller.signal;
  let complete!: (handle: RendererHandle) => void;
  let disposed = 0;
  const mount = new RendererMount(
    {
      id: "chart",
      languages: ["chart"],
      mount: () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    },
    ctx,
    unexpected,
  );
  controller.abort();
  complete({ dispose: () => disposed++ });
  await mount.ready;
  mount.dispose();
  mount.update(context("ignored"));
  assert.equal(disposed, 1);
});

test("更新合并为最新上下文，准备导出等待保存回调排入的后续更新", async () => {
  const updates: string[] = [];
  let prepared = 0;
  let mount!: RendererMount;
  const ctx = context();
  mount = new RendererMount(
    {
      id: "chart",
      languages: ["chart"],
      mount: () => ({
        async update(next) {
          updates.push(next.source);
          if (next.source === "C") {
            mount.update({ ...ctx, source: "D", readOnly: true });
            await Promise.resolve();
          }
        },
        prepare() {
          prepared++;
        },
        dispose() {},
      }),
    },
    ctx,
    unexpected,
  );
  await mount.ready;
  mount.update({ ...ctx, source: "B" });
  mount.update({ ...ctx, source: "C" });
  await mount.prepare();
  assert.deepEqual(updates, ["C", "D"]);
  assert.equal(prepared, 1);
  mount.dispose();
});

test("没有 update 的句柄重新挂载，取消旧信号但保持宿主信号有效", async () => {
  const ctx = context();
  const signals: AbortSignal[] = [];
  let disposed = 0;
  const mount = new RendererMount(
    {
      id: "chart",
      languages: ["chart"],
      mount(next) {
        signals.push(next.signal);
        return { dispose: () => disposed++ };
      },
    },
    ctx,
    unexpected,
  );
  await mount.ready;
  mount.update({ ...ctx, source: "B" });
  await mount.prepare();
  assert.equal(disposed, 1);
  assert.equal(signals[0].aborted, true);
  assert.equal(signals[1].aborted, false);
  assert.equal(ctx.signal.aborted, false);
  mount.dispose();
  assert.equal(disposed, 2);
});

test("首次挂载失败后新的正文允许重试，不永久卡在旧 Promise", async () => {
  let attempts = 0;
  const ctx = context();
  const mount = new RendererMount(
    {
      id: "chart",
      languages: ["chart"],
      mount() {
        if (++attempts === 1) {
          throw new Error("initial render failed");
        }
        return { dispose() {} };
      },
    },
    ctx,
    unexpected,
  );
  await assert.rejects(mount.ready, /initial render failed/);
  mount.update({ ...ctx, source: "B" });
  await mount.prepare();
  assert.equal(attempts, 2);
  mount.dispose();
});

test("重挂载后旧句柄不能提交正文或触发尺寸重测", async () => {
  const ctx = context();
  const contexts: RendererContext[] = [];
  let saves = 0;
  let changed = 0;
  ctx.onChange = async () => {
    saves++;
  };
  ctx.changed = () => {
    changed++;
  };
  const mount = new RendererMount(
    {
      id: "chart",
      languages: ["chart"],
      mount(next) {
        contexts.push(next);
        return { dispose() {} };
      },
    },
    ctx,
    unexpected,
  );
  await mount.ready;
  mount.update({ ...ctx, source: "B" });
  await mount.prepare();
  await assert.rejects(contexts[0].onChange("A", "stale"), { code: MindmapErrorCode.Disposed });
  contexts[0].changed();
  assert.equal(saves, 0);
  assert.equal(changed, 0);
  await contexts[1].onChange("B", "C");
  assert.equal(saves, 1);
  mount.dispose();
});
