export type ReceiptPaper = "80mm" | "58mm";

const COLS: Record<ReceiptPaper, number> = { "80mm": 42, "58mm": 32 };

/** Wraps receipt text and builds ESC/POS bytes a thermal printer can print. */
export function receiptToEscPos(text: string, paper: ReceiptPaper) {
  const width = COLS[paper];
  const lines = text
    .replace(/\r/g, "")
    .split("\n")
    .flatMap((line) => wrapLine(line.replace(/\u00a0/g, " ").trimEnd(), width));

  const bytes: number[] = [0x1b, 0x40, 0x1b, 0x74, 19];
  for (const line of lines) {
    for (const ch of line) bytes.push(encodeChar(ch));
    bytes.push(0x0a);
  }
  bytes.push(0x0a, 0x0a, 0x0a, 0x1d, 0x56, 0x00);
  return Uint8Array.from(bytes);
}

function wrapLine(line: string, width: number) {
  if (line.length <= width) return [line];
  const parts: string[] = [];
  let rest = line;
  while (rest.length > width) {
    const slice = rest.slice(0, width);
    const breakAt = Math.max(slice.lastIndexOf(" "), slice.lastIndexOf("·"));
    const cut = breakAt > width / 2 ? breakAt : width;
    parts.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
  }
  if (rest) parts.push(rest);
  return parts;
}

function encodeChar(ch: string) {
  if (ch === "€") return 0xd5;
  const code = ch.charCodeAt(0);
  return code < 256 ? code : 0x3f;
}
