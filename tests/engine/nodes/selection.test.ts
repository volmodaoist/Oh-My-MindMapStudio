import test from "node:test";
import assert from "node:assert/strict";
import { createNode, reconcileSelection } from "@/src/engine/nodes";
test("插入、移动和重解析不改变原选中目标；换文件后不借用相同路径", () => {
  const root = createNode({parent:null}), a = createNode({parent:root,text:"A",id:"a"}), b = createNode({parent:root,text:"B",id:"b"});
  root.children = [a,b];
  const next = createNode({parent:null}), newA = createNode({parent:next,id:"a"}), newB = createNode({parent:next,id:"b"});
  next.children = [createNode({parent:next,text:"Inserted"}),newB,newA];
  const state = reconcileSelection(next,[b.id],b.id,a.id);
  assert.deepEqual([...state.selected],[newB]); assert.equal(state.primary,newB); assert.equal(state.focus,newA);
  const other = createNode({parent:null}); other.children=[createNode({parent:other,text:"Different"})];
  assert.equal(reconcileSelection(other,[b.id],b.id,a.id).selected.size,0);
});
