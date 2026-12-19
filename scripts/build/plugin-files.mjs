/** Map the installed file names to their locations in a built checkout. */
export const pluginFiles = Object.entries({
  "main.js": new URL("../../dist/main.js", import.meta.url),
  "manifest.json": new URL("../../manifest.json", import.meta.url),
  "styles.css": new URL("../../dist/styles.css", import.meta.url),
});
