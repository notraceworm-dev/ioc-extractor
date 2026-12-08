export function exportFilename(slug: string, extension: string, date = new Date()): string {
  const stamp = date.toISOString().slice(0, 10);
  return `${slug}-${stamp}.${extension}`;
}

export function downloadFile(filename: string, content: string | Blob, mime = "text/plain"): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
