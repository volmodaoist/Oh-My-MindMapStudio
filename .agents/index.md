# 开发索引

- [改造路线](../docs/plans/gogoga-foundation.md)：数据、场景、性能和已有能力的接入顺序。
- [性能说明](../docs/plans/performance.md)：5000 节点实测、复杂度估算和适用边界。
- [Markdown 契约](../docs/markdown-mindmap-standard.md)：H1、原文来源与指令字段。
- 历史设计稿（重构前，不作为当前标准）：
  - [编辑器设计](../docs/plans/mindmap-editor-redesign.md)
  - [H1 多树方案](../docs/plans/h1-forest.md)
- `@/` 表示项目根；跨目录模块使用别名，同目录保留 `./`。
- 运行时画布投影归 engine；持久文档归 domain/document。
- `index.ts` 暴露稳定能力；依赖宿主的视图、弹窗和注册函数使用明确入口，避免纯逻辑导入宿主组件。
- 同步的第三方表格内部保留原始相对路径；同步脚本为共享文件转换项目入口。

## 代码结构索引

- `src/`
  - `core/`
    - `concurrency/`
      - [index.ts](../src/core/concurrency/index.ts)
      - [serial.ts](../src/core/concurrency/serial.ts)
    - `content/`
      - [index.ts](../src/core/content/index.ts)
      - [text-change.ts](../src/core/content/text-change.ts)
    - `history/`
      - [history.ts](../src/core/history/history.ts)
      - [index.ts](../src/core/history/index.ts)
    - `i18n/`
      - [i18n.ts](../src/core/i18n/i18n.ts)
      - [index.ts](../src/core/i18n/index.ts)
  - `domain/`
    - `content/`
      - [format-apply.ts](../src/domain/content/format-apply.ts)
      - [format.ts](../src/domain/content/format.ts)
      - [icon-value.ts](../src/domain/content/icon-value.ts)
      - [index.ts](../src/domain/content/index.ts)
      - [live-preview.ts](../src/domain/content/live-preview.ts)
      - [markers.ts](../src/domain/content/markers.ts)
      - [node-colors.ts](../src/domain/content/node-colors.ts)
      - [node-links.ts](../src/domain/content/node-links.ts)
      - [note-filter.ts](../src/domain/content/note-filter.ts)
      - [note-lines.ts](../src/domain/content/note-lines.ts)
      - [paste-link.ts](../src/domain/content/paste-link.ts)
      - [plain-text.ts](../src/domain/content/plain-text.ts)
      - [split.ts](../src/domain/content/split.ts)
      - [tokens.ts](../src/domain/content/tokens.ts)
    - `document/`
      - [identity.ts](../src/domain/document/identity.ts)
      - [index.ts](../src/domain/document/index.ts)
      - [model.ts](../src/domain/document/model.ts)
      - [source.ts](../src/domain/document/source.ts)
    - `review/`
      - [deck.ts](../src/domain/review/deck.ts)
      - [index.ts](../src/domain/review/index.ts)
      - [schedule.ts](../src/domain/review/schedule.ts)
      - [session.ts](../src/domain/review/session.ts)
  - `engine/`
    - `content/`
      - [index.ts](../src/engine/content/index.ts)
      - [task-progress.ts](../src/engine/content/task-progress.ts)
    - `layout/`
      - [forest-layout.ts](../src/engine/layout/forest-layout.ts)
      - [index.ts](../src/engine/layout/index.ts)
      - [layout.ts](../src/engine/layout/layout.ts)
    - `nodes/`
      - [canvas-model.ts](../src/engine/nodes/canvas-model.ts)
      - [forest.ts](../src/engine/nodes/forest.ts)
      - [index.ts](../src/engine/nodes/index.ts)
      - [selection.ts](../src/engine/nodes/selection.ts)
      - [split-links.ts](../src/engine/nodes/split-links.ts)
  - `features/`
    - `canvas/`
      - [canvas.ts](../src/features/canvas/canvas.ts)
      - [content-source.ts](../src/features/canvas/content-source.ts)
      - [index.ts](../src/features/canvas/index.ts)
      - `input/`
        - [drag-mode.ts](../src/features/canvas/input/drag-mode.ts)
        - [index.ts](../src/features/canvas/input/index.ts)
        - [stroke-gesture.ts](../src/features/canvas/input/stroke-gesture.ts)
        - [stroke.ts](../src/features/canvas/input/stroke.ts)
      - [view-center.ts](../src/features/canvas/view-center.ts)
    - `commands/`
      - [commands.ts](../src/features/commands/commands.ts)
      - [ids.ts](../src/features/commands/ids.ts)
      - [index.ts](../src/features/commands/index.ts)
    - `creation/`
      - [document.ts](../src/features/creation/document.ts)
      - [index.ts](../src/features/creation/index.ts)
    - `embed/`
      - [embed.ts](../src/features/embed/embed.ts)
      - [index.ts](../src/features/embed/index.ts)
    - `export/`
      - [export.ts](../src/features/export/export.ts)
      - [index.ts](../src/features/export/index.ts)
    - `guide/`
      - [guide.ts](../src/features/guide/guide.ts)
      - [index.ts](../src/features/guide/index.ts)
    - `pdf-excerpt/`
      - [index.ts](../src/features/pdf-excerpt/index.ts)
      - [pdf-excerpt.ts](../src/features/pdf-excerpt/pdf-excerpt.ts)
    - `review/`
      - [index.ts](../src/features/review/index.ts)
      - [mindmap-cards.ts](../src/features/review/mindmap-cards.ts)
      - [service.ts](../src/features/review/service.ts)
      - [view.ts](../src/features/review/view.ts)
    - `settings/`
      - [index.ts](../src/features/settings/index.ts)
      - [settings.ts](../src/features/settings/settings.ts)
    - `table/`
      - [index.ts](../src/features/table/index.ts)
      - [node-table.ts](../src/features/table/node-table.ts)
    - `view/`
      - [index.ts](../src/features/view/index.ts)
      - [view.ts](../src/features/view/view.ts)
    - `xmind/`
      - [index.ts](../src/features/xmind/index.ts)
      - [xmind-view.ts](../src/features/xmind/xmind-view.ts)
      - [xmind.ts](../src/features/xmind/xmind.ts)
  - [main.ts](../src/main.ts)
  - `markdown/`
    - `blocks/`
      - [codeblock.ts](../src/markdown/blocks/codeblock.ts)
      - [fenced-blocks.ts](../src/markdown/blocks/fenced-blocks.ts)
      - [index.ts](../src/markdown/blocks/index.ts)
    - `clipboard/`
      - [clipboard.ts](../src/markdown/clipboard/clipboard.ts)
    - [index.ts](../src/markdown/index.ts)
    - `mapping/`
      - [footnotes.ts](../src/markdown/mapping/footnotes.ts)
      - [index.ts](../src/markdown/mapping/index.ts)
      - [lines.ts](../src/markdown/mapping/lines.ts)
    - `merge/`
      - [index.ts](../src/markdown/merge/index.ts)
      - [merge.ts](../src/markdown/merge/merge.ts)
    - `parse/`
      - [document-parse.ts](../src/markdown/parse/document-parse.ts)
      - [md-parse.ts](../src/markdown/parse/md-parse.ts)
      - [options.ts](../src/markdown/parse/options.ts)
      - [source-record.ts](../src/markdown/parse/source-record.ts)
    - `projection/`
      - [document-projection.ts](../src/markdown/projection/document-projection.ts)
      - [index.ts](../src/markdown/projection/index.ts)
    - `serialize/`
      - [document-serialize.ts](../src/markdown/serialize/document-serialize.ts)
      - [md-serialize.ts](../src/markdown/serialize/md-serialize.ts)
    - `structure/`
      - [structure.ts](../src/markdown/structure/structure.ts)
    - `syntax/`
      - [attributes-write.ts](../src/markdown/syntax/attributes-write.ts)
      - [fence.ts](../src/markdown/syntax/fence.ts)
      - [footnotes.ts](../src/markdown/syntax/footnotes.ts)
      - [frontmatter.ts](../src/markdown/syntax/frontmatter.ts)
      - [index.ts](../src/markdown/syntax/index.ts)
      - [markers.ts](../src/markdown/syntax/markers.ts)
      - [node-attributes.ts](../src/markdown/syntax/node-attributes.ts)
      - [node-source.ts](../src/markdown/syntax/node-source.ts)
      - [notes.ts](../src/markdown/syntax/notes.ts)
      - [scalars.ts](../src/markdown/syntax/scalars.ts)
      - [tokens.ts](../src/markdown/syntax/tokens.ts)
      - [whitespace.ts](../src/markdown/syntax/whitespace.ts)
  - [markdown-text.d.ts](../src/markdown-text.d.ts)
  - `platform/`
    - `files/`
      - [attachment-cleanup.ts](../src/platform/files/attachment-cleanup.ts)
      - [daily-note.ts](../src/platform/files/daily-note.ts)
      - [index.ts](../src/platform/files/index.ts)
    - `rendering/`
      - [content-renderer.ts](../src/platform/rendering/content-renderer.ts)
      - [index.ts](../src/platform/rendering/index.ts)
      - [model.ts](../src/platform/rendering/model.ts)
      - `plugins/`
        - [code-tab-api.d.ts](../src/platform/rendering/plugins/code-tab-api.d.ts)
        - [code-tab.ts](../src/platform/rendering/plugins/code-tab.ts)
        - [index.ts](../src/platform/rendering/plugins/index.ts)
    - `state/`
      - [index.ts](../src/platform/state/index.ts)
      - [state.ts](../src/platform/state/state.ts)
    - `workspace/`
      - [editor-document-sync.ts](../src/platform/workspace/editor-document-sync.ts)
      - [index.ts](../src/platform/workspace/index.ts)
      - [nn-menus.ts](../src/platform/workspace/nn-menus.ts)
      - [outline-sidebar.ts](../src/platform/workspace/outline-sidebar.ts)
  - `services/`
    - `document/`
      - [index.ts](../src/services/document/index.ts)
      - [registry.ts](../src/services/document/registry.ts)
      - [session.ts](../src/services/document/session.ts)
    - `review/`
      - [index.ts](../src/services/review/index.ts)
      - [store.ts](../src/services/review/store.ts)
  - `table/`
    - `core/`
      - [clipboard.ts](../src/table/core/clipboard.ts)
      - [cm-format.ts](../src/table/core/cm-format.ts)
      - [color-palette.ts](../src/table/core/color-palette.ts)
      - [coltype.ts](../src/table/core/coltype.ts)
      - [diff.ts](../src/table/core/diff.ts)
      - [fill.ts](../src/table/core/fill.ts)
      - [find.ts](../src/table/core/find.ts)
      - [format-apply.ts](../src/table/core/format-apply.ts)
      - [format.ts](../src/table/core/format.ts)
      - [formula.ts](../src/table/core/formula.ts)
      - [indent.ts](../src/table/core/indent.ts)
      - [live-preview.ts](../src/table/core/live-preview.ts)
      - [ops.ts](../src/table/core/ops.ts)
      - [secret-box.ts](../src/table/core/secret-box.ts)
      - [secret.ts](../src/table/core/secret.ts)
      - [table.ts](../src/table/core/table.ts)
      - [text-table.ts](../src/table/core/text-table.ts)
      - [tokens.ts](../src/table/core/tokens.ts)
    - `editor/`
      - [cell-input.ts](../src/table/editor/cell-input.ts)
      - [editor.ts](../src/table/editor/editor.ts)
      - [i18n.ts](../src/table/editor/i18n.ts)
  - `ui/`
    - `annotations/`
      - [editor.ts](../src/ui/annotations/editor.ts)
      - [index.ts](../src/ui/annotations/index.ts)
    - `common/`
      - [block-editor.ts](../src/ui/common/block-editor.ts)
      - [color-label.ts](../src/ui/common/color-label.ts)
      - [color-palette.ts](../src/ui/common/color-palette.ts)
      - [confirm.ts](../src/ui/common/confirm.ts)
      - [format-bar.ts](../src/ui/common/format-bar.ts)
      - [hover-preview.ts](../src/ui/common/hover-preview.ts)
      - [icon-picker.ts](../src/ui/common/icon-picker.ts)
      - [icon.ts](../src/ui/common/icon.ts)
      - [index.ts](../src/ui/common/index.ts)
      - [marker-groups.ts](../src/ui/common/marker-groups.ts)
      - [register-icons.ts](../src/ui/common/register-icons.ts)
      - [selection.ts](../src/ui/common/selection.ts)
      - [text-style.ts](../src/ui/common/text-style.ts)
    - `markdown-editor/`
      - [index.ts](../src/ui/markdown-editor/index.ts)
      - [note-colors-core.ts](../src/ui/markdown-editor/note-colors-core.ts)
      - [note-colors.ts](../src/ui/markdown-editor/note-colors.ts)
      - [note-format-bar.ts](../src/ui/markdown-editor/note-format-bar.ts)
      - [note-format-core.ts](../src/ui/markdown-editor/note-format-core.ts)
      - [note-markers-core.ts](../src/ui/markdown-editor/note-markers-core.ts)
      - [note-markers.ts](../src/ui/markdown-editor/note-markers.ts)
      - [note-tags.ts](../src/ui/markdown-editor/note-tags.ts)
      - [property-icon.ts](../src/ui/markdown-editor/property-icon.ts)
      - [scroll-inside.ts](../src/ui/markdown-editor/scroll-inside.ts)
    - `minimap/`
      - [geometry.ts](../src/ui/minimap/geometry.ts)
      - [index.ts](../src/ui/minimap/index.ts)
      - [minimap.ts](../src/ui/minimap/minimap.ts)
    - `node-editor/`
      - [cm-format.ts](../src/ui/node-editor/cm-format.ts)
      - [index.ts](../src/ui/node-editor/index.ts)
      - [inline-editor.ts](../src/ui/node-editor/inline-editor.ts)
      - [node-editor.ts](../src/ui/node-editor/node-editor.ts)
    - `note-editor/`
      - [index.ts](../src/ui/note-editor/index.ts)
      - [live-note-editor.ts](../src/ui/note-editor/live-note-editor.ts)
      - [note-picker.ts](../src/ui/note-editor/note-picker.ts)
      - [note-spot.ts](../src/ui/note-editor/note-spot.ts)
    - `outline/`
      - [index.ts](../src/ui/outline/index.ts)
      - [outline.ts](../src/ui/outline/outline.ts)
    - `rendering/`
      - [index.ts](../src/ui/rendering/index.ts)
      - [inline.ts](../src/ui/rendering/inline.ts)
    - `stroke/`
      - [index.ts](../src/ui/stroke/index.ts)
      - [path.ts](../src/ui/stroke/path.ts)
      - [trail.ts](../src/ui/stroke/trail.ts)
    - `themes/`
      - [custom-theme-modal.ts](../src/ui/themes/custom-theme-modal.ts)
      - [custom-theme.ts](../src/ui/themes/custom-theme.ts)
      - [index.ts](../src/ui/themes/index.ts)
      - [theme.ts](../src/ui/themes/theme.ts)
    - `toolbar/`
      - [bar-layout.ts](../src/ui/toolbar/bar-layout.ts)
      - [index.ts](../src/ui/toolbar/index.ts)
      - [tool-icons.ts](../src/ui/toolbar/tool-icons.ts)

