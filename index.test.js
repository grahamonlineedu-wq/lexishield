const { createApp, startServer } = require('./index');

describe('LexiShield Module', () => {
  test('exports createApp function', () => {
    expect(typeof createApp).toBe('function');
  });

  test('exports startServer function', () => {
    expect(typeof startServer).toBe('function');
  });

  test('createApp throws error without DATABASE_URL', () => {
    expect(() => {
      createApp({ GROQ_API_KEY: 'test-key' });
    }).toThrow('DATABASE_URL is required');
  });

  test('createApp throws error without GROQ_API_KEY', () => {
    expect(() => {
      createApp({ DATABASE_URL: 'postgres://test' });
    }).toThrow('GROQ_API_KEY is required');
  });

  test('createApp returns Express app when config is valid', () => {
    const app = createApp({
      DATABASE_URL: 'postgres://test',
      GROQ_API_KEY: 'gsk_test'
    });
    expect(app).toBeDefined();
    expect(typeof app.listen).toBe('function');
  });
});
