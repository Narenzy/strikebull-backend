import request from 'supertest';
import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';

import app from '../app.js';

describe('Admin API authorization', () => {
  const contactId = '507f1f77bcf86cd799439011';

  beforeEach(() => {
    vi.stubEnv('ADMIN_API_KEY', 'local-test-key');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test.each([
    ['get', '/contacts'],
    ['get', `/contacts/${contactId}`],
    ['patch', `/contacts/${contactId}`],
    ['delete', `/contacts/${contactId}`],
  ])('rejects unauthorized %s %s', async (method, path) => {
    const response = await request(app)[method](path);

    expect(response.status).toBe(401);
  });

  test('rejects an invalid API key', async () => {
    const response = await request(app)
      .get('/contacts')
      .set('x-admin-api-key', 'invalid-key');

    expect(response.status).toBe(401);
  });

  test('fails closed when the key is missing', async () => {
    vi.stubEnv('ADMIN_API_KEY', '');

    const response = await request(app).get('/contacts');

    expect(response.status).toBe(503);
  });

  test('keeps health check public', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
  });
});
