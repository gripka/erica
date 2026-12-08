import { PrismaClient } from '@prisma/client';
import { FastifyInstance } from 'fastify';

export async function registerHealthRoutes(
  app: FastifyInstance,
  prisma: PrismaClient,
): Promise<void> {
  app.get('/health', async (_request, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return reply
        .status(200)
        .header('cache-control', 'no-store')
        .send({
          status: 'ok',
          database: 'connected',
          timestamp: new Date().toISOString(),
        });
    } catch {
      return reply
        .status(503)
        .header('cache-control', 'no-store')
        .send({
          status: 'degraded',
          database: 'disconnected',
          timestamp: new Date().toISOString(),
        });
    }
  });
}
