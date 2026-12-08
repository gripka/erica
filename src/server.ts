import { buildApp } from './app';
import { loadEnv } from './config/env';
import { disconnectPrisma, getPrismaClient } from './lib/prisma';

async function bootstrap() {
  const env = loadEnv();
  const prisma = getPrismaClient();
  const app = await buildApp({ env, prisma });

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Encerrando servidor...');
    try {
      await app.close();
      await disconnectPrisma();
      process.exit(0);
    } catch (error) {
      app.log.error({ err: error }, 'Erro ao encerrar servidor');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  await app.listen({
    host: env.HOST,
    port: env.APP_PORT,
  });

  app.log.info(
    `Servidor iniciado em http://${env.HOST}:${env.APP_PORT} (provider=${env.WHATSAPP_PROVIDER})`,
  );
}

bootstrap().catch(async (error) => {
  console.error('Falha fatal ao iniciar aplicação:', error);
  await disconnectPrisma();
  process.exit(1);
});
