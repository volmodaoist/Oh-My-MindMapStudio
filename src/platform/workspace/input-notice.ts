import { Notice } from "obsidian";

/** 输入组合复用一条 Obsidian 原生通知；不改变宿主其它通知。 */
export class InputNotice {
  private notice: Notice | null = null;
  private text = "";

  /** 空文本关闭提示；内容改变时更新同一条通知，避免连续按键堆叠。 */
  update(text: string): void {
    if (!text) {
      this.dispose();
      return;
    }
    if (!this.notice || !this.notice.containerEl.isConnected) {
      this.notice = new Notice(text, 0);
      this.notice.containerEl.addClass("mm-input-notice");
      this.notice.messageEl.setAttribute("aria-live", "off");
    } else if (text !== this.text) {
      this.notice.setMessage(text);
    }
    this.text = text;
  }

  /** 只释放该画布拥有的输入提示，可重复调用。 */
  dispose(): void {
    this.notice?.containerEl.removeClass("mm-input-notice");
    this.notice?.hide();
    this.notice = null;
    this.text = "";
  }
}
