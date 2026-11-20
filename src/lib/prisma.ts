import { PrismaClient } from "@prisma/client";

// Reaproveita a instância em dev (HMR) para não abrir conexões demais.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
