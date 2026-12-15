import { MARKER_GROUPS, MarkerGroupKind } from "@/src/domain/content";
import { t, type Key } from "@/src/shared/i18n";

const labels: Record<MarkerGroupKind, Key> = {
  [MarkerGroupKind.Priority]: "marker.priority",
  [MarkerGroupKind.Progress]: "marker.progress",
  [MarkerGroupKind.Flags]: "marker.flags",
  [MarkerGroupKind.Symbols]: "marker.symbols",
  [MarkerGroupKind.Recite]: "marker.recite",
  [MarkerGroupKind.Custom]: "marker.custom",
};

/** 打开选择器时读取当前分组与语言，不缓存翻译或另一份标记配置。 */
export function markerGroups(): { name: string; emojis: string[]; exclusive: boolean }[] {
  return MARKER_GROUPS.map((group) => ({ ...group, name: t(labels[group.kind]) }));
}