- `tests/`
  - `contracts/`
    - [changelog.test.ts](../tests/contracts/changelog.test.ts)
    - [format-code.test.ts](../tests/contracts/format-code.test.ts)
    - [module-layout.test.ts](../tests/contracts/module-layout.test.ts)
  - `core/`
    - `content/`
      - [text-change.test.ts](../tests/core/content/text-change.test.ts)
  - `domain/`
    - `content/`
      - [clear-format.test.ts](../tests/domain/content/clear-format.test.ts)
      - [format-breaks.test.ts](../tests/domain/content/format-breaks.test.ts)
      - [format.test.ts](../tests/domain/content/format.test.ts)
      - [live-preview.test.ts](../tests/domain/content/live-preview.test.ts)
      - [note-filter.test.ts](../tests/domain/content/note-filter.test.ts)
      - [note-format.test.ts](../tests/domain/content/note-format.test.ts)
      - [paste-link.test.ts](../tests/domain/content/paste-link.test.ts)
      - [split-wiki.test.ts](../tests/domain/content/split-wiki.test.ts)
      - [split.test.ts](../tests/domain/content/split.test.ts)
    - `document/`
      - [source.test.ts](../tests/domain/document/source.test.ts)
    - `review/`
      - [review-core.test.ts](../tests/domain/review/review-core.test.ts)
  - `engine/`
    - `content/`
      - [task-progress.test.ts](../tests/engine/content/task-progress.test.ts)
    - `layout/`
      - [fishbone.test.ts](../tests/engine/layout/fishbone.test.ts)
      - [forest-layout.test.ts](../tests/engine/layout/forest-layout.test.ts)
      - [layout-golden.test.ts](../tests/engine/layout/layout-golden.test.ts)
      - [layout.test.ts](../tests/engine/layout/layout.test.ts)
      - [notes-layout.test.ts](../tests/engine/layout/notes-layout.test.ts)
      - [relation.test.ts](../tests/engine/layout/relation.test.ts)
      - [spacing.test.ts](../tests/engine/layout/spacing.test.ts)
      - [summary-topic-layout.test.ts](../tests/engine/layout/summary-topic-layout.test.ts)
      - [timeline.test.ts](../tests/engine/layout/timeline.test.ts)
    - `nodes/`
      - [adopt.test.ts](../tests/engine/nodes/adopt.test.ts)
      - [copy.test.ts](../tests/engine/nodes/copy.test.ts)
      - [heading-move.test.ts](../tests/engine/nodes/heading-move.test.ts)
      - [hidden.test.ts](../tests/engine/nodes/hidden.test.ts)
      - [move-stress.test.ts](../tests/engine/nodes/move-stress.test.ts)
      - [numbering.test.ts](../tests/engine/nodes/numbering.test.ts)
      - [root-sibling.test.ts](../tests/engine/nodes/root-sibling.test.ts)
      - [selection.test.ts](../tests/engine/nodes/selection.test.ts)
      - [split-links.test.ts](../tests/engine/nodes/split-links.test.ts)
      - [summary-topic.test.ts](../tests/engine/nodes/summary-topic.test.ts)
  - `features/`
    - `canvas/`
      - [content-source.test.ts](../tests/features/canvas/content-source.test.ts)
      - `input/`
        - [drag-mode.test.ts](../tests/features/canvas/input/drag-mode.test.ts)
        - [stroke-gesture.test.ts](../tests/features/canvas/input/stroke-gesture.test.ts)
        - [stroke.test.ts](../tests/features/canvas/input/stroke.test.ts)
      - [pdf.test.ts](../tests/features/canvas/pdf.test.ts)
      - [search-match.test.ts](../tests/features/canvas/search-match.test.ts)
      - [view-center.test.ts](../tests/features/canvas/view-center.test.ts)
    - `creation/`
      - [document.test.ts](../tests/features/creation/document.test.ts)
    - `guide/`
      - [skill.test.ts](../tests/features/guide/skill.test.ts)
    - `review/`
      - [review-cards.test.ts](../tests/features/review/review-cards.test.ts)
    - `table/`
      - [node-table.test.ts](../tests/features/table/node-table.test.ts)
      - [note-blank.test.ts](../tests/features/table/note-blank.test.ts)
    - `xmind/`
      - [xmind.test.ts](../tests/features/xmind/xmind.test.ts)
  - `fixtures/`
    - [layout-golden.json](../tests/fixtures/layout-golden.json)
  - `markdown/`
    - `blocks/`
      - [codeblock.test.ts](../tests/markdown/blocks/codeblock.test.ts)
      - [fenced-blocks.test.ts](../tests/markdown/blocks/fenced-blocks.test.ts)
    - `mapping/`
      - [foldplan.test.ts](../tests/markdown/mapping/foldplan.test.ts)
      - [footnotes.test.ts](../tests/markdown/mapping/footnotes.test.ts)
    - `merge/`
      - [merge.test.ts](../tests/markdown/merge/merge.test.ts)
    - `parse/`
      - [body-annotation.test.ts](../tests/markdown/parse/body-annotation.test.ts)
      - [edge-spaces.test.ts](../tests/markdown/parse/edge-spaces.test.ts)
      - [h1-forest.test.ts](../tests/markdown/parse/h1-forest.test.ts)
      - [inline-directives.test.ts](../tests/markdown/parse/inline-directives.test.ts)
      - [markdown.test.ts](../tests/markdown/parse/markdown.test.ts)
      - [mixed.test.ts](../tests/markdown/parse/mixed.test.ts)
      - [outliner-gap.test.ts](../tests/markdown/parse/outliner-gap.test.ts)
      - [semantic.test.ts](../tests/markdown/parse/semantic.test.ts)
    - `projection/`
      - [document-projection.test.ts](../tests/markdown/projection/document-projection.test.ts)
    - `syntax/`
      - [fence.test.ts](../tests/markdown/syntax/fence.test.ts)
      - [footnotes.test.ts](../tests/markdown/syntax/footnotes.test.ts)
      - [node-attributes.test.ts](../tests/markdown/syntax/node-attributes.test.ts)
      - [quote-notes.test.ts](../tests/markdown/syntax/quote-notes.test.ts)
  - `platform/`
    - `files/`
      - [attachment-cleanup.test.ts](../tests/platform/files/attachment-cleanup.test.ts)
    - `rendering/`
      - `plugins/`
        - [code-tab.test.ts](../tests/platform/rendering/plugins/code-tab.test.ts)
    - `state/`
      - [state.test.ts](../tests/platform/state/state.test.ts)
  - `services/`
    - `document/`
      - [registry.test.ts](../tests/services/document/registry.test.ts)
      - [session.test.ts](../tests/services/document/session.test.ts)
    - `review/`
      - [store.test.ts](../tests/services/review/store.test.ts)
  - `table/`
    - [table-sync.test.ts](../tests/table/table-sync.test.ts)
  - `ui/`
    - `common/`
      - [selection.test.ts](../tests/ui/common/selection.test.ts)
    - `markdown-editor/`
      - [note-colors.test.ts](../tests/ui/markdown-editor/note-colors.test.ts)
      - [note-format-bar.test.ts](../tests/ui/markdown-editor/note-format-bar.test.ts)
      - [note-markers.test.ts](../tests/ui/markdown-editor/note-markers.test.ts)
    - `minimap/`
      - [geometry.test.ts](../tests/ui/minimap/geometry.test.ts)
    - `note-editor/`
      - [note-spot.test.ts](../tests/ui/note-editor/note-spot.test.ts)
    - `rendering/`
      - [inline.test.ts](../tests/ui/rendering/inline.test.ts)
    - `stroke/`
      - [path.test.ts](../tests/ui/stroke/path.test.ts)
    - `themes/`
      - [custom-theme.test.ts](../tests/ui/themes/custom-theme.test.ts)
    - `toolbar/`
      - [bar-layout.test.ts](../tests/ui/toolbar/bar-layout.test.ts)

