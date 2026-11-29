/**
 * 牌组数据、解析与当日计数。牌组按稳定 id 识别，文件路径只作提示。
 * 此模块不读取文件；缓存和写入由 services/review 的存储端口承担。
 */
import { type CardRecord, dayNumber, State, type Grade } from "./schedule";

/** 一次评分的记录（统计、每天上限、撤销用） */
export interface LogEntry {
  /** 卡片 id */
  c: string;
  /** 评分时刻（毫秒） */
  t: number;
  /** 评分 1～4 */
  r: Grade;
  /** 评分前的状态（新卡、学习中……）：算「今天学了几张新卡、复习了几张」 */
  st: State;
  /** 这张卡用了多少毫秒 */
  ms?: number;
}

export interface DeckData {
  v: 1;
  /** 最后一次见到的笔记路径（只做提示，认牌组靠 id） */
  path: string;
  cards: Record<string, CardRecord>;
  log: LogEntry[];
}

export function emptyDeck(path: string): DeckData {
  return { v: 1, path, cards: {}, log: [] };
}

export function parseDeck(text: string | null, path: string): DeckData {
  if (!text) {
    return emptyDeck(path);
  }
  try {
    const raw = JSON.parse(text) as Partial<DeckData>;
    return {
      v: 1,
      path: typeof raw.path === "string" ? raw.path : path,
      cards: raw.cards && typeof raw.cards === "object" ? raw.cards : {},
      log: Array.isArray(raw.log)
        ? raw.log.filter((e) => e && typeof e.c === "string" && typeof e.t === "number")
        : [],
    };
  } catch {
    return emptyDeck(path);
  }
}

/** 这个牌组今天已经学了几张新卡、复习了几张（按评分前的状态，同一张卡只算一次） */
export function todayCounts(
  d: DeckData,
  now: number,
  startHour: number,
): { newDone: number; reviewDone: number } {
  const today = dayNumber(now, startHour);
  const fresh = new Set<string>();
  const reviewed = new Set<string>();
  for (let i = d.log.length - 1; i >= 0; i--) {
    const e = d.log[i];
    if (dayNumber(e.t, startHour) !== today) {
      if (e.t < now) {
        break;
      }
      continue;
    }
    if (e.st === State.New) {
      fresh.add(e.c);
    } else if (e.st === State.Review) {
      reviewed.add(e.c);
    }
  }
  return { newDone: fresh.size, reviewDone: reviewed.size };
}
