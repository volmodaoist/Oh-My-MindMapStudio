import { fencedBlocks, replaceFencedBlock } from "@/src/domain/markdown/blocks";
import {
  assertApiActive,
  MindmapApiError,
  MindmapErrorCode,
} from "@/src/infrastructure/openapi/errors";
import type { ContentTarget } from "./model";
import type { ContentPart } from "./parts";

/** 按正文基线定位当前围栏；只接受原位置或唯一匹配，不猜测重复代码块的归属。 */
export async function changeContentBlock(
  target: ContentTarget | undefined,
  part: ContentPart,
  signal: AbortSignal,
  expected: string,
  next: string | null,
): Promise<void> {
  assertApiActive(signal);
  if (!target || target.readOnly()) {
    throw new MindmapApiError(MindmapErrorCode.ReadOnly, "导图内容当前不可编辑");
  }
  const current = target.read();
  const blocks = fencedBlocks(current);
  let index = part.blockIndex ?? -1;
  if (blocks[index]?.language !== part.language || blocks[index]?.source !== expected) {
    const matches = blocks
      .map((block, i) => (block.language === part.language && block.source === expected ? i : -1))
      .filter((i) => i >= 0);
    if (matches.length !== 1) {
      throw new MindmapApiError(MindmapErrorCode.Conflict, "代码块已变更，请重新打开后再保存");
    }
    index = matches[0];
  }
  await target.change(current, replaceFencedBlock(current, index, expected, next));
}
