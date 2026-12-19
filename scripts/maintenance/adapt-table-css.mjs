// The vendored source keeps its compact format. Adapt only the rules with a local cascade fix.
function rule(css, selector, rewrite) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^([ \\t]*)${escaped}\\s*\\{([^{}]*)\\}`, "gm");
  return css.replace(pattern, (match, indent, declarations) =>
    rewrite(indent, declarations, match),
  );
}

function withoutPriority(css, selector, replacement = selector, rewrite = (body) => body) {
  return rule(css, selector, (indent, body, match) => {
    if (!body.includes(" !important")) {
      return match;
    }
    const scoped = replacement.replaceAll("\n", "\n" + indent);
    return `${indent}${scoped} {${rewrite(body.replaceAll(" !important", ""))}}`;
  });
}

// Minimal uses a six-class selector for tables inside readable-line-width editors.
function readableTable(selector) {
  return [
    selector,
    `.markdown-preview-view.is-readable-line-width ${selector}`,
    `.markdown-source-view.mod-cm6.is-readable-line-width .cm-content ${selector}`,
  ].join(",\n");
}

/** Apply the mind map's compatibility fixes without changing the upstream checkout. */
export function adaptTableCss(source) {
  let css = source;
  const centered =
    ".ggt-lp.ggt-center-host, .ggt-reading.ggt-center-host, .markdown-source-view.mod-cm6 .cm-content > .ggt-lp.ggt-center-host";
  css = withoutPriority(css, centered);
  const table = readableTable(".ggt[data-preset] table.ggt-table");
  css = rule(css, ".ggt-table", (indent, body) => {
    if (!body.includes("  margin: 0 !important;\n")) {
      return `${indent}.ggt-table {${body}}`;
    }
    return `${indent}.ggt-table {${body.replace("  margin: 0 !important;\n", "")}}\n${table} { margin: 0; }`;
  });
  css = withoutPriority(
    css,
    ".ggt.is-full .ggt-table",
    readableTable(".ggt.is-full table.ggt-table"),
  );
  css = css.replace(
    "   表格宽度要 !important：Minimal 给编辑区 / 阅读视图里所有 table 写了 width: var(--table-width)（默认 auto），6 个类的选择器会盖掉这里（#19）",
    "   Minimal 用更具体的规则限定正文表格宽度，下面在阅读视图和编辑器内分别覆盖（#19）",
  );
  css = withoutPriority(css, ".ggt-caret-mirror");
  css = withoutPriority(
    css,
    ".ggt .ggt-cell > .ggt-content, .ggt .ggt-cell > .ggt-content > p, .ggt .ggt-cell .ggt-input, .ggt .ggt-cell .ggt-input.ggt-input-cm :is(.cm-content, .cm-line)",
  );
  css = withoutPriority(css, ".ggt .ggt-cell.is-selected", ".ggt .ggt-table .ggt-cell.is-selected");
  css = rule(css, ".ggt-input", (indent, body, match) => {
    const overrides = body.match(/^  .* !important;\n/gm);
    if (!overrides) {
      return match;
    }
    const base = body.replace(/^  .* !important;\n/gm, "");
    const scoped = overrides.join("").replaceAll(" !important", "");
    return `${indent}.ggt-input {${base}}\n${indent}.ggt .ggt-cell > .ggt-input {\n${scoped}}`;
  });
  for (const preset of ["minimal", "academic"]) {
    const root = `.ggt[data-preset="${preset}"]`;
    css = rule(css, `${root} .ggt-cell`, (indent, body, match) => {
      const leftBorder = " border-left: 0 !important;";
      if (!body.includes(leftBorder)) {
        return match;
      }
      return `${indent}${root} .ggt-cell {${body.replace(leftBorder, "")}}\n${indent}${root} .ggt-table .ggt-cell { border-left: 0; }`;
    });
  }
  css = withoutPriority(
    css,
    "body.ggt-cell-editing .mobile-toolbar",
    "body.ggt-cell-editing .app-container > .mobile-toolbar",
  );
  for (const state of ["is-resizing", "is-dragging", "is-filling"]) {
    const scoped = `.ggt.${state}[data-preset][data-density]`;
    css = withoutPriority(css, `.ggt.${state}, .ggt.${state} *`, `${scoped}, ${scoped} *`);
  }
  css = withoutPriority(
    css,
    ".ggt.has-range .ggt-cell.is-selected",
    ".ggt.has-range .ggt-table .ggt-cell.is-selected",
  );
  const liveTable = '.markdown-source-view.mod-cm6 .cm-content > .ggt-lp[contenteditable="false"]';
  css = css.replace(
    `${liveTable} { overflow: visible !important; }`,
    `${liveTable} { overflow: visible; }`,
  );

  // Use the table's existing state attributes to outrank screen-only styles in print.
  const controls =
    ".ggt-handle, .ggt-add, .ggt-corner, .ggt-resize, .ggt-fill, .ggt-fill-preview, .ggt-range-box, .ggt-cross-band, .ggt-input";
  css = rule(css, controls, (indent, body) => {
    const scoped = `.ggt[data-preset][data-density] :is(${controls})`;
    // CodeMirror declares display: flex !important on its editor.
    return `${indent}${scoped} {${body.replaceAll(" !important", "")}}\n${indent}.ggt .ggt-input.ggt-input-cm { display: none !important; }`;
  });
  css = withoutPriority(
    css,
    ".ggt .ggt-scroll",
    ".ggt[data-preset][data-density]:is(.can-left, .can-right) .ggt-scroll",
  );
  css = withoutPriority(css, ".ggt-fx-badge", ".ggt .ggt-fx-badge");
  css = withoutPriority(css, ".ggt-scroll", ".ggt[data-preset] .ggt-scroll");
  css = withoutPriority(css, ".ggt .ggt-table", table);
  css = css.replace(
    "@media print { .ggt-hbar { display: none !important; } }",
    "@media print { .ggt-hbar.is-shown { display: none; } }",
  );

  for (const [state, style, color, percent] of [
    ["is-unsealed", "dashed", "text-error", 60],
    ["is-not-date", "wavy", "text-warning", 55],
  ]) {
    const tint = `color-mix(in srgb, var(--${color}) ${percent}%, transparent)`;
    css = css.replace(
      `.ggt-cell .${state} { text-decoration: underline ${style} ${tint};`,
      `.ggt-cell .${state} { text-decoration: underline; -webkit-text-decoration-style: ${style}; text-decoration-style: ${style}; -webkit-text-decoration-color: ${tint}; text-decoration-color: ${tint};`,
    );
  }
  const editor = ".ggt .ggt-cell .ggt-input.ggt-input-cm";
  const nestedEditor = ".ggt .ggt-input.ggt-input-cm";
  for (const selector of [
    ".cm-scroller",
    ".cm-content",
    ".cm-line",
    ".cm-gutters",
    ".cm-selectionBackground",
  ]) {
    css = withoutPriority(css, `${nestedEditor} ${selector}`, `${editor} ${selector}`, (body) => {
      return selector === ".cm-line" ? body.replace(" text-indent: 0;", "") : body;
    });
  }
  css = withoutPriority(
    css,
    `${editor}, ${nestedEditor} :is(.cm-scroller, .cm-content, .cm-line)`,
    `${editor}, ${editor} :is(.cm-scroller, .cm-content, .cm-line)`,
  );
  css = withoutPriority(css, `${nestedEditor}.cm-focused`, `${editor}.cm-focused`);
  for (const selector of [
    ".ggt-table.ggt-fitted",
    '.export-image-root .ggt-table[style*="--ggt-total"]',
  ]) {
    css = rule(css, selector, (indent, body) => {
      return `${indent}${selector} {${body.replace("table-layout: fixed !important;", "table-layout: fixed;")}}`;
    });
  }
  return css;
}
