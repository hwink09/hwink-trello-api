import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PostgresDataSource } from './postgres-data-source.js';
import { TypeOrmConfigService } from './typeorm-config.service.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useClass: TypeOrmConfigService,
      dataSourceFactory: (options) => {
        if (!options) {
          throw new Error('PostgreSQL configuration is missing.');
        }
        return Promise.resolve(new PostgresDataSource(options));
      },
    }),
  ],
})
export class DatabaseModule {}
