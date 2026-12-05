import { sequelize } from './connection';
import { umzug } from './umzug';

/**
 * CLI entry point: `npm run db:migrate [-- --undo]` (run from apps/api).
 */
async function run(): Promise<void> {
  const undo = process.argv.includes('--undo');

  await sequelize.authenticate();

  if (undo) {
    const reverted = await umzug.down();
    console.log(reverted.length ? `Rolled back: ${reverted.map((m) => m.name).join(', ')}` : 'Nothing to roll back');
  } else {
    const applied = await umzug.up();
    console.log(applied.length ? `Applied: ${applied.map((m) => m.name).join(', ')}` : 'No pending migrations');
  }

  await sequelize.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
