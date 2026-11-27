import { SEED_USERS } from './seed-users.js';

describe('SEED_USERS', () => {
  it('lists usernames already lowercase, as the users table requires', () => {
    for (const { username } of SEED_USERS) {
      expect(username).toBe(username.trim().toLowerCase());
    }
  });
});
