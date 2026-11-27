import { parseResetArgs, ResetPasswordError } from './reset-password.js';

describe('parseResetArgs', () => {
  it('reads --username and --password', () => {
    expect(
      parseResetArgs([
        '--username',
        'admin@prueba.local',
        '--password',
        'New1!',
      ]),
    ).toEqual({ username: 'admin@prueba.local', password: 'New1!' });
  });

  it('keeps a password that contains spaces', () => {
    expect(
      parseResetArgs(['--username', 'a', '--password', 'pass word 1']).password,
    ).toBe('pass word 1');
  });

  it('accepts a password that starts with a dash in the --password=<value> form', () => {
    expect(
      parseResetArgs(['--username', 'a', '--password=--dash first']).password,
    ).toBe('--dash first');
  });

  it('explains the --password=<value> form when a dash-leading password is ambiguous', () => {
    expect(() =>
      parseResetArgs(['--username', 'a', '--password', '--dash first']),
    ).toThrow(/--password=<value>/);
  });

  it.each([
    [[]],
    [['--username', 'a']],
    [['--password', 'x']],
    [['--username', '', '--password', 'x']],
    [['--username', 'a', '--password', '']],
    [['--username', '   ', '--password', 'x']],
  ])('rejects missing or empty values: %j', (argv) => {
    expect(() => parseResetArgs(argv)).toThrow(ResetPasswordError);
  });

  it('shows the usage in the error message', () => {
    expect(() => parseResetArgs([])).toThrow(/--username .* --password/);
  });

  it('rejects an unknown option instead of ignoring it', () => {
    expect(() =>
      parseResetArgs(['--username', 'a', '--password', 'b', '--force']),
    ).toThrow(ResetPasswordError);
  });
});
