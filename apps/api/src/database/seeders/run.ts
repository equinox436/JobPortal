import { sequelize } from '../connection';
import { seedAdminUser } from './002-admin-user';
import { seedSkills } from './001-skills';

/**
 * CLI entry point: `npm run db:seed` (run from apps/api).
 * Seeders are idempotent — run them any time to fill missing reference data.
 */
async function run(): Promise<void> {
  await sequelize.authenticate();
  await seedSkills();
  await seedAdminUser();
  await sequelize.close();
  console.log('Seeders completed');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
