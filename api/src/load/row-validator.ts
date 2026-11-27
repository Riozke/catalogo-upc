import { CsvParseError, type CsvRecord } from './csv-parser.js';

// Classifies every CSV record before anything reaches the database.
// Safe normalizations only (trim, upper-case codes); anything else that breaks
// a catalog rule is rejected with a reason, never guessed or silently fixed.

export const EXPECTED_HEADER = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

export interface ProductDraft {
  sourceId: number;
  upcDescription: string;
  upcCode: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string | null;
  modifiedBy: string | null;
}

/**
 * valid:     becomes a product.
 * duplicate: identical to an earlier valid row; collapsed into that product.
 * rejected:  breaks a rule; `reason` lists every problem found.
 */
export type RowStatus = 'valid' | 'duplicate' | 'rejected';

export interface ClassifiedRow {
  line: number;
  raw: string;
  /** The Id column as written in the file (trimmed), for reporting. */
  sourceId: string;
  status: RowStatus;
  reason: string | null;
  /** Non-blocking issues. No rule produces one yet; the channel is reserved. */
  warnings: string[];
  product: ProductDraft | null;
}

const UPC_PATTERN = /^[0-9]{12}$/;
const ISO_UTC_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;

function parseUtcDate(value: string, label: string): Date | string {
  const match = ISO_UTC_PATTERN.exec(value);
  if (!match) {
    return `${label} "${value}" must be a UTC ISO 8601 date (YYYY-MM-DDTHH:mm:ssZ)`;
  }
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  const isRealDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second;
  return isRealDate ? date : `${label} "${value}" is not a real calendar date`;
}

function rejected(
  record: CsvRecord,
  sourceId: string,
  errors: string[],
): ClassifiedRow {
  return {
    line: record.line,
    raw: record.raw,
    sourceId,
    status: 'rejected',
    reason: errors.join('; '),
    warnings: [],
    product: null,
  };
}

/** `records[0]` must be the header; the rest are data rows in file order. */
export function classifyRecords(records: CsvRecord[]): ClassifiedRow[] {
  const [header, ...dataRecords] = records;
  if (
    !header ||
    header.fields.length !== EXPECTED_HEADER.length ||
    header.fields.some((name, i) => name.trim() !== EXPECTED_HEADER[i])
  ) {
    throw new CsvParseError(
      `unexpected header, expected: ${EXPECTED_HEADER.join(',')}`,
    );
  }

  // First valid occurrence wins, in file order.
  const upcOwners = new Map<
    string,
    { line: number; sourceId: string; identity: string }
  >();
  const subCategoryParents = new Map<
    string,
    { categoryCode: string; line: number }
  >();

  return dataRecords.map((record): ClassifiedRow => {
    const sourceId = (record.fields[0] ?? '').trim();

    if (record.malformed) {
      return rejected(record, sourceId, [record.malformed]);
    }
    if (record.fields.length !== EXPECTED_HEADER.length) {
      return rejected(record, sourceId, [
        `expected ${EXPECTED_HEADER.length} fields, found ${record.fields.length}`,
      ]);
    }

    const [id, description, upc, category, subCategory, added, updated] =
      record.fields.map((value) => value.trim());
    const addedBy = record.fields[7].trim() || null;
    const modifiedBy = record.fields[8].trim() || null;
    const categoryCode = category.toUpperCase();
    const subCategoryCode = subCategory.toUpperCase();

    const errors: string[] = [];

    if (!/^[0-9]+$/.test(id)) errors.push(`Id "${id}" must be a whole number`);
    if (description === '') errors.push('UpcDescription is required');
    if (!UPC_PATTERN.test(upc)) {
      errors.push(`UpcCode "${upc}" must be exactly 12 digits`);
    }
    if (categoryCode === '') errors.push('CategoryCode is required');
    if (subCategoryCode === '') errors.push('SubCategoryCode is required');

    const dateAdded = parseUtcDate(added, 'DateAdded');
    const updatedDate = parseUtcDate(updated, 'UpdatedDate');
    if (typeof dateAdded === 'string') errors.push(dateAdded);
    if (typeof updatedDate === 'string') errors.push(updatedDate);
    if (
      dateAdded instanceof Date &&
      updatedDate instanceof Date &&
      updatedDate < dateAdded
    ) {
      errors.push(`UpdatedDate ${updated} is earlier than DateAdded ${added}`);
    }

    if (categoryCode !== '' && subCategoryCode !== '') {
      const parent = subCategoryParents.get(subCategoryCode);
      if (parent && parent.categoryCode !== categoryCode) {
        errors.push(
          `SubCategory ${subCategoryCode} belongs to ${parent.categoryCode} (line ${parent.line}), not ${categoryCode}`,
        );
      }
    }

    if (errors.length > 0) return rejected(record, sourceId, errors);

    const identity = JSON.stringify([
      id,
      description,
      upc,
      categoryCode,
      subCategoryCode,
      added,
      updated,
      addedBy,
      modifiedBy,
    ]);
    const owner = upcOwners.get(upc);
    if (owner) {
      if (owner.identity === identity) {
        return {
          line: record.line,
          raw: record.raw,
          sourceId,
          status: 'duplicate',
          reason: `identical to line ${owner.line}`,
          warnings: [],
          product: null,
        };
      }
      return rejected(record, sourceId, [
        `duplicate UPC ${upc}, first seen at line ${owner.line} (Id ${owner.sourceId})`,
      ]);
    }

    // Only fully valid rows claim a UPC or a SubCategory's parent Category.
    upcOwners.set(upc, { line: record.line, sourceId, identity });
    if (!subCategoryParents.has(subCategoryCode)) {
      subCategoryParents.set(subCategoryCode, {
        categoryCode,
        line: record.line,
      });
    }

    return {
      line: record.line,
      raw: record.raw,
      sourceId,
      status: 'valid',
      reason: null,
      warnings: [],
      product: {
        sourceId: Number(id),
        upcDescription: description,
        upcCode: upc,
        categoryCode,
        subCategoryCode,
        dateAdded: dateAdded as Date,
        updatedDate: updatedDate as Date,
        addedBy,
        modifiedBy,
      },
    };
  });
}
