/** Published IDs remain the authoritative entry points, independently of the canvas implementation. */
export const STUDIO_COMMAND_IDS = {
  createNew: "create-new-mindmap",
  createHere: "create-mindmap-here",
  search: "search-mindmap-nodes",
  fit: "mindmap-fit-view",
  arrange: "mindmap-arrange",
  splitLinks: "mindmap-split-links-all",
  exportPng: "mindmap-export-png",
  open: "mindmap-open-md-as-view",
  markdown: "mindmap-back-to-markdown",
} as const;
