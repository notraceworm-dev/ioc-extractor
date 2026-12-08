/**
 * Strip markup from uploaded .html/.xml files. This is deliberately a text
 * transform: the input is never parsed into a DOM and never rendered, so
 * scripts and event handlers cannot execute.
 */
export function stripMarkup(html: string): string {
  let text = html;
  text = text.replace(/<!--[\s\S]*?-->/g, " ");
  text = text.replace(/<(script|style|noscript|template)[\s\S]*?<\/\1\s*>/gi, " ");
  text = text.replace(/<[^>]*>/g, " ");
  text = text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&#x0*27;/gi, "'");
  return text.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n");
}

export const MARKUP_EXTENSIONS: readonly string[] = ["html", "htm", "xml"];

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export function shouldStripMarkup(name: string): boolean {
  return MARKUP_EXTENSIONS.includes(fileExtension(name));
}
