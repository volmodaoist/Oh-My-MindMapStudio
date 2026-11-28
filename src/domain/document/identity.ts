import { documentRoots, type MarkdownDocument, type MarkdownNode } from "./model";
/** Keep local identities across parsing without storing them in Markdown or matching every sibling pair. */
export function adoptDocumentIds(previous: MarkdownDocument, next: MarkdownDocument): void {
  const siblings = (before: MarkdownNode[], after: MarkdownNode[]): void => {
    const byKey = new Map<string, { nodes: MarkdownNode[]; next: number }>();
    const used = new Set<MarkdownNode>();
    const matched = new Map<MarkdownNode, MarkdownNode>();
    const key = (node: MarkdownNode) =>
      node.data.attrs.id ? `id:${node.data.attrs.id}` : `raw:${node.data.source.raw}`;
    for (const node of before) {
      const k = key(node);
      const group = byKey.get(k) ?? { nodes: [], next: 0 };
      group.nodes.push(node);
      byKey.set(k, group);
    }
    // Reserve exact matches before positional fallback, so insertion cannot steal an unchanged sibling's identity.
    for (const node of after) {
      const bucket = byKey.get(key(node));
      const old = bucket?.nodes[bucket.next++];
      if (old) {
        matched.set(node, old);
        used.add(old);
      }
    }
    after.forEach((node, index) => {
      let old = matched.get(node);
      if (!old && before[index] && !used.has(before[index])) {
        old = before[index];
        used.add(old);
      }
      if (!old) {
        return;
      }
      node.data.uid = old.data.uid;
      siblings(old.children, node.children);
      const oldTopic = old.data.attrs.sum?.[0].topic;
      const newTopic = node.data.attrs.sum?.[0].topic;
      if (oldTopic && newTopic) {
        siblings([oldTopic], [newTopic]);
      }
    });
  };
  siblings(documentRoots(previous), documentRoots(next));
}
