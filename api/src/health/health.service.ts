import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

export const HEALTH_TIMEOUT_MS = 2000;

export interface HealthResult {
  status: 'ok' | 'error';
  db: 'up' | 'down';
}

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly dataSource: DataSource) {}

  // Never throws: a failure is logged here and reported as db "down", so the
  // body carries no error detail (HU-BE-E2 Q-1).
  async check(): Promise<HealthResult> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () =>
          reject(new Error(`health check exceeded ${HEALTH_TIMEOUT_MS} ms`)),
        HEALTH_TIMEOUT_MS,
      );
    });
    try {
      await Promise.race([this.probe(), timeout]);
      return { status: 'ok', db: 'up' };
    } catch (error) {
      this.logger.warn(
        `database health check failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { status: 'error', db: 'down' };
    } finally {
      clearTimeout(timer);
    }
  }

  // Promise.race does not cancel the query, so PostgreSQL itself aborts it
  // after the same limit; SET LOCAL ends with the transaction and touches no
  // other query (HU-BE-E2 Q-3).
  private async probe(): Promise<void> {
    const runner = this.dataSource.createQueryRunner();
    try {
      await runner.connect();
      await runner.startTransaction();
      await runner.query(`SET LOCAL statement_timeout = ${HEALTH_TIMEOUT_MS}`);
      await runner.query('SELECT 1');
      await runner.commitTransaction();
    } catch (error) {
      if (runner.isTransactionActive) {
        await runner.rollbackTransaction().catch(() => undefined);
      }
      throw error;
    } finally {
      await runner.release().catch(() => undefined);
    }
  }
}
