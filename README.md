# Oh-My-Mindmap-Studio

[简体中文](README.zh-CN.md) · [Markdown contract](docs/markdown-mindmap-standard.md) · [Development plan](docs/plans/gogoga-foundation.md)

A local-first mind map editor for Obsidian. Edit Markdown directly on the canvas, with XMind-style layouts, keyboard editing, links, body content, annotations and relationship lines.

This development branch adopts the UI and interaction engine of [gogoga Mind Map](https://github.com/JackWeiGogoga/gogoga-mindmap), then adds source-preserving document sessions and an H1 forest model. It is under development; the upstream community-plugin listing distributes gogoga, not this fork.

![Edit a mind map and its Markdown source side by side with changes synced in both directions](assets/demos/01-markdown-sync.gif)

[More demos](assets/demos/README.md)

- Each `# H1` is an independent tree. Several trees can share one Markdown file; the filename never controls their titles.
- New maps use `.mindmap.md` and start with one H1. Ordinary Markdown can open temporarily as a map without adding properties. Actual edits save to its original body.
- Left drag pans by default; Cmd/Ctrl-left drag selects. Right drag targets a branch or the direct parent of a crossed leaf: collapse an expanded subtree, or open only its folded root; Cmd/Ctrl-right drag deletes them. A glowing trail previews targets, release commits the batch, Escape cancels, and one undo restores it.
- Left/right branches, folding and root positions live in Markdown directives. Canvas viewport and minimap visibility stay on the device.
- Multiple views share one document, undo timeline and save queue. External conflicts retain an undoable draft.
- The bottom toolbar toggles the minimap. The right sidebar uses the native Outline area for the editable tree outline and restores it on leaving the map.
- While editing a title, Enter moves to its annotation; Enter again finishes. Click an existing annotation to edit it in place. Explicit annotations (`%%note:"…"%%`) stay visible beneath the title. Native footnote references (`[^id]`) show shared explanations on node hover; numbers do not navigate. Body content uses Obsidian Markdown rendering. Beyond-CodeTab uses its OpenAPI for live tabs and guarded edits; TikZJax renders SVG when installed.

```markdown
# React %%id:react;pos:0,0%%

## Fundamentals %%side:left;fold:1%%

- JSX
- Hooks

# Vue %%pos:700,100%%
```

Install a local build:

```sh
pnpm install
make check
make install vault="/path/to/your/vault"
```

Reload Obsidian, then enable **Oh-My-Mindmap-Studio** in Community plugins. Its installation directory is `.obsidian/plugins/mindmap-studio`; the three runtime files are `main.js`, `manifest.json` and `styles.css`. Installation backs up previous files and keeps plugin settings intact.

Copy the [example folder](assets/examples/) into a vault to try sample notes and an XMind file.

For development, use `make dev`. Run `pnpm run verify:navigation` for the isolated Obsidian navigation regression. `pnpm run verify:plugins` also needs Beyond-CodeTab and TikZJax; set `MINDMAP_TEST_PLUGINS` to their plugins directory. Module and test navigation is in [.agents/index.md](.agents/index.md).

The code retains the MIT copyright notices and Git history of JackWei, Winter Mosquito and volmodaoist. Older upstream release notes describe gogoga releases; current semantics are defined by the [Markdown contract](docs/markdown-mindmap-standard.md).

Topics: Obsidian plugin · Markdown mind map · local-first notes · PKM · knowledge management · XMind-style editor · wikilinks · offline editing.
