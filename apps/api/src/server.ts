import { createApp } from './app';
import { config } from './config';
import { sequelize } from './database/connection';
import { logger } from './utils/logger';

async function bootstrap(): Promise<void> {
  try {
    await sequelize.authenticate();
    logger.info('PostgreSQL connection established');

    const app = createApp();
    app.listen(config.port, () => {
      logger.info(`API listening on http://localhost:${config.port} (${config.nodeEnv})`);
    });
  } catch (err) {
    logger.error({ err }, 'Failed to start API');
    logger.error('Hint: start the database with `docker compose up -d postgres`');
    process.exit(1);
  }
}

void bootstrap();
