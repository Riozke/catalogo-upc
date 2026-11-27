import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateProductDto, PatchProductDto } from './product-input.dto.js';

const valid = {
  upcCode: '778100434956',
  upcDescription: 'Milk 1L',
  categoryCode: 'LAC',
  subCategoryCode: 'LAC-LEC',
};

async function problems(
  type: typeof CreateProductDto | typeof PatchProductDto,
  body: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(type, body));
  return errors.flatMap((e) => Object.values(e.constraints ?? {}));
}

describe('CreateProductDto (POST and PUT)', () => {
  it('accepts a complete input', async () => {
    expect(await problems(CreateProductDto, valid)).toEqual([]);
  });

  it.each(['upcCode', 'upcDescription', 'categoryCode', 'subCategoryCode'])(
    'names %s when it is missing',
    async (field) => {
      const body: Record<string, unknown> = { ...valid };
      delete body[field];

      const messages = await problems(CreateProductDto, body);

      expect(messages.length).toBeGreaterThan(0);
      expect(messages.every((m) => m.startsWith(field))).toBe(true);
    },
  );

  it.each(['', '12345678901', '1234567890123', '77810043495a', ' 77810043495'])(
    'rejects the upcCode %j',
    async (upcCode) => {
      expect(
        await problems(CreateProductDto, { ...valid, upcCode }),
      ).not.toEqual([]);
    },
  );

  it('rejects a numeric upcCode: it is an identifier, not a number', async () => {
    const messages = await problems(CreateProductDto, {
      ...valid,
      upcCode: 778100434956,
    });

    expect(messages).not.toEqual([]);
  });

  it.each(['', '   ', '\t\n'])(
    'rejects the blank description %j',
    async (upcDescription) => {
      const messages = await problems(CreateProductDto, {
        ...valid,
        upcDescription,
      });

      expect(messages).toContain('upcDescription should not be empty');
    },
  );

  it('accepts a description of exactly 255 characters and rejects 256', async () => {
    expect(
      await problems(CreateProductDto, {
        ...valid,
        upcDescription: 'a'.repeat(255),
      }),
    ).toEqual([]);
    expect(
      await problems(CreateProductDto, {
        ...valid,
        upcDescription: 'a'.repeat(256),
      }),
    ).not.toEqual([]);
  });

  it('accepts a description with surrounding spaces (the service trims it)', async () => {
    expect(
      await problems(CreateProductDto, {
        ...valid,
        upcDescription: '  Milk 1L  ',
      }),
    ).toEqual([]);
  });
});

describe('PatchProductDto', () => {
  it('accepts any subset, including a single field', async () => {
    expect(await problems(PatchProductDto, { upcDescription: 'New' })).toEqual(
      [],
    );
    expect(await problems(PatchProductDto, { categoryCode: 'BEB' })).toEqual(
      [],
    );
  });

  it('still validates the fields that are sent', async () => {
    expect(await problems(PatchProductDto, { upcCode: '123' })).not.toEqual([]);
    expect(
      await problems(PatchProductDto, { upcDescription: '   ' }),
    ).toContain('upcDescription should not be empty');
    expect(await problems(PatchProductDto, { categoryCode: '' })).not.toEqual(
      [],
    );
  });
});
