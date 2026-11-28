import { jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import type { DataSource, QueryRunner } from 'typeorm';
import { HEALTH_TIMEOUT_MS, HealthService } from './health.service.js';

function build(query: (sql: string) => Promise<unknown>) {
  const runner = {
    connect: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    startTransaction: jest
      .fn<() => Promise<void>>()
      .mockResolvedValue(undefined),
    commitTransaction: jest
      .fn<() => Promise<void>>()
      .mockResolvedValue(undefined),
    rollbackTransaction: jest
      .fn<() => Promise<void>>()
      .mockResolvedValue(undefined),
    release: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    query: jest.fn(query),
    isTransactionActive: true,
  };
  const dataSource = {
    createQueryRunner: () => runner as unknown as QueryRunner,
  } as unknown as DataSource;
  return { service: new HealthService(dataSource), runner };
}

describe('HealthService', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('reports ok when the query succeeds', async () => {
    const { service } = build(() => Promise.resolve([{ '?column?': 1 }]));
    await expect(service.check()).resolves.toEqual({
      status: 'ok',
      db: 'up',
    });
  });

  it('bounds the health query with a statement timeout before SELECT 1', async () => {
    const { service, runner } = build(() => Promise.resolve([]));
    await service.check();
    expect(runner.query.mock.calls.map((call) => call[0])).toEqual([
      `SET LOCAL statement_timeout = ${HEALTH_TIMEOUT_MS}`,
      'SELECT 1',
    ]);
    expect(runner.commitTransaction).toHaveBeenCalledTimes(1);
  });

  it('clears the timer on success so nothing is left pending', async () => {
    const { service } = build(() => Promise.resolve([]));
    await service.check();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('always releases the query runner', async () => {
    const ok = build(() => Promise.resolve([]));
    await ok.service.check();
    expect(ok.runner.release).toHaveBeenCalledTimes(1);

    const failing = build(() => Promise.reject(new Error('boom')));
    await failing.service.check();
    expect(failing.runner.release).toHaveBeenCalledTimes(1);
  });

  it('reports down when the query rejects, and rolls back', async () => {
    const { service, runner } = build(() => Promise.reject(new Error('boom')));
    await expect(service.check()).resolves.toEqual({
      status: 'error',
      db: 'down',
    });
    expect(runner.rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('reports down when the connection fails', async () => {
    const { service, runner } = build(() => Promise.resolve([]));
    runner.connect.mockRejectedValue(new Error('ECONNREFUSED'));
    await expect(service.check()).resolves.toEqual({
      status: 'error',
      db: 'down',
    });
  });

  it('reports down after the timeout when the query never resolves', async () => {
    const { service } = build(() => new Promise(() => undefined));
    const result = service.check();
    await jest.advanceTimersByTimeAsync(HEALTH_TIMEOUT_MS - 1);
    expect(jest.getTimerCount()).toBe(1);
    await jest.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toEqual({ status: 'error', db: 'down' });
    expect(jest.getTimerCount()).toBe(0);
  });

  it('logs the failure but never returns its detail', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn');
    const { service } = build(() =>
      Promise.reject(new Error('password authentication failed for prueba')),
    );
    const result = await service.check();
    expect(JSON.stringify(result)).not.toMatch(/password|prueba|ECONN/);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      'password authentication failed',
    );
  });
});
