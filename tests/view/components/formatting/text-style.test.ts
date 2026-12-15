import test from "node:test";
import assert from "node:assert/strict";
import { BACKGROUND_PALETTE_ROWS } from "@/src/view/components/formatting/text-style";

/** 相对亮度按 sRGB 转为线性通道，避免仅比较颜色字符串或通道和。 */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

test("背景色板为完整三行，每列由上到下严格变深", () => {
  assert.equal(BACKGROUND_PALETTE_ROWS.length, 3);
  const columns = BACKGROUND_PALETTE_ROWS[0].length;
  assert(columns > 0);
  assert(BACKGROUND_PALETTE_ROWS.every((row) => row.length === columns));
  for (let column = 0; column < columns; column++) {
    const colors = BACKGROUND_PALETTE_ROWS.map((row) => row[column]);
    assert(colors.every((color) => /^#[\da-f]{6}$/i.test(color)));
    assert(luminance(colors[0]) > luminance(colors[1]));
    assert(luminance(colors[1]) > luminance(colors[2]));
  }
});
