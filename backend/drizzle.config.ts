import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  driver: 'pg',
  dbCredentials: {
    connectionString: process.env.DATABASE_URL || 'postgresql://chatbot_user:chatbot_password@localhost:5432/chatbot_db',
  },
  verbose: true,
  strict: true,
});