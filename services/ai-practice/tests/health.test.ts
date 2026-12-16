import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/infrastructure/config/env.js';

describe('Health Check', () => {
  it('GET /health returns healthy status', async () => {
    const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
    const app = buildApp(config);

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.code).toBe(0);
    expect(body.message).toBe('ok');
    expect(body.data.service).toBe('ai-practice');
    expect(body.data.status).toBe('healthy');

    await app.close();
  });
});
