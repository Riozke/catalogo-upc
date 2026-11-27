import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CsvParseError, parseCsv } from './csv-parser.js';
import {
  classifyRecords,
  EXPECTED_HEADER,
  type ClassifiedRow,
} from './row-validator.js';

const HEADER = EXPECTED_HEADER.join(',');
const DATES = '2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,mrivera,kmartinez';

// Builds a full file from data lines and classifies it.
function classify(...lines: string[]): ClassifiedRow[] {
  return classifyRecords(parseCsv([HEADER, ...lines].join('\n') + '\n'));
}

function row(id: number, upc: string, cat = 'BEB', sub = 'BEB-AGU') {
  return `${id},Agua ${id},${upc},${cat},${sub},${DATES}`;
}

describe('classifyRecords', () => {
  it('accepts a valid row and builds the product draft', () => {
    const [result] = classify(row(1, '795106933306'));

    expect(result.status).toBe('valid');
    expect(result.reason).toBeNull();
    expect(result.warnings).toEqual([]);
    expect(result.product).toEqual({
      sourceId: 1,
      upcDescription: 'Agua 1',
      upcCode: '795106933306',
      categoryCode: 'BEB',
      subCategoryCode: 'BEB-AGU',
      dateAdded: new Date('2026-03-10T15:20:00Z'),
      updatedDate: new Date('2026-04-02T18:45:00Z'),
      addedBy: 'mrivera',
      modifiedBy: 'kmartinez',
    });
  });

  it('keeps the leading zero of a UPC (Id 102)', () => {
    const [result] = classify(row(102, '010433218194'));

    expect(result.status).toBe('valid');
    expect(result.product?.upcCode).toBe('010433218194');
  });

  describe('safe normalizations', () => {
    it('trims whitespace around the UPC (Id 107)', () => {
      const [result] = classify(
        `107,Pan Integral 600g, 863794026546 ,PAN,PAN-MOL,${DATES}`,
      );

      expect(result.status).toBe('valid');
      expect(result.product?.upcCode).toBe('863794026546');
    });

    it('upper-cases category and subcategory codes (Id 108)', () => {
      const [result] = classify(row(108, '235116155942', 'lac', 'lac-yog'));

      expect(result.status).toBe('valid');
      expect(result.product?.categoryCode).toBe('LAC');
      expect(result.product?.subCategoryCode).toBe('LAC-YOG');
    });

    it('keeps the original raw text of a normalized row', () => {
      const line = row(108, '235116155942', 'lac', 'lac-yog');
      const [result] = classify(line);

      expect(result.raw).toBe(line);
    });
  });

  describe('rejections', () => {
    it.each([
      ['11 digits (Id 103)', '10433218194'],
      ['scientific notation (Id 104)', '4.24E+11'],
      ['a letter inside (Id 105)', '32871O122691'],
      ['13 digits', '1234567890123'],
      ['empty', ''],
    ])('rejects a UPC with %s', (_label, upc) => {
      const [result] = classify(row(1, upc));

      expect(result.status).toBe('rejected');
      expect(result.reason).toMatch(/UpcCode .* must be exactly 12 digits/);
      expect(result.product).toBeNull();
    });

    it('rejects an empty description (Id 111)', () => {
      const [result] = classify(`111,,276483503059,SNK,SNK-NUE,${DATES}`);

      expect(result.status).toBe('rejected');
      expect(result.reason).toBe('UpcDescription is required');
    });

    it('rejects an empty category (Id 113)', () => {
      const [result] = classify(row(113, '451462704829', '', 'LIM-PAP'));

      expect(result.reason).toBe('CategoryCode is required');
    });

    it('rejects an empty subcategory (Id 114)', () => {
      const [result] = classify(row(114, '814893252886', 'SNK', ''));

      expect(result.reason).toBe('SubCategoryCode is required');
    });

    it('rejects a date that does not exist (Id 115)', () => {
      const [result] = classify(
        '115,Pan,911718227828,PAN,PAN-DUL,2026-02-30T10:00:00Z,2026-04-02T18:45:00Z,a,b',
      );

      expect(result.reason).toMatch(/DateAdded .* not a real calendar date/);
    });

    it('rejects a date that is not UTC ISO 8601 (Id 116)', () => {
      const [result] = classify(
        '116,Croissant,489638346573,PAN,PAN-DUL,15/03/2026 10:00,2026-04-02T18:45:00Z,a,b',
      );

      expect(result.reason).toMatch(/DateAdded .* must be a UTC ISO 8601/);
    });

    it('rejects UpdatedDate earlier than DateAdded (Id 117)', () => {
      const [result] = classify(
        '117,Mango,871331509834,BEB,BEB-ENE,2026-06-20T10:00:00Z,2026-01-05T09:00:00Z,a,b',
      );

      expect(result.status).toBe('rejected');
      expect(result.reason).toMatch(/UpdatedDate .* earlier than DateAdded/);
      expect(result.warnings).toEqual([]);
    });

    it('accepts UpdatedDate equal to DateAdded', () => {
      const [result] = classify(
        '1,Mango,871331509834,BEB,BEB-ENE,2026-06-20T10:00:00Z,2026-06-20T10:00:00Z,a,b',
      );

      expect(result.status).toBe('valid');
    });

    it('rejects a row with an unquoted comma: 10 fields (Id 118)', () => {
      const [result] = classify(
        '118,Cereal 500g, Pack 2,930103105183,SNK,SNK-GAL,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,a,b',
      );

      expect(result.status).toBe('rejected');
      expect(result.reason).toBe('expected 9 fields, found 10');
    });

    it('rejects a record with a quoting error', () => {
      const [result] = classify(`1,"Agua"x,795106933306,BEB,BEB-AGU,${DATES}`);

      expect(result.status).toBe('rejected');
      expect(result.reason).toMatch(/closing quote/);
    });

    it('rejects a non-numeric Id', () => {
      const [result] = classify(row(1, '795106933306').replace('1,', 'x,'));

      expect(result.reason).toMatch(/Id "x" must be a whole number/);
    });

    it('lists every problem found in one row', () => {
      const [result] = classify(`1,,123,,BEB-AGU,${DATES}`);

      expect(result.reason).toBe(
        'UpcDescription is required; UpcCode "123" must be exactly 12 digits; CategoryCode is required',
      );
    });

    it('rejects a SubCategory under a different Category (Id 112)', () => {
      const results = classify(
        row(2, '778100434956', 'LAC', 'LAC-LEC'),
        row(112, '166978480180', 'BEB', 'LAC-LEC'),
      );

      expect(results[0].status).toBe('valid');
      expect(results[1].status).toBe('rejected');
      expect(results[1].reason).toBe(
        'SubCategory LAC-LEC belongs to LAC (line 2), not BEB',
      );
    });

    it('does not let a rejected row decide a SubCategory parent', () => {
      const results = classify(
        row(1, '10433218194', 'BEB', 'LAC-LEC'),
        row(2, '778100434956', 'LAC', 'LAC-LEC'),
      );

      expect(results.map((r) => r.status)).toEqual(['rejected', 'valid']);
    });
  });

  describe('duplicates', () => {
    it('collapses an identical repeated row (Id 2)', () => {
      const line = row(2, '778100434956', 'LAC', 'LAC-LEC');
      const results = classify(line, row(3, '795106933306'), line);

      expect(results[0].status).toBe('valid');
      expect(results[2].status).toBe('duplicate');
      expect(results[2].reason).toBe('identical to line 2');
      expect(results[2].product).toBeNull();
    });

    it('keeps the first of two rows sharing a UPC and rejects the second (Ids 9 and 101)', () => {
      const results = classify(
        row(9, '731135748917'),
        `101,Otro nombre,731135748917,BEB,BEB-AGU,${DATES}`,
      );

      expect(results[0].status).toBe('valid');
      expect(results[1].status).toBe('rejected');
      expect(results[1].reason).toBe(
        'duplicate UPC 731135748917, first seen at line 2 (Id 9)',
      );
    });

    it('treats the same UPC with a different Id as a conflict', () => {
      const results = classify(row(1, '731135748917'), row(2, '731135748917'));

      expect(results[1].status).toBe('rejected');
    });

    it('allows the same source Id for different products (Id 50)', () => {
      const results = classify(
        row(50, '779694383828'),
        row(50, '641395376723'),
      );

      expect(results.map((r) => r.status)).toEqual(['valid', 'valid']);
    });

    it('does not let a rejected row claim its UPC', () => {
      const results = classify(
        `1,,731135748917,BEB,BEB-AGU,${DATES}`,
        row(2, '731135748917'),
      );

      expect(results.map((r) => r.status)).toEqual(['rejected', 'valid']);
    });
  });

  describe('header', () => {
    it('fails the file when the header is not the expected one', () => {
      expect(() => classifyRecords(parseCsv('Id,Name\n1,Agua\n'))).toThrow(
        CsvParseError,
      );
    });

    it('fails an empty file', () => {
      expect(() => classifyRecords(parseCsv(''))).toThrow(CsvParseError);
    });

    it('reports file line numbers, counting the header as line 1', () => {
      const results = classify(row(1, '795106933306'), row(2, '4.24E+11'));

      expect(results.map((r) => r.line)).toEqual([2, 3]);
    });
  });

  describe('data/productos.csv', () => {
    const csv = readFileSync(
      join(import.meta.dirname, '..', '..', '..', 'data', 'productos.csv'),
      'utf8',
    );
    const results = classifyRecords(parseCsv(csv));

    it('accounts for every source row: nothing is silently dropped', () => {
      expect(results).toHaveLength(120);
      expect(new Set(results.map((r) => r.line)).size).toBe(120);
    });

    it('classifies the rows as the business rules require', () => {
      const count = (status: string) =>
        results.filter((r) => r.status === status).length;

      expect(count('valid')).toBe(107);
      expect(count('duplicate')).toBe(1);
      expect(count('rejected')).toBe(12);
    });

    it('rejects exactly the known anomalous Ids', () => {
      const rejectedIds = results
        .filter((r) => r.status === 'rejected')
        .map((r) => Number(r.sourceId));

      expect(rejectedIds.sort((a, b) => a - b)).toEqual([
        101, 103, 104, 105, 111, 112, 113, 114, 115, 116, 117, 118,
      ]);
    });

    it('loads the normalized rows and the quoted ones (Ids 107, 108, 109, 110)', () => {
      const valid = new Map(
        results
          .filter((r) => r.product)
          .map((r) => [r.product!.sourceId, r.product!]),
      );

      expect(valid.get(107)?.upcCode).toBe('863794026546');
      expect(valid.get(108)?.categoryCode).toBe('LAC');
      expect(valid.get(109)?.upcDescription).toBe(
        'Galletas de Avena, Pasas y Miel 300g',
      );
      expect(valid.get(110)?.upcDescription).toBe(
        'Agua "Premium" Alcalina 600ml',
      );
    });

    it('produces products with unique 12-digit UPCs', () => {
      const upcs = results.flatMap((r) =>
        r.product ? [r.product.upcCode] : [],
      );

      expect(new Set(upcs).size).toBe(upcs.length);
      expect(upcs.every((upc) => /^[0-9]{12}$/.test(upc))).toBe(true);
    });
  });
});
