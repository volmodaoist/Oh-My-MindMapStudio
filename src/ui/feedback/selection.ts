/** Paint all selection classes in O(elements + selected), shared by click and marquee selection. */
export function paintSelection(
  elements: ReadonlyMap<string, Pick<HTMLElement, "classList">>,
  selected: Iterable<{ id: string }>,
): void {
  const ids = new Set(Array.from(selected, (node) => node.id));
  for (const [id, el] of elements) {
    el.classList.toggle("is-selected", ids.has(id));
  }
}
