# Oh-My-Mindmap-Studio

[简体中文](README.zh-CN.md) · [Markdown contract](docs/markdown-mindmap-standard.md) · [Development plan](docs/plans/gogoga-foundation.md)

A local-first mind map editor for Obsidian. Edit Markdown directly on the canvas, with XMind-style layouts, keyboard editing, links, body content, annotations and relationship lines.

![Edit a mind map and its Markdown source side by side with changes synced in both directions](assets/demos/01-markdown-sync.gif)

[More demos](assets/demos/README.md)

- Each `# H1` is an independent tree. Several trees can share one Markdown file; the filename never controls their titles.
- New maps use `.mindmap.md` and start with one H1. Ordinary Markdown can open as a map and save edits to headings, lists and body content. Layout and styling changes in an ordinary note's map last for the current session.
- Open a folder as a map to browse its hierarchy. On macOS, Cmd-click a file node to open the corresponding note.
- Left drag pans by default; Cmd/Ctrl-left drag selects. Right drag targets a branch or the direct parent of a crossed leaf: collapse an expanded subtree, or open only its folded root; Cmd/Ctrl-right drag deletes them. A glowing trail previews targets, release commits the batch, Escape cancels, and one undo restores it.
- In `.mindmap.md` files, Markdown directives store branch side, folding and root positions. Canvas viewport and minimap visibility stay on the device.
- Multiple views share one document, undo timeline and save queue. External conflicts retain an undoable draft.
- The bottom toolbar toggles the minimap. The right sidebar uses the native Outline area for the editable tree outline and restores it on leaving the map.
- While editing a title, press Enter to edit its annotation, then Enter again to finish. Click an existing annotation to edit it in place. Explicit annotations (`%%note:"…"%%`) stay visible beneath the title. Hover over nodes with native footnote references (`[^id]`) to see shared explanations. Body content uses Obsidian's Markdown renderer. Beyond-CodeTab adds live tabs and guarded edits through its OpenAPI. TikZJax support is experimental.

```markdown
# React %%id:react;pos:0,0%%

## Fundamentals %%side:left;fold:1%%

- JSX
- Hooks

# Vue %%pos:700,100%%
```

## Install from GitHub

The first release requires Obsidian **1.15.1 or later on desktop**. The ID is `oh-my-mindmap-studio`.

1. Download `main.js`, `manifest.json`, and `styles.css` from [GitHub Releases](https://github.com/volmodaoist/Oh-My-MindMapStudio/releases).
2. Put all three files in `.obsidian/plugins/oh-my-mindmap-studio/` inside your vault.
3. Reload Obsidian and enable **Oh-My-Mindmap-Studio** in Community plugins.

If you installed an earlier build **from this repository** under `mindmap-studio`, disable that build before enabling this one. To keep its plugin settings, copy `data.json` from its plugin directory to the new directory before enabling the new build. Reassign any Obsidian command hotkeys under the new plugin entry. Your existing Markdown files open directly in the new build.

Copy the [example folder](assets/examples/) into a vault to try sample notes and an XMind file.

## Data and network access

- Editing and saving notes use your local vault. **Fetch page titles for pasted links** is off by default. When enabled, it sends a request to the pasted URL to read its title.
- Rendering and export may fetch remote images and other remote assets referenced by the note. Optional integrations run in Obsidian and follow their own network behavior.
- PDF export uses a hidden Electron window and an HTML file in the system temporary directory. The export cleans up the temporary file after printing.

## Build from source

```sh
pnpm install
make check
make install vault="/path/to/your/vault"
```

`make install` backs up existing files in the plugin's installation directory. Reload Obsidian after installing.

For development, use `make dev`. Run `pnpm run verify:navigation` for the isolated Obsidian navigation regression. `pnpm run verify:plugins` also needs Beyond-CodeTab and TikZJax; set `MINDMAP_TEST_PLUGINS` to their plugins directory. Module and test navigation is in [.agents/index.md](.agents/index.md).

## Credits

Oh-My-Mindmap-Studio builds on [MindMap Studio](https://github.com/wintermosquito/Obsidian-Mindmap-Studio) and uses the editor engine from [gogoga Mind Map](https://github.com/JackWeiGogoga/gogoga-mindmap). The [MIT license](LICENSE) preserves the copyright notices for JackWei, Winter Mosquito and volmodaoist.

Topics: Obsidian plugin · Markdown mind map · local-first notes · PKM · knowledge management · XMind-style editor · wikilinks · offline editing.
