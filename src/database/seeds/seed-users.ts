import { parseArgs } from 'node:util';
import type { EntityManager } from 'typeorm';
import { UserRole } from '../../app/user/user-role.enum.js';

const users = [
  { name: 'Hwink Admin', email: 'admin@example.test', role: UserRole.ADMIN },
  { name: 'Minh Nguyen', email: 'minh@example.test', role: UserRole.CLIENT },
  { name: 'Alex Morgan', email: 'alex@example.test', role: UserRole.CLIENT },
  { name: 'Jordan Lee', email: 'jordan@example.test', role: UserRole.CLIENT },
  { name: 'Taylor Smith', email: 'taylor@example.test', role: UserRole.CLIENT },
];

export function requireDevelopmentSeed(nodeEnv: string | undefined): void {
  if (nodeEnv !== 'development') {
    throw new Error('User seed requires NODE_ENV=development.');
  }
}

export async function insertDevelopmentUsers(
  manager: EntityManager,
): Promise<number> {
  const values = users.map((_, index) => {
    const column = index * 3;
    return `($${column + 1}, $${column + 2}, $${column + 3}, true)`;
  });
  const inserted = await manager.query<{ id: string }[]>(
    `INSERT INTO "user" ("name", "email", "role", "email_verified")
     VALUES ${values.join(', ')}
     ON CONFLICT ("email") DO NOTHING
     RETURNING "id"`,
    users.flatMap(({ name, email, role }) => [name, email, role]),
  );
  return inserted.length;
}

async function main() {
  requireDevelopmentSeed(process.env.NODE_ENV);
  const { values } = parseArgs({ options: { database: { type: 'string' } } });
  if (!values.database) {
    throw new Error(
      'Pass --database with the authorized development database name.',
    );
  }

  const { default: dataSource } = await import('../data-source.js');
  if (dataSource.options.database !== values.database) {
    throw new Error('The authorized database name must match DB_NAME.');
  }

  await dataSource.initialize();
  try {
    const inserted = await insertDevelopmentUsers(dataSource.manager);
    console.log(`Development users inserted: ${inserted}`);
  } catch {
    throw new Error(
      'User seed failed. Check the database permissions and migrations.',
    );
  } finally {
    await dataSource.destroy();
  }
}

if (import.meta.main) {
  await main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'User seed failed.');
    process.exitCode = 1;
  });
}
