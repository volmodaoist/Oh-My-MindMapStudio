import { t } from "@/src/core/i18n";

/** A draft belongs to this editor; only Save submits it to the document session. */
export class AnnotationEditor {
  private el: HTMLElement | null = null;
  constructor(private parent: HTMLElement) {}

  open(initial: string, commit: (expected: string, next: string) => void): void {
    this.close();
    const doc = this.parent.ownerDocument;
    const panel = doc.createElement("div");
    panel.className = "mm-annotation-editor";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", t("annotation.edit"));
    const label = panel.appendChild(doc.createElement("label"));
    label.textContent = t("annotation.edit");
    const input = label.appendChild(doc.createElement("textarea"));
    input.value = initial;
    input.placeholder = t("annotation.placeholder");
    const status = panel.appendChild(doc.createElement("div"));
    status.setAttribute("role", "status");
    const actions = panel.appendChild(doc.createElement("div"));
    actions.className = "mm-annotation-actions";
    const button = (text: string, run: () => void) => {
      const el = actions.appendChild(doc.createElement("button"));
      el.type = "button";
      el.textContent = text;
      el.addEventListener("click", run);
      return el;
    };
    const save = () => {
      try {
        commit(initial, input.value);
        this.close();
      } catch {
        status.textContent = t("annotation.conflict");
      }
    };
    button(t("annotation.cancel"), () => this.close());
    button(t("annotation.save"), save).classList.add("mod-cta");
    for (const type of ["pointerdown", "click", "dblclick", "wheel"]) {
      panel.addEventListener(type, (event) => event.stopPropagation());
    }
    panel.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        this.close();
      } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        save();
      }
    });
    this.el = panel;
    this.parent.append(panel);
    input.focus();
  }
  close(): void {
    this.el?.remove();
    this.el = null;
  }
}
