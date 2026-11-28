import { DataSource } from 'typeorm';

export class PostgresDataSource extends DataSource {
  override async initialize(): Promise<this> {
    try {
      return await super.initialize();
    } catch {
      // Driver errors can include connection details that Nest and the CLI log.
      throw new Error(
        'PostgreSQL initialization failed. Check the DB_* settings, database availability, and entity mappings.',
      );
    }
  }
}
