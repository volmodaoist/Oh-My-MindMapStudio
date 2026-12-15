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
  const projected = new Set<string>();
  const walk = (nodes: MarkdownNode[], visit: (node: MarkdownNode) => void): void => {
    for (const node of nodes) {
      visit(node);
      walk(node.children, visit);
      for (const { topic } of node.data.attrs.sum ?? []) {
        if (topic) {
          walk([topic], visit);
        }
      }
    }
  };
  walk(documentRoots(baseline), (node) => originals.set(node.data.uid, node));
  walk(documentRoots(result), (node) => projected.add(node.data.uid));
  function restore(nodes: MarkdownNode[]): void {
    for (const node of nodes) {
      const old = originals.get(node.data.uid);
      const source = node.data.source;
      const markdown = nodeMarkdown(source);
      const tail = old?.data.source.inlineDirective ?? "";
      const topics = node.data.attrs.sum?.map((summary) => summary.topic);
      node.data.attrs = structuredClone(old?.data.attrs ?? {});
      for (const summary of node.data.attrs.sum ?? []) {
        if (summary.topic) {
          // 旧概要主题有自己的 Markdown 行。保留概要属性，同时保留用户对这些行的编辑。
          const uid = summary.topic.data.uid;
          const edited = topics?.find((topic) => topic?.data.uid === uid);
          if (edited) {
            summary.topic = edited;
            restore([edited]);
          } else if (projected.has(uid)) {
            // 变成普通节点后已经有自己的位置，只保留一份内容。
            delete summary.topic;
          }
        }
      }
      const end = markdown.indexOf("\n");
      source.raw = end < 0 ? markdown + tail : markdown.slice(0, end) + tail + markdown.slice(end);
      if (tail) {
        source.inlineDirective = tail;
      } else {
        delete source.inlineDirective;
      }
      restore(node.children);
    }
  }
  restore(documentRoots(result));
  return result;
}
