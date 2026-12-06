/** 节点正文在源码绑定中的位置。 */
export enum BodySlot {
  Body = "body",
  Tail = "tail",
}

import { fencedBlocks } from "./fenced-blocks";
import { unescapeNote } from "@/src/domain/markdown/syntax";
import { noteCardParts, NoteCardFilter } from "@/src/domain/content";

/** Content before and after children must retain separate write targets to preserve Markdown order. */

export interface BodyPart {
  slot: BodySlot;
  markdown: string;
}
export function hasCodeTabs(markdown: string): boolean {
  return (
    markdown.includes("tab") &&
    fencedBlocks(unescapeNote(markdown)).some((block) => block.language === "tab")
  );
}
export function contentParts(
  body: string,
  tail: string,
  filter: NoteCardFilter = NoteCardFilter.All,
  tabsOnly = false,
): BodyPart[] {
  return (
    [
      { slot: BodySlot.Body, markdown: body },
      { slot: BodySlot.Tail, markdown: tail },
    ] as BodyPart[]
  ).flatMap((part) => {
    if (tabsOnly && !hasCodeTabs(part.markdown)) {
      return [];
    }
    const markdown =
      filter === NoteCardFilter.All || hasCodeTabs(part.markdown)
        ? part.markdown
        : noteCardParts(part.markdown, filter).join("\n\n<!-- -->\n\n");
    return markdown ? [{ ...part, markdown }] : [];
  });
}
