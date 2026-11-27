import { CsvParseError, parseCsv } from './csv-parser.js';

describe('parseCsv', () => {
  it('splits plain records into fields and tracks line numbers', () => {
    const records = parseCsv('a,b,c\n1,2,3\n4,5,6\n');

    expect(records.map((r) => r.fields)).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
      ['4', '5', '6'],
    ]);
    expect(records.map((r) => r.line)).toEqual([1, 2, 3]);
    expect(records[1].raw).toBe('1,2,3');
    expect(records[1].malformed).toBeNull();
  });

  it('keeps commas inside quoted fields (Id 109)', () => {
    const [record] = parseCsv(
      '109,"Galletas de Avena, Pasas y Miel 300g",310341316471\n',
    );

    expect(record.fields).toEqual([
      '109',
      'Galletas de Avena, Pasas y Miel 300g',
      '310341316471',
    ]);
  });

  it('unescapes doubled quotes inside quoted fields (Id 110)', () => {
    const [record] = parseCsv('110,"Agua ""Premium"" Alcalina 600ml",525\n');

    expect(record.fields[1]).toBe('Agua "Premium" Alcalina 600ml');
  });

  it('keeps line breaks inside quotes and counts them for later lines', () => {
    const records = parseCsv('1,"two\nlines",x\n2,y,z\n');

    expect(records[0].fields[1]).toBe('two\nlines');
    expect(records[0].raw).toBe('1,"two\nlines",x');
    expect(records[1].line).toBe(3);
  });

  it('accepts CRLF endings and a missing final newline', () => {
    const records = parseCsv('a,b\r\n1,2\r\n3,4');

    expect(records.map((r) => r.fields)).toEqual([
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ]);
    expect(records[1].raw).toBe('1,2');
  });

  it('strips a UTF-8 byte order mark', () => {
    const [header] = parseCsv('﻿Id,Name\n');

    expect(header.fields[0]).toBe('Id');
  });

  it('keeps empty fields, including a trailing one', () => {
    const [record] = parseCsv('111,,276,\n');

    expect(record.fields).toEqual(['111', '', '276', '']);
  });

  it('splits on an unquoted comma, so Id 118 gets an extra field', () => {
    const [record] = parseCsv('118,Cereal 500g, Pack 2,930103105183,SNK\n');

    expect(record.fields).toHaveLength(5);
    expect(record.fields[2]).toBe(' Pack 2');
  });

  it('skips blank lines', () => {
    const records = parseCsv('a\n\nb\n');

    expect(records.map((r) => r.line)).toEqual([1, 3]);
  });

  it('flags text after a closing quote instead of dropping the record', () => {
    const [record] = parseCsv('1,"abc"def,3\n');

    expect(record.malformed).toMatch(/closing quote/);
    expect(record.fields).toEqual(['1', 'abcdef', '3']);
  });

  it('fails the whole file when a quote is never closed', () => {
    expect(() => parseCsv('1,"never closed\n2,3\n')).toThrow(CsvParseError);
  });

  it('returns no records for an empty file', () => {
    expect(parseCsv('')).toEqual([]);
  });
});
