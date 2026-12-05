import { SequelizeStorage, Umzug } from 'umzug';
import { sequelize } from './connection';

/**
 * Umzug migration runner. Migrations are TypeScript files exporting
 * `up`/`down` and run through tsx — no build step required.
 *
 *   npm run db:migrate          # apply pending migrations
 *   npm run db:migrate:undo     # roll back the last migration
 */
export const umzug = new Umzug({
  migrations: {
    glob: 'src/database/migrations/*.ts',
  },
  context: sequelize.getQueryInterface(),
  storage: new SequelizeStorage({ sequelize, tableName: 'sequelize_meta' }),
  logger: console,
});
