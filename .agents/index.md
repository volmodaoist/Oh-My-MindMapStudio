# 开发索引

- [改造路线](../docs/plans/gogoga-foundation.md)：数据、场景、性能和已有能力的接入顺序。
- [Markdown 契约](../docs/markdown-mindmap-standard.md)：H1、原文来源与指令字段。
- `@/` 表示项目根；跨目录模块使用别名，同目录保留 `./`。
- 运行时画布投影归 engine；持久文档归 domain/document。

## 代码结构索引

- `src/`
  - [attachment-cleanup.ts](../src/attachment-cleanup.ts)
  - [bar-layout.ts](../src/bar-layout.ts)
  - [block-editor.ts](../src/block-editor.ts)
  - [canvas.ts](../src/canvas.ts)
  - [cm-format.ts](../src/cm-format.ts)
  - [codeblock.ts](../src/codeblock.ts)
  - [color-palette.ts](../src/color-palette.ts)
  - [confirm.ts](../src/confirm.ts)
  - [custom-theme-modal.ts](../src/custom-theme-modal.ts)
  - [custom-theme.ts](../src/custom-theme.ts)
  - [daily-note.ts](../src/daily-note.ts)
  - `domain/`
    - `content/`
      - [node-colors.ts](../src/domain/content/node-colors.ts)
      - [plain-text.ts](../src/domain/content/plain-text.ts)
    - `document/`
      - [index.ts](../src/domain/document/index.ts)
      - [model.ts](../src/domain/document/model.ts)
      - [source.ts](../src/domain/document/source.ts)
  - [embed.ts](../src/embed.ts)
  - `engine/`
    - `layout/`
      - [forest-layout.ts](../src/engine/layout/forest-layout.ts)
      - [index.ts](../src/engine/layout/index.ts)
    - `nodes/`
      - [canvas-model.ts](../src/engine/nodes/canvas-model.ts)
      - [document-projection.ts](../src/engine/nodes/document-projection.ts)
      - [forest.ts](../src/engine/nodes/forest.ts)
      - [index.ts](../src/engine/nodes/index.ts)
  - [export.ts](../src/export.ts)
  - [fence.ts](../src/fence.ts)
  - [format-apply.ts](../src/format-apply.ts)
  - [format-bar.ts](../src/format-bar.ts)
  - [format.ts](../src/format.ts)
  - [guide.ts](../src/guide.ts)
  - [history.ts](../src/history.ts)
  - [i18n.ts](../src/i18n.ts)
  - [icon-picker.ts](../src/icon-picker.ts)
  - [icon-value.ts](../src/icon-value.ts)
  - [icon.ts](../src/icon.ts)
  - [inline-editor.ts](../src/inline-editor.ts)
  - [inline.ts](../src/inline.ts)
  - [layout.ts](../src/layout.ts)
  - [live-note-editor.ts](../src/live-note-editor.ts)
  - [live-preview.ts](../src/live-preview.ts)
  - [main.ts](../src/main.ts)
  - `markdown/`
    - `clipboard/`
      - [clipboard.ts](../src/markdown/clipboard/clipboard.ts)
    - [index.ts](../src/markdown/index.ts)
    - `mapping/`
      - [lines.ts](../src/markdown/mapping/lines.ts)
    - `parse/`
      - [document-parse.ts](../src/markdown/parse/document-parse.ts)
      - [md-parse.ts](../src/markdown/parse/md-parse.ts)
      - [options.ts](../src/markdown/parse/options.ts)
      - [source-record.ts](../src/markdown/parse/source-record.ts)
    - `serialize/`
      - [document-serialize.ts](../src/markdown/serialize/document-serialize.ts)
      - [md-serialize.ts](../src/markdown/serialize/md-serialize.ts)
    - `structure/`
      - [structure.ts](../src/markdown/structure/structure.ts)
    - `syntax/`
      - [attributes-write.ts](../src/markdown/syntax/attributes-write.ts)
      - [frontmatter.ts](../src/markdown/syntax/frontmatter.ts)
      - [markers.ts](../src/markdown/syntax/markers.ts)
      - [node-attributes.ts](../src/markdown/syntax/node-attributes.ts)
      - [node-source.ts](../src/markdown/syntax/node-source.ts)
      - [notes.ts](../src/markdown/syntax/notes.ts)
      - [scalars.ts](../src/markdown/syntax/scalars.ts)
      - [tokens.ts](../src/markdown/syntax/tokens.ts)
      - [whitespace.ts](../src/markdown/syntax/whitespace.ts)
  - [markdown-text.d.ts](../src/markdown-text.d.ts)
  - [merge.ts](../src/merge.ts)
  - [nn-menus.ts](../src/nn-menus.ts)
  - [node-table.ts](../src/node-table.ts)
  - [note-colors-core.ts](../src/note-colors-core.ts)
  - [note-colors.ts](../src/note-colors.ts)
  - [note-filter.ts](../src/note-filter.ts)
  - [note-format-bar.ts](../src/note-format-bar.ts)
  - [note-format-core.ts](../src/note-format-core.ts)
  - [note-lines.ts](../src/note-lines.ts)
  - [note-markers-core.ts](../src/note-markers-core.ts)
  - [note-markers.ts](../src/note-markers.ts)
  - [note-picker.ts](../src/note-picker.ts)
  - [note-spot.ts](../src/note-spot.ts)
  - [note-tags.ts](../src/note-tags.ts)
  - [outline.ts](../src/outline.ts)
  - [paste-link.ts](../src/paste-link.ts)
  - [pdf-excerpt.ts](../src/pdf-excerpt.ts)
  - [property-icon.ts](../src/property-icon.ts)
  - `review/`
    - `core/`
      - [schedule.ts](../src/review/core/schedule.ts)
      - [session.ts](../src/review/core/session.ts)
      - [store.ts](../src/review/core/store.ts)
    - [mindmap-cards.ts](../src/review/mindmap-cards.ts)
    - [service.ts](../src/review/service.ts)
    - [view.ts](../src/review/view.ts)
  - [scroll-inside.ts](../src/scroll-inside.ts)
  - [settings.ts](../src/settings.ts)
  - [split.ts](../src/split.ts)
  - [state.ts](../src/state.ts)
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
  - [task-progress.ts](../src/task-progress.ts)
  - [theme.ts](../src/theme.ts)
  - [tokens.ts](../src/tokens.ts)
  - [view.ts](../src/view.ts)
  - [xmind-view.ts](../src/xmind-view.ts)
  - [xmind.ts](../src/xmind.ts)

