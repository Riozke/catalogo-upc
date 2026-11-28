import { jest } from '@jest/globals';
import type { Response } from 'express';
import { HealthController } from './health.controller.js';
import type { HealthResult, HealthService } from './health.service.js';

function build(result: HealthResult) {
  const service = {
    check: jest.fn<() => Promise<HealthResult>>().mockResolvedValue(result),
  } as unknown as HealthService;
  const res = {
    status: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
  };
  return {
    controller: new HealthController(service),
    res,
    asResponse: res as unknown as Response,
  };
}

describe('HealthController', () => {
  it('answers 200 with no-store when the database is up', async () => {
    const { controller, res, asResponse } = build({
      status: 'ok',
      db: 'up',
    });
    await expect(controller.check(asResponse)).resolves.toEqual({
      status: 'ok',
      db: 'up',
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
  });

  it('answers 503 with no-store when the database is down', async () => {
    const { controller, res, asResponse } = build({
      status: 'error',
      db: 'down',
    });
    await expect(controller.check(asResponse)).resolves.toEqual({
      status: 'error',
      db: 'down',
    });
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
  });
});
