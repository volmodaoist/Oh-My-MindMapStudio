/** 文件编辑策略；普通 Markdown 的导图表现仅存在于视图中。 */
export enum DocumentEditMode {
  ContentOnly = "content-only",
  Mindmap = "mindmap",
}
export const MINDMAP_SUFFIX = ".mindmap.md";
export function documentEditMode(path: string): DocumentEditMode {
  return path.toLowerCase().endsWith(MINDMAP_SUFFIX)
    ? DocumentEditMode.Mindmap
    : DocumentEditMode.ContentOnly;
}
