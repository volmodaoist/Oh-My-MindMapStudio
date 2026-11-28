/** JSON strings keep labels with quotes, pipes, commas or comment delimiters lossless. */
export function encodeText(value: string): string {
  return JSON.stringify(value).replace(/%/g, "\\u0025");
}
export function decodeText(value: string): string | undefined {
  if (!value.startsWith('"')) {
    return value;
  }
  try {
    const decoded: unknown = JSON.parse(value);
    return typeof decoded === "string" ? decoded : undefined;
  } catch {
    return undefined;
  }
}
export function pipeParts(value: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let quoted = false;
  let escaped = false;
  for (let at = 0; at < value.length; at++) {
    const char = value[at];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (quoted && char === "\\") {
      escaped = true;
      continue;
    }
    if (char === '"') {
      quoted = !quoted;
      continue;
    }
    if (char === "|" && !quoted) {
      parts.push(value.slice(start, at).trim());
      start = at + 1;
    }
  }
  parts.push(value.slice(start).trim());
  return parts;
}
