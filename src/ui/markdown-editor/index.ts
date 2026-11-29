/** markdown-editor 能力的具名入口。 */
export {
  isNamedColor,
  lineColors,
  colorRanges,
  sectionColors,
  textIsMindMap,
} from "./note-colors-core";
export type { NodeColor } from "./note-colors-core";
export { noteColorsExtension, paintNoteColors } from "./note-colors";
export { lineContentRange, formatSelection, canShowFormatBar } from "./note-format-core";
export {
  markerInLine,
  markersOfLine,
  revealedMarker,
  hiddenAround,
  allHidden,
  trimChange,
  markerGuards,
} from "./note-markers-core";
export type { MarkerRange } from "./note-markers-core";
export { noteMarkersExtension } from "./note-markers";
export {
  scrollWithin,
  scrollParentWithin,
  scrollEditorLineToCenter,
  scrollInsideEditor,
} from "./scroll-inside";

export { NoteMarkerMode } from "./note-markers";
export { ScrollBlock } from "./scroll-inside";
