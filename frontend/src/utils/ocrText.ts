export function getOcrCandidate(text: string): string {
  const firstLine = text.split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).find(Boolean);
  return firstLine?.slice(0, 200) ?? "";
}

export function getOcrIdentifierCandidate(text: string): string {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  const adjacentLines = lines.flatMap((_, index) => [
    lines.slice(index, index + 2).join(" "),
    lines.slice(index, index + 3).join(" "),
  ]);
  const labelMatch = adjacentLines
    .map((line) => line.match(/\bU\.?\s*(\d{4,})\s*(D\d{1,2})\b/i))
    .find(Boolean);
  if (labelMatch) return `U. ${labelMatch[1]} ${labelMatch[2].toUpperCase()}`;

  const prefixedLabelMatch = adjacentLines
    .map((line) => line.match(/\b([a-z]{2,6})\s*(\d{4,})\s*(D\d{1,2})\b/i))
    .find(Boolean);
  if (prefixedLabelMatch) {
    return `${prefixedLabelMatch[1].toUpperCase()} ${prefixedLabelMatch[2]} ${prefixedLabelMatch[3].toUpperCase()}`;
  }

  const candidate = lines.find((line) => (
    (/^[a-z0-9][a-z0-9-]{5,39}$/i.test(line) && /[a-z]/i.test(line) && /\d/.test(line))
    || /^\d{5,24}$/.test(line)
  ));
  return candidate?.slice(0, 200) ?? "";
}
