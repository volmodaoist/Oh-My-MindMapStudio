# Oh-My-Mindmap-Studio

[简体中文](README.zh-CN.md) · [Markdown data contract](docs/markdown-mindmap-standard.md) · [Module architecture](docs/module-architecture.md)

A local, high-performance mind map editor for Obsidian notes. Store maps in Markdown and work with multiple layouts, keyboard controls, wikilinks, body content, annotations, and relationship lines—with playful gesture shortcuts.

![Edit a mind map and its Markdown source side by side, with changes synced in both directions](assets/demos/01-markdown-sync.gif)

[More operation demos](assets/demos/README.md)

- Each level-one heading (H1) is a root topic—an independent center. One Markdown file can contain several trees. New maps use `.mindmap.md` and start with a single H1. Multiple views of the same file share the document, undo history, and save queue. External conflicts retain a draft that can be restored through undo.
- Ordinary Markdown can also open as a mind map. Edits to headings, lists, and body content are saved to the original file, while changes to map metadata, such as node layout and styling, last only for the current session. This gives an ordinary note a temporary mind map view.
- Open a folder as a mind map to browse its directory hierarchy. Hold Cmd on macOS, or Ctrl on Windows, and left-click a file node to open the corresponding note.
- Gesture shortcuts:
  - Left-drag pans by default; Cmd/Ctrl + left-drag selects an area.
  - Right-drag across nodes to collapse or expand branches. Crossing a branch targets that branch; crossing a leaf targets its direct parent.
    - If the target is expanded, collapse its entire subtree.
    - If the target is folded, expand it.
  - Cmd/Ctrl + right-drag deletes, with a Fruit Ninja–like feel 🥷. The glowing trail and hit feedback distinguish the actions. Release to apply, press Escape to cancel, and undo once to restore the whole batch.
- Toggle the minimap from the bottom toolbar. The native Outline pane on the right shows an editable tree outline and restores its original content when you leave the map.
- While editing a title, press Enter to move to the annotation below it, then Enter again to finish. Click an existing annotation to edit it in place. `%%note:"…"%%` saves the annotation and displays it directly beneath the node. Hover over a node with a native footnote reference (`[^id]`) to see the shared explanation. Body content is rendered by Obsidian.
- For external plugins such as Beyond-CodeTab and TikZJax, the OpenAPI provides live tabs and controlled editing.

```markdown
# React technology stack %%id:react;pos:0,0%%

## Fundamentals %%side:left;fold:1%%

- JSX
- Hooks

# Vue technology stack %%pos:700,100%%
```

## Visual guide

### One Markdown file, several independent trees

![A Markdown file with React and Vue H1 headings becomes two independent trees on one canvas; all views share one document, undo history, and save queue](assets/demos/readme-markdown-forest.svg)

### Connect topics across branches and trees

Relationship lines can connect topics in different branches or H1 trees within the same file. The source node's `rel` refers to the target node's persistent `id`; `.mindmap.md` saves these relationships alongside the content.

![A Design topic in the Project tree connects to a Ship topic in the Release tree, with the relationship and target ID stored in Markdown](assets/demos/readme-cross-tree-relations.svg)

<details>
<summary>Watch annotations, boundaries, summaries, and relationships in action</summary>

![Add a visible annotation, group tasks with a boundary and summary, and draw a relationship in a mind map](assets/demos/09-annotations-and-relationships.gif)

</details>

### Move the toolbar out of your way

![Drag the main toolbar to the top, bottom, left, or right of the canvas; release to dock at the nearest edge, or press Escape to cancel](assets/demos/readme-toolbar-docking.svg)

## Install from GitHub

Supports **Obsidian 1.15.1 and later on desktop**. The plugin ID is `oh-my-mindmap-studio`; you can search for it directly in Obsidian's Community plugins store.

## Build from source

If you are a developer and want to modify the project before installing it, use:

```sh
pnpm install
make check
make install vault="/your/vault/dir"
```

- `make install` backs up existing files in the installation directory. Reload Obsidian after installing.
- `make dev` watches source and stylesheet changes. The [development script guide](scripts/README.md) lists build, installation, and feature-specific checks in a real Obsidian instance. The [development index](.agents/index.md) lists modules and their tests.

## Project origins

Oh-My-Mindmap-Studio builds on [MindMap Studio](https://github.com/wintermosquito/Obsidian-Mindmap-Studio), combines the style and appearance of [gogoga Mind Map](https://github.com/JackWeiGogoga/gogoga-mindmap) with the author's own touches, and preserves the copyright notices for all contributors, including JackWei, Winter Mosquito, and volmodaoist, in the [MIT license](LICENSE).

Keywords: Obsidian plugin · Markdown mind maps · local-first · bidirectional links · knowledge management · PKM · XMind-style · offline editing.
