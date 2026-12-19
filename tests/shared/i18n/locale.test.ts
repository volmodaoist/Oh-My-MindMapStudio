import { Locale, UiLanguage, resolveLocale } from "@/src/shared/i18n";
import assert from "node:assert/strict";
import test from "node:test";

test("界面语言设置：固定中文或英文时不受 Obsidian 语言影响", () => {
  assert.equal(resolveLocale(UiLanguage.Chinese, "en-US"), Locale.Chinese);
  assert.equal(resolveLocale(UiLanguage.English, "zh-CN"), Locale.English);
});

test("界面语言设置：跟随 Obsidian 时按系统语言判断中英文", () => {
  assert.equal(resolveLocale(UiLanguage.System, "zh"), Locale.Chinese);
  assert.equal(resolveLocale(UiLanguage.System, "zh-TW"), Locale.Chinese);
  assert.equal(resolveLocale(UiLanguage.System, "en-US"), Locale.English);
  assert.equal(resolveLocale(undefined, "zh-CN"), Locale.Chinese);
});
