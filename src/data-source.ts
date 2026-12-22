import 'reflect-metadata';
import { DataSource } from 'typeorm';

// Loaded for the TypeORM CLI only (the Nest app uses ConfigModule instead).
try {
  process.loadEnvFile();
} catch {
  /* no .env file – rely on real environment variables */
}

/**
 * TypeORM CLI data source used for migrations:
 *   npm run migration:generate -- src/migrations/<Name>
 *   npm run migration:run
 *   npm run migration:revert
 * Prefers MIGRATION_DATABASE_URL (direct connection, port 5432) over the pooler URL.
 */
export default new DataSource({
  type: 'postgres',
  url: process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false },
  entities: [__dirname + '/**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
});
