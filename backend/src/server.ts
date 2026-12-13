import { createApp } from "./app";
import { getContainer } from "./container/container";
import { env, validateServerEnv } from "./config/env";
import { seedAdminUser } from "./utils/seedAdmin";
import { connectPrisma, disconnectPrisma } from "./database/prisma";

async function bootstrap() {
  validateServerEnv();

  const container = getContainer();

  if (container.mode === "prisma") {
    try {
      await connectPrisma();
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Unable to connect to PostgreSQL. Check DATABASE_URL and that the database is running.", error);
      throw error;
    }
  }

  await seedAdminUser(container.userRepository);

  const app = createApp(container);
  const server = app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`API server listening on port ${env.port} (${container.mode} repositories)`);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    // eslint-disable-next-line no-console
    console.log(`Received ${signal}. Shutting down...`);
    server.close(async () => {
      if (container.mode === "prisma") {
        await disconnectPrisma();
      }
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Failed to start server", err);
  process.exit(1);
});
