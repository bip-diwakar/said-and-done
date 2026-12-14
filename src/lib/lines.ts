export type SourceLine = {
  location: string;
  text: string;
};

export function sourceLines(content: string, kind: string): SourceLine[] {
  const rows = content.split("\n");
  return rows.map((row, index) => {
    const sheet = kind === "spreadsheet" ? /^(R\d+):\s?(.*)$/.exec(row) : null;
    if (sheet) return { location: sheet[1], text: sheet[2] };
    return { location: `L${index + 1}`, text: row };
  });
}
