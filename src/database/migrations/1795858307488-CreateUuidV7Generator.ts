import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUuidV7Generator1795858307488 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE FUNCTION generate_uuid_v7() RETURNS uuid
      LANGUAGE plpgsql VOLATILE
      SET search_path = pg_catalog
      AS $$
      DECLARE
        timestamp_bytes bytea := int8send(floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint);
        random_bytes bytea := substring(uuid_send(gen_random_uuid()) FROM 7);
      BEGIN
        -- Keep the RFC variant bits and set the version nibble to 7.
        random_bytes := set_byte(random_bytes, 0, (get_byte(random_bytes, 0) & 15) | 112);
        RETURN encode(substring(timestamp_bytes FROM 3) || random_bytes, 'hex')::uuid;
      END;
      $$
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP FUNCTION generate_uuid_v7()');
  }
}
