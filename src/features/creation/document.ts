export const MINDMAP_SUFFIX = ".mindmap.md";
export function isMindmapPath(path: string): boolean {
  return path.toLowerCase().endsWith(MINDMAP_SUFFIX);
}

/** Filename is an initial suggestion only; subsequent H1 edits never rename the file. */
export function newMindmapPath(
  folder: string,
  basename: string,
  exists: (path: string) => boolean,
): { path: string; title: string } {
  const prefix = folder && folder !== "/" ? `${folder.replace(/\/$/, "")}/` : "";
  let index = 0;
  for (;;) {
    const title = index ? `${basename} ${index}` : basename;
    const path = `${prefix}${title}${MINDMAP_SUFFIX}`;
    if (!exists(path)) {
      return { path, title };
    }
    index++;
  }
}
export function newMindmapContent(title: string, icon = ""): string {
  const iconLine = icon ? `icon: ${icon}\n` : "";
  return `---\nmindmap: true\n${iconLine}---\n\n# ${title}\n`;
}
