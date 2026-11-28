import { requireDevelopmentSeed } from './seed-users.js';

describe('user seed execution mode', () => {
  it.each(['production', 'test', undefined])('rejects %s', (mode) => {
    expect(() => requireDevelopmentSeed(mode)).toThrow('NODE_ENV=development');
  });

  it('allows an explicit development mode', () => {
    expect(() => requireDevelopmentSeed('development')).not.toThrow();
  });
});
