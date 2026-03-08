import { defineConfig } from 'prisma/config';
import * as dotenv from 'dotenv';

dotenv.config();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    provider: 'postgresql',
    url: process.env.POSTGRES_URL!,
    directUrl: process.env.DIRECT_URL,
  },
});
