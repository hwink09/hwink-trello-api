import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';

describe('PostgreSQL integration', () => {
  it('generates UUIDv7 through the Nest connection and closes it', async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app = module.createNestApplication();
    const dataSource = app.get<DataSource>(getDataSourceToken());

    try {
      await app.init();
      expect(dataSource.isInitialized).toBe(true);
      const [row] = await dataSource.query<
        { database_name: string; id: string; timestamp_ms: string }[]
      >(`
        SELECT current_database() AS database_name,
          generate_uuid_v7() AS id,
          floor(extract(epoch FROM clock_timestamp()) * 1000)::text AS timestamp_ms
      `);
      expect(row.database_name).toBe(process.env.DB_NAME?.trim());
      expect(row.id).toMatch(
        /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/,
      );
      const uuidTimestamp = Number.parseInt(
        row.id.slice(0, 13).replace('-', ''),
        16,
      );
      expect(Math.abs(uuidTimestamp - Number(row.timestamp_ms))).toBeLessThan(
        5000,
      );
    } finally {
      await app.close();
    }

    expect(dataSource.isInitialized).toBe(false);
  });
});
