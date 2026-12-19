// esbuild 把 .md 当文本打进包里（见 esbuild.config.mjs 的 loader）
declare module "*.md" {
  const text: string;
  export default text;
}

// 同一份命名色 CSS 既进入 styles.css，也以文本提供六位 HEX 给 Markdown 写回逻辑。
declare module "*.css" {
  const text: string;
  export default text;
}