- `tests/`
  - [attachment-cleanup.test.ts](../tests/attachment-cleanup.test.ts)
  - [bar-layout.test.ts](../tests/bar-layout.test.ts)
  - [changelog.test.ts](../tests/changelog.test.ts)
  - [clear-format.test.ts](../tests/clear-format.test.ts)
  - [codeblock.test.ts](../tests/codeblock.test.ts)
  - `contracts/`
    - [module-layout.test.ts](../tests/contracts/module-layout.test.ts)
  - [custom-theme.test.ts](../tests/custom-theme.test.ts)
  - `domain/`
    - `document/`
      - [source.test.ts](../tests/domain/document/source.test.ts)
  - `engine/`
    - `layout/`
      - [forest-layout.test.ts](../tests/engine/layout/forest-layout.test.ts)
    - `nodes/`
      - [adopt.test.ts](../tests/engine/nodes/adopt.test.ts)
      - [copy.test.ts](../tests/engine/nodes/copy.test.ts)
      - [document-projection.test.ts](../tests/engine/nodes/document-projection.test.ts)
      - [heading-move.test.ts](../tests/engine/nodes/heading-move.test.ts)
      - [hidden.test.ts](../tests/engine/nodes/hidden.test.ts)
      - [move-stress.test.ts](../tests/engine/nodes/move-stress.test.ts)
      - [numbering.test.ts](../tests/engine/nodes/numbering.test.ts)
      - [root-sibling.test.ts](../tests/engine/nodes/root-sibling.test.ts)
      - [summary-topic.test.ts](../tests/engine/nodes/summary-topic.test.ts)
  - [fence.test.ts](../tests/fence.test.ts)
  - [fishbone.test.ts](../tests/fishbone.test.ts)
  - `fixtures/`
    - [layout-golden.json](../tests/fixtures/layout-golden.json)
  - [format-breaks.test.ts](../tests/format-breaks.test.ts)
  - [format.test.ts](../tests/format.test.ts)
  - [inline.test.ts](../tests/inline.test.ts)
  - [layout-golden.test.ts](../tests/layout-golden.test.ts)
  - [layout.test.ts](../tests/layout.test.ts)
  - [live-preview.test.ts](../tests/live-preview.test.ts)
  - `markdown/`
    - `mapping/`
      - [foldplan.test.ts](../tests/markdown/mapping/foldplan.test.ts)
    - `parse/`
      - [edge-spaces.test.ts](../tests/markdown/parse/edge-spaces.test.ts)
      - [h1-forest.test.ts](../tests/markdown/parse/h1-forest.test.ts)
      - [markdown.test.ts](../tests/markdown/parse/markdown.test.ts)
      - [marker-gap.test.ts](../tests/markdown/parse/marker-gap.test.ts)
      - [mixed.test.ts](../tests/markdown/parse/mixed.test.ts)
      - [outliner-gap.test.ts](../tests/markdown/parse/outliner-gap.test.ts)
      - [semantic.test.ts](../tests/markdown/parse/semantic.test.ts)
    - `syntax/`
      - [node-attributes.test.ts](../tests/markdown/syntax/node-attributes.test.ts)
      - [quote-notes.test.ts](../tests/markdown/syntax/quote-notes.test.ts)
  - [merge.test.ts](../tests/merge.test.ts)
  - [node-table.test.ts](../tests/node-table.test.ts)
  - [note-blank.test.ts](../tests/note-blank.test.ts)
  - [note-colors.test.ts](../tests/note-colors.test.ts)
  - [note-filter.test.ts](../tests/note-filter.test.ts)
  - [note-format-bar.test.ts](../tests/note-format-bar.test.ts)
  - [note-format.test.ts](../tests/note-format.test.ts)
  - [note-markers.test.ts](../tests/note-markers.test.ts)
  - [note-spot.test.ts](../tests/note-spot.test.ts)
  - [notes-layout.test.ts](../tests/notes-layout.test.ts)
  - [paste-link.test.ts](../tests/paste-link.test.ts)
  - [pdf.test.ts](../tests/pdf.test.ts)
  - [relation.test.ts](../tests/relation.test.ts)
  - [review-cards.test.ts](../tests/review-cards.test.ts)
  - [review-core.test.ts](../tests/review-core.test.ts)
  - [search-match.test.ts](../tests/search-match.test.ts)
  - [skill.test.ts](../tests/skill.test.ts)
  - [spacing.test.ts](../tests/spacing.test.ts)
  - [split.test.ts](../tests/split.test.ts)
  - [state.test.ts](../tests/state.test.ts)
  - [summary-topic-layout.test.ts](../tests/summary-topic-layout.test.ts)
  - [table-sync.test.ts](../tests/table-sync.test.ts)
  - [task-progress.test.ts](../tests/task-progress.test.ts)
  - [timeline.test.ts](../tests/timeline.test.ts)
  - [xmind.test.ts](../tests/xmind.test.ts)

