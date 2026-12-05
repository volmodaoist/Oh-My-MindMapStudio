import {
  documentRoots,
  nodeMarkdown,
  type MarkdownDocument,
  type MarkdownNode,
} from "@/src/domain/document";

/** 保留原文件元信息，仅投影标题、列表、正文和原生 Markdown 引用。 */
export function contentOnlyDocument(
  candidate: MarkdownDocument,
  baseline: MarkdownDocument,
): MarkdownDocument {
  const result = structuredClone(candidate);
  result.frontmatter = baseline.frontmatter;
  result.source.frontmatter = baseline.source.frontmatter;
  result.source.gap = baseline.source.gap;
  const originals = new Map<string, MarkdownNode>();
  const walk = (nodes: MarkdownNode[], visit: (node: MarkdownNode) => void): void => {
    for (const node of nodes) {
      visit(node);
      walk(node.children, visit);
    }
  };
  walk(documentRoots(baseline), (node) => originals.set(node.data.uid, node));
  walk(documentRoots(result), (node) => {
    const old = originals.get(node.data.uid);
    const source = node.data.source;
    const markdown = nodeMarkdown(source);
    const tail = old?.data.source.inlineDirective ?? "";
    node.data.attrs = structuredClone(old?.data.attrs ?? {});
    const end = markdown.indexOf("\n");
    source.raw = end < 0 ? markdown + tail : markdown.slice(0, end) + tail + markdown.slice(end);
    if (tail) {
      source.inlineDirective = tail;
    } else {
      delete source.inlineDirective;
    }
  });
  return result;
}
