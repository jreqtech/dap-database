/**
 * Reads a CSV while remembering where each cell sits in the text, so single cells can be rewritten
 * without touching the rest of the file (quoting, line endings and untouched rows stay byte-for-byte).
 */
export interface Cell {
  value: string;
  start: number;
  end: number;
}

export interface CsvTable {
  headers: string[];
  rows: Cell[][];
}

export function csvCells(input: string): CsvTable {
  const lines: Cell[][] = [];
  let row: Cell[] = [];
  let value = '';
  let start = 0;
  let inQuotes = false;

  const endCell = (end: number) => {
    row.push({ value: value.trim(), start, end });
    value = '';
  };
  const endRow = () => {
    if (row.some((cell) => cell.value !== '')) lines.push(row);
    row = [];
  };

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (char === '"') {
      if (inQuotes && input[i + 1] === '"') {
        value += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      endCell(i);
      start = i + 1;
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      endCell(i);
      if (char === '\r' && input[i + 1] === '\n') i += 1;
      endRow();
      start = i + 1;
    } else {
      value += char;
    }
  }
  if (start < input.length || value) {
    endCell(input.length);
    endRow();
  }

  const [headers = [], ...rows] = lines;
  return { headers: headers.map((cell) => cell.value), rows };
}

export function quoteCsv(value: string): string {
  return /[",\r\n]/.test(value) || value !== value.trim() ? `"${value.replace(/"/g, '""')}"` : value;
}

export function editCsvCells(input: string, table: CsvTable, edits: Array<{ row: number; column: number; value: string }>): string {
  const spans = edits
    .map((edit) => ({ cell: table.rows[edit.row]?.[edit.column], value: edit.value }))
    .filter((edit): edit is { cell: Cell; value: string } => Boolean(edit.cell))
    .sort((a, b) => b.cell.start - a.cell.start);
  let output = input;
  for (const { cell, value } of spans) output = output.slice(0, cell.start) + quoteCsv(value) + output.slice(cell.end);
  return output;
}

/** Adds "Label|URL" to a semicolon-separated labeled-link list. */
export function appendLink(list: string, label: string, url: string): string {
  return [list.trim(), `${label}|${url}`].filter(Boolean).join('; ');
}
