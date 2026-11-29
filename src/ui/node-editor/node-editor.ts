import { InlineEditor, type InlineEditorOptions } from "./inline-editor";

/** 节点编辑区同时拥有标题与显式批注；两份草稿由画布一次提交，不独立写文件。 */
export class NodeEditor extends InlineEditor {
  private annotationEditor: InlineEditor | null = null;
  private annotationHost: HTMLElement | null = null;
  private annotationPreview: HTMLElement | null;

  constructor(
    host: HTMLElement,
    private options: InlineEditorOptions,
    readonly initialAnnotation: string,
  ) {
    // 标题与批注共用标签容器；先取出批注，避免基础编辑器清空容器时一并移除。
    const preview = host.querySelector<HTMLElement>(".mm-annotation-text");
    super(host, options);
    this.annotationPreview = preview;
    if (preview) {
      host.append(preview);
    }
  }

  /** 标题 API 保持原义；格式操作使用当前真正获得焦点的编辑器。 */
  get activeEditor(): InlineEditor {
    return this.annotationEditor?.view.hasFocus ? this.annotationEditor : this;
  }

  get hasAnnotation(): boolean {
    return this.annotationEditor !== null;
  }

  /** undefined 表示尚未进入批注；空串表示用户明确清空批注。 */
  get annotationDraft(): string | undefined {
    return this.annotationEditor?.savedText;
  }

  /** 标题 Enter 后在标题下面打开批注；再回到标题时可复用同一份批注草稿。 */
  enterAnnotation(): void {
    if (this.annotationEditor) {
      this.annotationEditor.view.focus();
      return;
    }
    this.annotationPreview?.remove();
    this.annotationPreview = null;
    const note = this.host.createDiv({ cls: "mm-annotation-text is-editing" });
    this.annotationHost = note;
    this.annotationEditor = new InlineEditor(note, {
      text: this.initialAnnotation,
      selectAll: false,
      multiline: true,
      hideSyntax: this.options.hideSyntax,
      linkTitle: this.options.linkTitle,
      onKey: this.options.onKey,
      onChange: this.options.onChange,
      onSelect: this.options.onSelect,
      onBlur: () => {
        // 回到标题继续改字不提交，离开整个节点编辑区才提交两份草稿。
        if (!this.view.hasFocus) {
          this.options.onBlur?.();
        }
      },
    });
    this.options.onChange?.();
  }

  override destroy(): void {
    this.annotationPreview?.remove();
    this.annotationPreview = null;
    this.annotationEditor?.destroy();
    this.annotationEditor = null;
    this.annotationHost?.remove();
    this.annotationHost = null;
    super.destroy();
  }
}
