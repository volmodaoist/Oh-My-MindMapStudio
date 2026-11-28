# 导入基线索引

- 状态与后续批次：[gogoga 替换方案](../docs/plans/gogoga-foundation.md)。
- 当前实现沿用 gogoga 0.94.0；本项目目标数据契约尚未接入。

## 源码与测试

- `src/`：上游导入源码。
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
  - [embed.ts](../src/embed.ts)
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
  - [markdown-text.d.ts](../src/markdown-text.d.ts)
  - [markdown.ts](../src/markdown.ts)
  - [merge.ts](../src/merge.ts)
  - [model.ts](../src/model.ts)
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
  - [scroll-inside.ts](../src/scroll-inside.ts)
  - [settings.ts](../src/settings.ts)
  - [split.ts](../src/split.ts)
  - [state.ts](../src/state.ts)
  - [task-progress.ts](../src/task-progress.ts)
  - [theme.ts](../src/theme.ts)
  - [tokens.ts](../src/tokens.ts)
  - [view.ts](../src/view.ts)
  - [xmind-view.ts](../src/xmind-view.ts)
  - [xmind.ts](../src/xmind.ts)
  - `review/core/`
    - [schedule.ts](../src/review/core/schedule.ts)
    - [session.ts](../src/review/core/session.ts)
    - [store.ts](../src/review/core/store.ts)
  - `review/`
    - [mindmap-cards.ts](../src/review/mindmap-cards.ts)
    - [service.ts](../src/review/service.ts)
    - [view.ts](../src/review/view.ts)
  - `table/core/`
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
  - `table/editor/`
    - [cell-input.ts](../src/table/editor/cell-input.ts)
    - [editor.ts](../src/table/editor/editor.ts)
    - [i18n.ts](../src/table/editor/i18n.ts)

- `scripts/tests/`：上游测试，随能力重构迁入 `tests/`。
  - [adopt.test.ts](../scripts/tests/adopt.test.ts)
  - [attachment-cleanup.test.ts](../scripts/tests/attachment-cleanup.test.ts)
  - [bar-layout.test.ts](../scripts/tests/bar-layout.test.ts)
  - [changelog.test.ts](../scripts/tests/changelog.test.ts)
  - [clear-format.test.ts](../scripts/tests/clear-format.test.ts)
  - [codeblock.test.ts](../scripts/tests/codeblock.test.ts)
  - [copy.test.ts](../scripts/tests/copy.test.ts)
  - [custom-theme.test.ts](../scripts/tests/custom-theme.test.ts)
  - [edge-spaces.test.ts](../scripts/tests/edge-spaces.test.ts)
  - [fence.test.ts](../scripts/tests/fence.test.ts)
  - [fishbone.test.ts](../scripts/tests/fishbone.test.ts)
  - [foldplan.test.ts](../scripts/tests/foldplan.test.ts)
  - [format-breaks.test.ts](../scripts/tests/format-breaks.test.ts)
  - [format.test.ts](../scripts/tests/format.test.ts)
  - [heading-move.test.ts](../scripts/tests/heading-move.test.ts)
  - [hidden.test.ts](../scripts/tests/hidden.test.ts)
  - [inline.test.ts](../scripts/tests/inline.test.ts)
  - [layout-golden.json](../scripts/tests/layout-golden.json)
  - [layout-golden.test.ts](../scripts/tests/layout-golden.test.ts)
  - [layout.test.ts](../scripts/tests/layout.test.ts)
  - [live-preview.test.ts](../scripts/tests/live-preview.test.ts)
  - [markdown.test.ts](../scripts/tests/markdown.test.ts)
  - [marker-gap.test.ts](../scripts/tests/marker-gap.test.ts)
  - [merge.test.ts](../scripts/tests/merge.test.ts)
  - [mixed.test.ts](../scripts/tests/mixed.test.ts)
  - [move-stress.test.ts](../scripts/tests/move-stress.test.ts)
  - [node-table.test.ts](../scripts/tests/node-table.test.ts)
  - [note-blank.test.ts](../scripts/tests/note-blank.test.ts)
  - [note-colors.test.ts](../scripts/tests/note-colors.test.ts)
  - [note-filter.test.ts](../scripts/tests/note-filter.test.ts)
  - [note-format-bar.test.ts](../scripts/tests/note-format-bar.test.ts)
  - [note-format.test.ts](../scripts/tests/note-format.test.ts)
  - [note-markers.test.ts](../scripts/tests/note-markers.test.ts)
  - [note-spot.test.ts](../scripts/tests/note-spot.test.ts)
  - [notes-layout.test.ts](../scripts/tests/notes-layout.test.ts)
  - [numbering.test.ts](../scripts/tests/numbering.test.ts)
  - [outliner-gap.test.ts](../scripts/tests/outliner-gap.test.ts)
  - [paste-link.test.ts](../scripts/tests/paste-link.test.ts)
  - [pdf.test.ts](../scripts/tests/pdf.test.ts)
  - [quote-notes.test.ts](../scripts/tests/quote-notes.test.ts)
  - [relation.test.ts](../scripts/tests/relation.test.ts)
  - [review-cards.test.ts](../scripts/tests/review-cards.test.ts)
  - [review-core.test.ts](../scripts/tests/review-core.test.ts)
  - [root-sibling.test.ts](../scripts/tests/root-sibling.test.ts)
  - [search-match.test.ts](../scripts/tests/search-match.test.ts)
  - [semantic.test.ts](../scripts/tests/semantic.test.ts)
  - [skill.test.ts](../scripts/tests/skill.test.ts)
  - [spacing.test.ts](../scripts/tests/spacing.test.ts)
  - [split.test.ts](../scripts/tests/split.test.ts)
  - [state.test.ts](../scripts/tests/state.test.ts)
  - [summary-topic-layout.test.ts](../scripts/tests/summary-topic-layout.test.ts)
  - [summary-topic.test.ts](../scripts/tests/summary-topic.test.ts)
  - [table-sync.test.ts](../scripts/tests/table-sync.test.ts)
  - [task-progress.test.ts](../scripts/tests/task-progress.test.ts)
  - [timeline.test.ts](../scripts/tests/timeline.test.ts)
  - [xmind.test.ts](../scripts/tests/xmind.test.ts)

