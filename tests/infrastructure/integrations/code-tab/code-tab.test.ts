import test from "node:test";
import assert from "node:assert/strict";
import { CodeTabSession } from "@/src/infrastructure/integrations/code-tab";
import type {
  CodeTabApi,
  CodeTabHandle,
  CodeTabSnapshot,
} from "@/src/infrastructure/integrations/code-tab";

function fixture() {
  let listener: ((snapshot: CodeTabSnapshot) => void) | undefined;
  let busy = false;
  let disposed = false;
  const updates: string[] = [];
  const api = { errorCodes: { Busy: "BUSY", Disposed: "DISPOSED" } } as CodeTabApi;
  const handle = {
    subscribe: (fn: (snapshot: CodeTabSnapshot) => void) => {
      listener = fn;
      return () => {
        listener = undefined;
      };
    },
    getSnapshot: () => {
      if (disposed) {
        throw { code: "DISPOSED" };
      }
      return { editing: busy };
    },
    update: async (patch: { source?: string }) => {
      if (busy) {
        throw { code: "BUSY" };
      }
      if (patch.source) {
        updates.push(patch.source);
      }
    },
    dispose: () => {
      disposed = true;
    },
  } as unknown as CodeTabHandle;
  const session = new CodeTabSession(api, handle, () => {});
  return {
    session,
    updates,
    disposed: () => disposed,
    setBusy: (value: boolean) => {
      busy = value;
      listener?.({ editing: busy } as CodeTabSnapshot);
    },
  };
}

test("快速连续宿主修改只同步最新正文，释放后不再更新", async () => {
  const f = fixture();
  f.session.update({ source: "old" });
  f.session.update({ source: "latest" });
  await f.session.prepare();
  assert.deepEqual(f.updates, ["latest"]);
  f.session.dispose();
  f.session.update({ source: "closed" });
  await f.session.prepare();
  assert(f.disposed());
  assert.deepEqual(f.updates, ["latest"]);
});
test("编辑器 Busy 保留待同步值，空闲通知后继续更新", async () => {
  const f = fixture();
  f.setBusy(true);
  f.session.update({ source: "next" });
  await f.session.prepare();
  assert.equal(f.updates.length, 0);
  assert(f.session.editing);
  f.setBusy(false);
  await f.session.prepare();
  assert.deepEqual(f.updates, ["next"]);
  assert.equal(f.session.editing, false);
  f.session.dispose();
});
