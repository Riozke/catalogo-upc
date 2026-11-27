// Minimal RFC 4180 CSV parser: quoted fields, escaped quotes (""), commas and
// line breaks inside quotes, LF or CRLF endings. Pure and offline.

export interface CsvRecord {
  /** 1-based line of the file where the record starts (the header is line 1). */
  line: number;
  /** The record exactly as it appears in the file, without its line break. */
  raw: string;
  fields: string[];
  /** Set when the record breaks the quoting rules; its fields are best effort. */
  malformed: string | null;
}

export class CsvParseError extends Error {}

export function parseCsv(input: string): CsvRecord[] {
  const text = input.startsWith('﻿') ? input.slice(1) : input;
  const records: CsvRecord[] = [];

  let pos = 0;
  let line = 1;

  while (pos < text.length) {
    const startPos = pos;
    const startLine = line;
    const fields: string[] = [];
    let malformed: string | null = null;
    let field = '';
    let endOfRecord = false;

    while (!endOfRecord) {
      if (text[pos] === '"') {
        pos += 1; // opening quote
        let closed = false;
        while (pos < text.length) {
          const ch = text[pos];
          if (ch === '"' && text[pos + 1] === '"') {
            field += '"';
            pos += 2;
          } else if (ch === '"') {
            closed = true;
            pos += 1;
            break;
          } else {
            if (ch === '\n') line += 1;
            field += ch;
            pos += 1;
          }
        }
        if (!closed) {
          throw new CsvParseError(
            `unterminated quoted field starting at line ${startLine}`,
          );
        }
        // After the closing quote only a delimiter or the end of the record is
        // valid; anything else is kept in the field and the record is flagged.
        while (
          pos < text.length &&
          text[pos] !== ',' &&
          text[pos] !== '\n' &&
          text[pos] !== '\r'
        ) {
          malformed ??= 'unexpected characters after a closing quote';
          field += text[pos];
          pos += 1;
        }
      } else {
        while (
          pos < text.length &&
          text[pos] !== ',' &&
          text[pos] !== '\n' &&
          text[pos] !== '\r'
        ) {
          field += text[pos];
          pos += 1;
        }
      }

      fields.push(field);
      field = '';

      if (text[pos] === ',') {
        pos += 1;
      } else {
        endOfRecord = true;
      }
    }

    const raw = text.slice(startPos, pos);
    if (text[pos] === '\r' && text[pos + 1] === '\n') pos += 1;
    if (pos < text.length) {
      pos += 1; // the line break that ends the record
      line += 1;
    }

    // A blank line is not a record.
    if (raw === '') continue;

    records.push({ line: startLine, raw, fields, malformed });
  }

  return records;
}
