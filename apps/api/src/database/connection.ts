import { Sequelize } from 'sequelize';
import { config } from '../config';
import { logger } from '../utils/logger';

/**
 * Single Sequelize instance shared by all models. The database URL comes
 * from apps/api/.env (see .env.example) — locally that's the PostgreSQL
 * container from docker-compose.yml.
 */
export const sequelize = new Sequelize(config.databaseUrl, {
  dialect: 'postgres',
  logging: config.nodeEnv === 'development' ? (msg) => logger.debug(msg) : false,
  define: {
    // snake_case columns + timestamps for every table
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
});
