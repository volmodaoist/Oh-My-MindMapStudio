import test from "node:test";
import assert from "node:assert/strict";
import {
  answer,
  makeScheduler,
  DEFAULT_REVIEW_PREFS,
  parseDeck,
  Rating,
  State,
} from "@/src/domain/review";
import { ReviewStore } from "@/src/services/review";
const F = makeScheduler(DEFAULT_REVIEW_PREFS);
const NOW = new Date(2026, 10, 17, 10, 0, 0).getTime();
test("复习数据：坏文件当空的；读写排队", async () => {
  assert.deepEqual(parseDeck("{oops", "x.md").cards, {});
  const files = new Map<string, string>();
  const store = new ReviewStore({
    read: async (n) => files.get(n) ?? null,
    write: async (n, t) => void files.set(n, t),
    list: async () => [...files.keys()],
  });
  const d = await store.deck("abc", "x.md");
  d.cards.c0 = answer(F, null, NOW, Rating.Good);
  await store.save("abc");
  store.forget("abc");
  const again = await store.deck("abc", "x.md");
  assert.equal(again.cards.c0.st, State.Learning);
});