## 文件规模与导入豁免

- 超限项为上游导入存量，按职责分期收敛；新增源文件不超过 300 行。
- 索引由 `node scripts/reindex.mjs` 更新，`--check` 核对实际清单和行数。

| 文件 | 行数 | 原因 |
|---|---:|---|
| `src/canvas.ts` | 11102 | 上游导入存量；分期收敛 |
| `src/color-palette.ts` | 336 | 上游导入存量；分期收敛 |
| `src/custom-theme-modal.ts` | 407 | 上游导入存量；分期收敛 |
| `src/embed.ts` | 307 | 上游导入存量；分期收敛 |
| `src/engine/nodes/canvas-model.ts` | 1010 | 上游导入存量；分期收敛 |
| `src/export.ts` | 301 | 上游导入存量；分期收敛 |
| `src/format.ts` | 395 | 上游导入存量；分期收敛 |
| `src/i18n.ts` | 1914 | 上游导入存量；分期收敛 |
| `src/inline.ts` | 845 | 上游导入存量；分期收敛 |
| `src/layout.ts` | 1585 | 上游导入存量；分期收敛 |
| `src/main.ts` | 3161 | 上游导入存量；分期收敛 |
| `src/merge.ts` | 336 | 上游导入存量；分期收敛 |
| `src/outline.ts` | 341 | 上游导入存量；分期收敛 |
| `src/review/view.ts` | 609 | 上游导入存量；分期收敛 |
| `src/settings.ts` | 1347 | 上游导入存量；分期收敛 |
| `src/table/core/color-palette.ts` | 336 | 上游导入存量；分期收敛 |
| `src/table/core/format.ts` | 395 | 上游导入存量；分期收敛 |
| `src/table/core/ops.ts` | 1304 | 上游导入存量；分期收敛 |
| `src/table/core/table.ts` | 479 | 上游导入存量；分期收敛 |
| `src/table/editor/cell-input.ts` | 401 | 上游导入存量；分期收敛 |
| `src/table/editor/editor.ts` | 4900 | 上游导入存量；分期收敛 |
| `src/table/editor/i18n.ts` | 521 | 上游导入存量；分期收敛 |
| `src/view.ts` | 952 | 上游导入存量；分期收敛 |
| `src/xmind.ts` | 611 | 上游导入存量；分期收敛 |
