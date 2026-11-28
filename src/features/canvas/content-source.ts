import { fencedBlocks } from "@/src/markdown/blocks/fenced-blocks";
import { unescapeNote } from "@/src/markdown/syntax";
import { noteCardParts, type NoteCardFilter } from "@/src/domain/content";

/** Content before and after children must retain separate write targets to preserve Markdown order. */
export type BodySlot = "body" | "tail";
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
  filter: NoteCardFilter = "all",
  tabsOnly = false,
): BodyPart[] {
  return (
    [
      { slot: "body", markdown: body },
      { slot: "tail", markdown: tail },
    ] as BodyPart[]
  ).flatMap((part) => {
    if (tabsOnly && !hasCodeTabs(part.markdown)) {
      return [];
    }
    const markdown =
      filter === "all" || hasCodeTabs(part.markdown)
        ? part.markdown
        : noteCardParts(part.markdown, filter).join("\n\n<!-- -->\n\n");
    return markdown ? [{ ...part, markdown }] : [];
  });
}