## 文件规模与导入豁免

- 下表是原样导入的存量，不是新架构的目标；后续按职责收敛。
- 仅列超过 300 行的 TypeScript 源文件，新增文件遵守 300 行规则。

| 文件 | 行数 | 原因 |
|---|---:|---|
| `src/canvas.ts` | 11097 | 上游导入存量；分期收敛 |
| `src/color-palette.ts` | 336 | 上游导入存量；分期收敛 |
| `src/custom-theme-modal.ts` | 407 | 上游导入存量；分期收敛 |
| `src/embed.ts` | 307 | 上游导入存量；分期收敛 |
| `src/export.ts` | 301 | 上游导入存量；分期收敛 |
| `src/format.ts` | 395 | 上游导入存量；分期收敛 |
| `src/i18n.ts` | 1914 | 上游导入存量；分期收敛 |
| `src/inline.ts` | 859 | 上游导入存量；分期收敛 |
| `src/layout.ts` | 1571 | 上游导入存量；分期收敛 |
| `src/main.ts` | 3173 | 上游导入存量；分期收敛 |
| `src/markdown.ts` | 1199 | 上游导入存量；分期收敛 |
| `src/merge.ts` | 336 | 上游导入存量；分期收敛 |
| `src/model.ts` | 1015 | 上游导入存量；分期收敛 |
| `src/outline.ts` | 338 | 上游导入存量；分期收敛 |
| `src/review/view.ts` | 609 | 上游导入存量；分期收敛 |
| `src/settings.ts` | 1354 | 上游导入存量；分期收敛 |
| `src/table/core/color-palette.ts` | 336 | 上游导入存量；分期收敛 |
| `src/table/core/format.ts` | 395 | 上游导入存量；分期收敛 |
| `src/table/core/ops.ts` | 1304 | 上游导入存量；分期收敛 |
| `src/table/core/table.ts` | 479 | 上游导入存量；分期收敛 |
| `src/table/editor/cell-input.ts` | 401 | 上游导入存量；分期收敛 |
| `src/table/editor/editor.ts` | 4900 | 上游导入存量；分期收敛 |
| `src/table/editor/i18n.ts` | 521 | 上游导入存量；分期收敛 |
| `src/view.ts` | 1075 | 上游导入存量；分期收敛 |
| `src/xmind.ts` | 611 | 上游导入存量；分期收敛 |
