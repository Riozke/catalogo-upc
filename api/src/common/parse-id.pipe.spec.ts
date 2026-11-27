import { BadRequestException } from '@nestjs/common';
import { ParseIdPipe } from './parse-id.pipe.js';

describe('ParseIdPipe', () => {
  const pipe = new ParseIdPipe();

  it('turns a positive integer string into a number', () => {
    expect(pipe.transform('42')).toBe(42);
  });

  it.each(['abc', '0', '-1', '1.5', '1e3', ' 7', '', '12abc'])(
    'rejects %j with a 400',
    (value) => {
      expect(() => pipe.transform(value)).toThrow(BadRequestException);
      expect(() => pipe.transform(value)).toThrow(
        'id must be a positive integer',
      );
    },
  );

  it('keeps an id beyond the integer range as a number, for the service to treat as not found', () => {
    expect(pipe.transform('99999999999')).toBe(99999999999);
  });
});
