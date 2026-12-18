import { PrismaClient } from '@prisma/client';

export type AdminCliAction = 'grant' | 'revoke';

export interface AdminCliResult {
  ok: boolean;
  message: string;
  professionalId?: string;
  email?: string;
  role?: 'professional' | 'admin';
  accountStatus?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseAdminCliArgs(
  argv: string[],
): { action: AdminCliAction; email: string } | { error: string } {
  const cleaned = argv.filter((arg) => arg !== '--');
  const rawAction = cleaned[0]?.trim().toLowerCase();
  const rawEmail = cleaned[1]?.trim().toLowerCase();

  if (rawAction !== 'grant' && rawAction !== 'revoke') {
    return {
      error:
        'Uso inválido. Execute: npm run admin:grant -- <email> ou npm run admin:revoke -- <email>',
    };
  }

  if (!rawEmail || !EMAIL_PATTERN.test(rawEmail)) {
    return {
      error: 'Informe um endereço de e-mail válido da conta profissional cadastrada.',
    };
  }

  return { action: rawAction, email: rawEmail };
}

export async function runAdminCliCommand(
  prisma: PrismaClient,
  argv: string[],
): Promise<AdminCliResult> {
  const parsed = parseAdminCliArgs(argv);
  if ('error' in parsed) {
    return { ok: false, message: parsed.error };
  }

  const { action, email } = parsed;
  const professional = await prisma.professional.findFirst({
    where: {
      email: {
        equals: email,
        mode: 'insensitive',
      },
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      accountStatus: true,
      approvedAt: true,
      isActive: true,
    },
  });

  if (!professional) {
    return {
      ok: false,
      message: `Nenhuma conta profissional encontrada para o e-mail "${email}". Faça o primeiro login pelo Google antes de conceder acesso administrativo.`,
    };
  }

  if (!professional.isActive) {
    return {
      ok: false,
      message: `A conta "${professional.email ?? email}" está desativada (is_active=false) e não pode ser alterada por este comando.`,
    };
  }

  if (action === 'grant') {
    const now = new Date();
    const alreadyActiveAdmin =
      professional.role === 'admin' && professional.accountStatus === 'active';

    if (alreadyActiveAdmin) {
      return {
        ok: true,
        message: `A conta "${professional.email ?? email}" já possui papel de administrador ativo.`,
        professionalId: professional.id,
        email: professional.email ?? email,
        role: 'admin',
        accountStatus: 'active',
      };
    }

    await prisma.professional.update({
      where: { id: professional.id },
      data: {
        role: 'admin',
        accountStatus: 'active',
        approvedAt: professional.approvedAt ?? now,
      },
    });

    await prisma.adminAuditLog.create({
      data: {
        adminUserId: null,
        action: 'grant_admin',
        targetProfessionalId: professional.id,
        targetEmail: professional.email ?? email,
        metadata: {
          via: 'cli',
          previousRole: professional.role,
          previousStatus: professional.accountStatus,
        },
        ipMasked: 'cli',
        userAgentSummary: 'admin-cli',
      },
    });

    return {
      ok: true,
      message: `Permissão de administrador concedida com sucesso para "${professional.email ?? email}".`,
      professionalId: professional.id,
      email: professional.email ?? email,
      role: 'admin',
      accountStatus: 'active',
    };
  }

  // action === 'revoke'
  if (professional.role !== 'admin') {
    return {
      ok: true,
      message: `A conta "${professional.email ?? email}" já possui papel profissional comum.`,
      professionalId: professional.id,
      email: professional.email ?? email,
      role: 'professional',
      accountStatus: professional.accountStatus,
    };
  }

  const activeAdminsCount = await prisma.professional.count({
    where: {
      role: 'admin',
      accountStatus: 'active',
      isActive: true,
    },
  });

  if (professional.accountStatus === 'active' && activeAdminsCount <= 1) {
    return {
      ok: false,
      message:
        'Operação bloqueada: não é possível revogar o último administrador ativo do sistema.',
    };
  }

  await prisma.professional.update({
    where: { id: professional.id },
    data: {
      role: 'professional',
    },
  });

  await prisma.adminAuditLog.create({
    data: {
      adminUserId: null,
      action: 'revoke_admin',
      targetProfessionalId: professional.id,
      targetEmail: professional.email ?? email,
      metadata: {
        via: 'cli',
        previousRole: 'admin',
      },
      ipMasked: 'cli',
      userAgentSummary: 'admin-cli',
    },
  });

  return {
    ok: true,
    message: `Permissão de administrador revogada com sucesso de "${professional.email ?? email}".`,
    professionalId: professional.id,
    email: professional.email ?? email,
    role: 'professional',
    accountStatus: professional.accountStatus,
  };
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const result = await runAdminCliCommand(prisma, process.argv.slice(2));
    if (result.ok) {
      console.log(result.message);
      process.exitCode = 0;
    } else {
      console.error(result.message);
      process.exitCode = 1;
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Erro desconhecido';
    console.error(`Falha ao executar comando administrativo: ${msg}`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  void main();
}
