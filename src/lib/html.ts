const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** The source of the image a click landed on, if it landed on one. */
export function clickedImageSource(event: Event): string | undefined {
  const target = event.target;
  if (!(target instanceof HTMLImageElement)) return;
  return target.currentSrc || target.src || undefined;
}

export function escapeHTML(str: string): string {
  return str.replace(/[&<>"']/g, (match) => HTML_ESCAPE_MAP[match] ?? match);
}