## 文件规模与导入豁免

- 超限项为上游导入存量，按职责分期收敛；新增源文件不超过 300 行。
- 索引由 `node scripts/reindex.mjs` 更新，`--check` 核对实际清单和行数。

| 文件 | 行数 | 原因 |
|---|---:|---|
| `src/core/i18n/i18n.ts` | 2153 | 上游导入存量；分期收敛 |
| `src/domain/content/format.ts` | 524 | 上游导入存量；分期收敛 |
| `src/domain/content/live-preview.ts` | 339 | 上游导入存量；分期收敛 |
| `src/domain/review/session.ts` | 353 | 上游导入存量；分期收敛 |
| `src/engine/layout/layout.ts` | 2312 | 上游导入存量；分期收敛 |
| `src/engine/nodes/canvas-model.ts` | 1264 | 上游导入存量；分期收敛 |
| `src/features/canvas/canvas.ts` | 15584 | 上游导入存量；分期收敛 |
| `src/features/embed/embed.ts` | 362 | 上游导入存量；分期收敛 |
| `src/features/export/export.ts` | 440 | 上游导入存量；分期收敛 |
| `src/features/review/service.ts` | 336 | 上游导入存量；分期收敛 |
| `src/features/review/view.ts` | 824 | 上游导入存量；分期收敛 |
| `src/features/settings/settings.ts` | 2092 | 上游导入存量；分期收敛 |
| `src/features/view/view.ts` | 1340 | 上游导入存量；分期收敛 |
| `src/features/xmind/xmind.ts` | 861 | 上游导入存量；分期收敛 |
| `src/main.ts` | 4341 | 上游导入存量；分期收敛 |
| `src/markdown/merge/merge.ts` | 455 | 上游导入存量；分期收敛 |
| `src/markdown/parse/md-parse.ts` | 411 | 上游导入存量；分期收敛 |
| `src/platform/rendering/content-renderer.ts` | 365 | 上游导入存量；分期收敛 |
| `src/platform/state/state.ts` | 353 | 上游导入存量；分期收敛 |
| `src/table/core/color-palette.ts` | 398 | 上游导入存量；分期收敛 |
| `src/table/core/format.ts` | 524 | 上游导入存量；分期收敛 |
| `src/table/core/live-preview.ts` | 339 | 上游导入存量；分期收敛 |
| `src/table/core/ops.ts` | 1304 | 上游导入存量；分期收敛 |
| `src/table/core/table.ts` | 479 | 上游导入存量；分期收敛 |
| `src/table/editor/cell-input.ts` | 401 | 上游导入存量；分期收敛 |
| `src/table/editor/editor.ts` | 4900 | 上游导入存量；分期收敛 |
| `src/table/editor/i18n.ts` | 521 | 上游导入存量；分期收敛 |
| `src/ui/common/color-palette.ts` | 398 | 上游导入存量；分期收敛 |
| `src/ui/markdown-editor/note-tags.ts` | 346 | 上游导入存量；分期收敛 |
| `src/ui/node-editor/inline-editor.ts` | 334 | 上游导入存量；分期收敛 |
| `src/ui/outline/outline.ts` | 436 | 上游导入存量；分期收敛 |
| `src/ui/rendering/inline.ts` | 675 | 上游导入存量；分期收敛 |
| `src/ui/themes/custom-theme-modal.ts` | 546 | 上游导入存量；分期收敛 |
