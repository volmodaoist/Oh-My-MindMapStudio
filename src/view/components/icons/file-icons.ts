import { FolderEntryKind } from "@/src/domain/folders";
import type { DisplayIcon } from "@/src/domain/content";

/** 借鉴 Material Icon Theme 的文件类型辨识，图形沿用宿主 Lucide。 */
export enum FileIconFamily {
  Folder = "folder",
  Markdown = "markdown",
  Pdf = "pdf",
  Image = "image",
  Audio = "audio",
  Video = "video",
  Code = "code",
  Archive = "archive",
  File = "file",
}
const TYPES: Record<string, FileIconFamily> = {
  md: FileIconFamily.Markdown,
  pdf: FileIconFamily.Pdf,
  png: FileIconFamily.Image,
  jpg: FileIconFamily.Image,
  jpeg: FileIconFamily.Image,
  svg: FileIconFamily.Image,
  gif: FileIconFamily.Image,
  webp: FileIconFamily.Image,
  mp3: FileIconFamily.Audio,
  wav: FileIconFamily.Audio,
  m4a: FileIconFamily.Audio,
  mp4: FileIconFamily.Video,
  mov: FileIconFamily.Video,
  webm: FileIconFamily.Video,
  js: FileIconFamily.Code,
  ts: FileIconFamily.Code,
  tsx: FileIconFamily.Code,
  jsx: FileIconFamily.Code,
  py: FileIconFamily.Code,
  java: FileIconFamily.Code,
  c: FileIconFamily.Code,
  cpp: FileIconFamily.Code,
  go: FileIconFamily.Code,
  rs: FileIconFamily.Code,
  json: FileIconFamily.Code,
  yaml: FileIconFamily.Code,
  tex: FileIconFamily.Code,
  zip: FileIconFamily.Archive,
  gz: FileIconFamily.Archive,
  tar: FileIconFamily.Archive,
  rar: FileIconFamily.Archive,
};
const ICONS: Record<FileIconFamily, DisplayIcon> = {
  [FileIconFamily.Folder]: { value: "lucide:folder", color: "#90a4ae" },
  [FileIconFamily.Markdown]: { value: "lucide:file-text", color: "#42a5f5" },
  [FileIconFamily.Pdf]: { value: "lucide:file-type", color: "#ef5350" },
  [FileIconFamily.Image]: { value: "lucide:file-image", color: "#66bb6a" },
  [FileIconFamily.Audio]: { value: "lucide:file-audio", color: "#ab47bc" },
  [FileIconFamily.Video]: { value: "lucide:file-video", color: "#ff7043" },
  [FileIconFamily.Code]: { value: "lucide:file-code", color: "#42a5f5" },
  [FileIconFamily.Archive]: { value: "lucide:file-archive", color: "#ffa726" },
  [FileIconFamily.File]: { value: "lucide:file", color: "var(--text-muted)" },
};
export function fileDisplayIcon(path: string, kind: FolderEntryKind, custom?: string): DisplayIcon {
  if (custom?.trim()) {
    return { value: custom.trim() };
  }
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  const family =
    kind === FolderEntryKind.Folder
      ? FileIconFamily.Folder
      : (TYPES[extension] ?? FileIconFamily.File);
  const icon = { ...ICONS[family] };
  if (extension === "js" || extension === "jsx") {
    icon.color = "#fbc02d";
  }
  return icon;
}
