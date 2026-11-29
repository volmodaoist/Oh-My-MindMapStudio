import { splitMixedWikiLinks } from "@/src/domain/content";
import { addChild, walkMap, type MindDoc, type MindNode } from "./canvas-model";

/** Split only a committed edit; keep sibling content, attributes and existing children intact. */
export function splitNodeLinks(node: MindNode, doc: MindDoc): boolean {
  if (node.virtual) {
    return false;
  }
  const plan = splitMixedWikiLinks(node.text);
  if (!plan) {
    return false;
  }
  node.text = plan.text;
  for (const link of plan.links) {
    addChild(node, doc.style, link);
  }
  return true;
}
/** One document operation; callers notify and render once after all affected nodes are updated. */
export function splitDocumentLinks(doc: MindDoc): number {
  const nodes: MindDoc["root"][] = [];
  walkMap(doc.root, (node) => nodes.push(node));
  let count = 0;
  for (const node of nodes) {
    if (splitNodeLinks(node, doc)) {
      count++;
    }
  }
  return count;
}
