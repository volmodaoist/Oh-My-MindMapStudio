import { STUDIO_COMMAND_IDS } from "./ids";
import { MarkdownView, type Command, type Plugin, type TFolder } from "obsidian";
import { MindMapView } from "@/src/view/view";
import { t } from "@/src/shared/i18n";

interface CommandsHost extends Plugin {
  createMindMap(folder?: TFolder): Promise<void>;
  openAsMindMap(file: NonNullable<MarkdownView["file"]>, leaf: MarkdownView["leaf"]): Promise<void>;
  openAsMarkdown(
    file: NonNullable<MarkdownView["file"]>,
    leaf: MarkdownView["leaf"],
  ): Promise<void>;
}

export function registerStudioCommands(host: CommandsHost): string[] {
  const ids: string[] = [];
  const add = (command: Command): Command => {
    ids.push(command.id);
    return host.addCommand(command);
  };
  add({
    id: STUDIO_COMMAND_IDS.createNew,
    name: t("command.newMindMap"),
    callback: () => host.createMindMap(),
  });
  add({
    id: STUDIO_COMMAND_IDS.createHere,
    name: t("command.createHere"),
    checkCallback: (checking) => {
      const file = host.app.workspace.getActiveFile();
      if (!file) {
        return false;
      }
      if (!checking) {
        void host.createMindMap(file.parent ?? undefined);
      }
      return true;
    },
  });
  const viewCommand = (
    id: string,
    name: string,
    action: (view: MindMapView) => void | Promise<void>,
  ) =>
    add({
      id,
      name,
      checkCallback: (checking) => {
        const view = host.app.workspace.getActiveViewOfType(MindMapView);
        if (!view?.file) {
          return false;
        }
        if (!checking) {
          void action(view);
        }
        return true;
      },
    });
  viewCommand(STUDIO_COMMAND_IDS.search, t("command.search"), (view) => view.openSearch());
  viewCommand(STUDIO_COMMAND_IDS.fit, t("canvas.fitMap"), (view) => view.fitCanvas());
  viewCommand(STUDIO_COMMAND_IDS.arrange, t("command.arrange"), (view) => view.arrange());
  viewCommand(STUDIO_COMMAND_IDS.splitLinks, t("command.splitLinksAll"), (view) =>
    view.splitAllLinks(),
  );
  viewCommand(STUDIO_COMMAND_IDS.exportPng, t("command.exportPng"), (view) => view.exportPng());
  viewCommand(STUDIO_COMMAND_IDS.markdown, t("menu.openAsMarkdown"), (view) =>
    host.openAsMarkdown(view.file!, view.leaf),
  );
  add({
    id: STUDIO_COMMAND_IDS.open,
    name: t("menu.openAsMindMap"),
    checkCallback: (checking) => {
      const view = host.app.workspace.getActiveViewOfType(MarkdownView);
      if (!view?.file || view.file.extension !== "md") {
        return false;
      }
      if (!checking) {
        void host.openAsMindMap(view.file, view.leaf);
      }
      return true;
    },
  });
  return ids;
}
