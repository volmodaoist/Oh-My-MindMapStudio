import { parseDeck, type DeckData } from "@/src/domain/review";

export interface StoreIO {
  read(name: string): Promise<string | null>;
  write(name: string, text: string): Promise<void>;
  list(): Promise<string[]>;
}

/** 复习记录最多留多少条（一条约 50 字节，十万条 5MB）；超了丢最旧的 */
const MAX_LOG = 100_000;

export class ReviewStore {
  private decks = new Map<string, DeckData>();
  private loading = new Map<string, Promise<DeckData>>();
  private writing = new Map<string, Promise<void>>();

  constructor(private io: StoreIO) {}

  async deck(id: string, path: string): Promise<DeckData> {
    const have = this.decks.get(id);
    if (have) {
      return have;
    }
    let p = this.loading.get(id);
    if (!p) {
      p = this.io.read(`${id}.json`).then((text) => {
        const d = parseDeck(text, path);
        this.decks.set(id, d);
        this.loading.delete(id);
        return d;
      });
      this.loading.set(id, p);
    }
    return p;
  }

  /** 已经读进来的（同步拿，算状态栏数字用；没读过的返回 null） */
  cached(id: string): DeckData | null {
    return this.decks.get(id) ?? null;
  }

  /** 写回：同一个牌组排队写，后一次带的是最新内容 */
  save(id: string): Promise<void> {
    const d = this.decks.get(id);
    if (!d) {
      return Promise.resolve();
    }
    if (d.log.length > MAX_LOG) {
      d.log.splice(0, d.log.length - MAX_LOG);
    }
    const prev = this.writing.get(id) ?? Promise.resolve();
    const next = prev.then(() => this.io.write(`${id}.json`, JSON.stringify(d)));
    this.writing.set(
      id,
      next.catch(() => undefined),
    );
    return next;
  }

  /** 所有复习数据文件：牌组 id → 记下的笔记路径（移出复习再加回来时按路径找回原来的牌组） */
  async index(): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    for (const name of await this.io.list()) {
      if (!name.endsWith(".json")) {
        continue;
      }
      const id = name.slice(0, -5);
      const d = this.decks.get(id) ?? parseDeck(await this.io.read(name), "");
      if (d.path) {
        out.set(id, d.path);
      }
    }
    return out;
  }

  /** 文件被别处改了（同步进来）：扔掉缓存，下次重读 */
  forget(id: string): void {
    this.decks.delete(id);
  }
}
