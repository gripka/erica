import { AppointmentModality, AppointmentStatus } from '@prisma/client';
import { DateTime } from 'luxon';
import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_CFP_DOCUMENT_TEMPLATES,
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_LABELS,
  renderDocumentVariables,
} from '../src/modules/clinical/document-templates';
import {
  buildAnnualIrpfStatementPdf,
  buildAnnualReceitaSaudePdf,
} from '../src/modules/finance/receita-saude-pdf';
import {
  computeDaysUntilExpiry,
  isPackageExpiredForZone,
  PackagesService,
} from '../src/modules/packages/packages.service';
import { PanelService } from '../src/modules/panel/panel.service';

const PROF_ID = '11111111-1111-4111-8111-111111111111';
const PAT_ID = '22222222-2222-4222-8222-222222222222';
const PKG_ID = '33333333-3333-4333-8333-333333333333';
const APPT_ID = '44444444-4444-4444-8444-444444444444';

function makeInMemoryPackagePrisma(initialPkg: Record<string, any>) {
  let pkg = { ...initialPkg };
  const events: Array<Record<string, any>> = [];
  const appointments = new Map<string, Record<string, any>>();
  let seq = 0;

  const tx: any = {
    $queryRaw: vi.fn(async () => [{ id: pkg.id }]),
    patientPackage: {
      findMany: vi.fn(async (args: any) => {
        if (args?.where?.id && args.where.id !== pkg.id) return [];
        const statusFilter = args?.where?.status;
        if (statusFilter?.in && !statusFilter.in.includes(pkg.status)) return [];
        return [{ ...pkg }];
      }),
      findFirst: vi.fn(async (args: any) => {
        if (args?.where?.id && args.where.id !== pkg.id) return null;
        if (args?.where?.status && args.where.status !== pkg.status) return null;
        return { ...pkg };
      }),
      update: vi.fn(async (args: any) => {
        pkg = { ...pkg, ...args.data };
        return { ...pkg };
      }),
      updateMany: vi.fn(async (args: any) => {
        if (args?.where?.id && args.where.id !== pkg.id) return { count: 0 };
        pkg = { ...pkg, ...args.data };
        return { count: 1 };
      }),
    },
    patientPackageEvent: {
      findMany: vi.fn(async (args: any) => {
        const filtered = events.filter((ev) => {
          if (args?.where?.packageId && ev.packageId !== args.where.packageId) return false;
          if (args?.where?.appointmentId && ev.appointmentId !== args.where.appointmentId) return false;
          if (args?.where?.eventType?.in && !args.where.eventType.in.includes(ev.eventType)) return false;
          if (typeof args?.where?.eventType === 'string' && ev.eventType !== args.where.eventType) return false;
          return true;
        });
        if (args?.orderBy?.createdAt === 'desc') {
          return filtered.slice().sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        }
        return filtered;
      }),
      findFirst: vi.fn(async (args: any) =>
        events.find((ev) => {
          if (args?.where?.packageId && ev.packageId !== args.where.packageId) return false;
          if (args?.where?.appointmentId && ev.appointmentId !== args.where.appointmentId) return false;
          if (args?.where?.eventType && ev.eventType !== args.where.eventType) return false;
          return true;
        }) ?? null,
      ),
      create: vi.fn(async (args: any) => {
        seq += 1;
        const row = {
          id: `ev-${seq}`,
          createdAt: new Date(Date.UTC(2026, 5, 15, 12, 0, seq)),
          ...args.data,
        };
        events.push(row);
        return row;
      }),
    },
    appointment: {
      update: vi.fn(async (args: any) => {
        const cur = appointments.get(args.where.id) ?? { id: args.where.id };
        const next = { ...cur, ...args.data };
        appointments.set(args.where.id, next);
        return next;
      }),
    },
  };

  return {
    tx,
    svc: new PackagesService(tx),
    getPackage: () => ({ ...pkg }),
    getEvents: () => events.slice(),
    setAppointment: (id: string, data: Record<string, any>) => appointments.set(id, { id, ...data }),
    getAppointment: (id: string) => appointments.get(id),
  };
}

describe('Onda 3B — Pacotes blindados, Extrato Anual IRPF / Receita Saúde e Templates CFP/Anamnese', () => {
  it('detecta validade real no fuso do profissional e alerta pacotes próximos do vencimento (<= 14 dias) ou com 1 crédito', () => {
    const now = new Date('2026-06-15T15:00:00.000Z');
    const zone = 'America/Sao_Paulo';
    const pkgSvc = new PackagesService({} as any);

    expect(isPackageExpiredForZone(new Date('2026-06-14T00:00:00.000Z'), zone, now)).toBe(true);
    expect(isPackageExpiredForZone('2026-06-14', zone, now)).toBe(true);
    expect(isPackageExpiredForZone(new Date('2026-06-15T00:00:00.000Z'), zone, now)).toBe(false);
    expect(computeDaysUntilExpiry(new Date('2026-06-25T00:00:00.000Z'), zone, now)).toBe(10);

    const expiring = pkgSvc.serializePackage(
      {
        id: PKG_ID,
        name: 'Pacote 4 sessões',
        totalSessions: 4,
        usedSessions: 3,
        replacementCredits: 0,
        totalPriceCents: 60000,
        paymentStatus: 'PAID',
        paymentMethod: 'PIX',
        status: 'ACTIVE',
        validUntil: new Date('2026-06-25T00:00:00.000Z'),
        createdAt: new Date('2026-05-25T00:00:00.000Z'),
        updatedAt: new Date('2026-06-01T00:00:00.000Z'),
      },
      [],
      { timezone: zone, now },
    );
    expect(expiring.isExpired).toBe(false);
    expect(expiring.isExpiringSoon).toBe(true);
    expect(expiring.daysUntilExpiry).toBe(10);
    expect(expiring.expiryWarning).toContain('10 dias');
    expect(expiring.lowBalanceWarning).toContain('1 crédito');

    const renewed = pkgSvc.computeRenewedValidUntil(
      {
        createdAt: new Date('2026-05-01T12:00:00.000Z'),
        validUntil: new Date('2026-05-31T00:00:00.000Z'),
      },
      zone,
      now,
    );
    expect(renewed).not.toBeNull();
    expect(DateTime.fromJSDate(renewed!, { zone: 'UTC' }).toISODate()).toBe('2026-07-15');
  });

  it('transiciona pacote vencido para EXPIRED e bloqueia consumo com 409', async () => {
    const store = makeInMemoryPackagePrisma({
      id: PKG_ID,
      professionalId: PROF_ID,
      patientId: PAT_ID,
      name: 'Pacote Vencido',
      totalSessions: 4,
      usedSessions: 1,
      replacementCredits: 0,
      status: 'ACTIVE',
      validUntil: new Date('2026-06-01T00:00:00.000Z'),
    });

    await expect(
      store.svc.consumeForAppointment(store.tx, {
        professionalId: PROF_ID,
        patientId: PAT_ID,
        appointmentId: APPT_ID,
        preferredPackageId: PKG_ID,
        timezone: 'America/Sao_Paulo',
        now: new Date('2026-06-15T12:00:00.000Z'),
        throwOnExpiredPreferred: true,
      }),
    ).rejects.toMatchObject({ statusCode: 409 });

    expect(store.getPackage().status).toBe('EXPIRED');
  });

  it('executa estorno idempotente ao reverter COMPLETED -> CONFIRMED e revoga crédito ao sair de NO_SHOW isenta', async () => {
    const now = new Date('2026-06-15T12:00:00.000Z');
    const store = makeInMemoryPackagePrisma({
      id: PKG_ID,
      professionalId: PROF_ID,
      patientId: PAT_ID,
      name: 'Pacote 4 sessões',
      totalSessions: 4,
      usedSessions: 3,
      replacementCredits: 0,
      status: 'ACTIVE',
      validUntil: new Date('2026-07-30T00:00:00.000Z'),
    });
    store.setAppointment(APPT_ID, { packageId: PKG_ID });

    // Consume last credit -> package COMPLETED (4/4)
    const consumed = await store.svc.consumeForAppointment(store.tx, {
      professionalId: PROF_ID,
      patientId: PAT_ID,
      appointmentId: APPT_ID,
      preferredPackageId: PKG_ID,
      timezone: 'America/Sao_Paulo',
      now,
    });
    expect(consumed).not.toBeNull();
    expect(store.getPackage().usedSessions).toBe(4);
    expect(store.getPackage().status).toBe('COMPLETED');

    // Revert COMPLETED -> CONFIRMED: refunds session and reopens package
    const rev1 = await store.svc.revertForAppointment(store.tx, {
      professionalId: PROF_ID,
      appointmentId: APPT_ID,
      packageId: PKG_ID,
      timezone: 'America/Sao_Paulo',
      now,
    });
    expect(rev1?.refundedSession).toBe(true);
    expect(rev1?.reopened).toBe(true);
    expect(store.getPackage().usedSessions).toBe(3);
    expect(store.getPackage().status).toBe('ACTIVE');

    // Idempotent second revert does nothing
    const rev2 = await store.svc.revertForAppointment(store.tx, {
      professionalId: PROF_ID,
      appointmentId: APPT_ID,
      packageId: PKG_ID,
      timezone: 'America/Sao_Paulo',
      now,
    });
    expect(rev2?.refundedSession).toBe(false);
    expect(store.getPackage().usedSessions).toBe(3);

    // Grant excused NO_SHOW replacement credit, then revoke on revert
    const granted = await store.svc.grantReplacementCredit(store.tx, {
      professionalId: PROF_ID,
      appointmentId: APPT_ID,
      packageId: PKG_ID,
      note: 'Falta isenta',
    });
    expect(granted?.replacementCredits).toBe(1);
    expect(store.getPackage().replacementCredits).toBe(1);

    const rev3 = await store.svc.revertForAppointment(store.tx, {
      professionalId: PROF_ID,
      appointmentId: APPT_ID,
      packageId: PKG_ID,
      timezone: 'America/Sao_Paulo',
      now,
    });
    expect(rev3?.revokedGrantedCredit).toBe(true);
    expect(store.getPackage().replacementCredits).toBe(0);
  });

  it('renova pacote em 1 clique clonando configurações e revinculando sessões futuras pendentes', async () => {
    const oldPkg = {
      id: PKG_ID,
      professionalId: PROF_ID,
      patientId: PAT_ID,
      name: 'Pacote Mensal 4x',
      totalSessions: 4,
      usedSessions: 4,
      replacementCredits: 0,
      totalPriceCents: 64000,
      paymentStatus: 'PAID',
      paymentMethod: 'PIX',
      status: 'COMPLETED',
      createdAt: new Date('2026-05-01T12:00:00.000Z'),
      updatedAt: new Date('2026-05-20T12:00:00.000Z'),
      validUntil: new Date('2026-05-31T00:00:00.000Z'),
    };
    let createdData: Record<string, any> | null = null;
    const tx: any = {
      $queryRaw: vi.fn(async () => [{ id: PKG_ID }]),
      patientPackage: {
        findFirst: vi.fn(async () => oldPkg),
        create: vi.fn(async (args: any) => {
          createdData = args.data;
          return {
            id: '55555555-5555-4555-8555-555555555555',
            createdAt: new Date('2026-06-15T12:00:00.000Z'),
            updatedAt: new Date('2026-06-15T12:00:00.000Z'),
            ...args.data,
            events: [],
          };
        }),
      },
      appointment: {
        updateMany: vi.fn(async () => ({ count: 2 })),
      },
    };
    const prismaMock: any = {
      professional: {
        findUnique: vi.fn(async () => ({ id: PROF_ID, isActive: true, timezone: 'America/Sao_Paulo' })),
      },
      patientPackage: tx.patientPackage,
      $transaction: vi.fn(async (fn: any) => fn(tx)),
    };
    const svc = new PanelService(prismaMock, {} as any, {} as any, {
      clinicalCipher: null,
    });
    const res = await svc.renewPatientPackage(PROF_ID, PKG_ID, {
      relinkFutureAppointments: true,
    });
    expect(res.relinkedAppointmentsCount).toBe(2);
    expect(createdData?.totalSessions).toBe(4);
    expect(createdData?.totalPriceCents).toBe(64000);
    expect(createdData?.paymentStatus).toBe('PENDING');
    expect(res.package.status).toBe('ACTIVE');
  });

  it('consolida Extrato Anual IRPF e Receita Saúde sem dupla contagem de pacote, separando beneficiário x pagador e alertando CPFs ausentes', async () => {
    const patientWithGuardian = {
      id: PAT_ID,
      name: 'Lucas Menor',
      cpf: '52998224725',
      hasFinancialGuardian: true,
      financialGuardianName: 'Mariana Mãe',
      financialGuardianCpf: '11144477735',
      financialGuardianRelationship: 'Mãe',
      financialResponsibleCpf: null,
      guardianName: null,
      guardianCpf: null,
      guardianRelationship: null,
    };
    const patientMissingCpf = {
      id: '99999999-9999-4999-8999-999999999999',
      name: 'João Sem CPF',
      cpf: null,
      hasFinancialGuardian: false,
      financialGuardianName: null,
      financialGuardianCpf: null,
      financialGuardianRelationship: null,
      financialResponsibleCpf: null,
      guardianName: null,
      guardianCpf: null,
      guardianRelationship: null,
    };

    const prismaMock: any = {
      professional: {
        findUnique: vi.fn(async () => ({
          id: PROF_ID,
          isActive: true,
          name: 'Dra. Beatriz Nunes',
          displayName: 'Dra. Beatriz Nunes',
          crp: '06/98765',
          timezone: 'America/Sao_Paulo',
          defaultSessionPriceCents: 20000,
        })),
      },
      patient: {
        findFirst: vi.fn(async () => patientWithGuardian),
      },
      appointment: {
        findMany: vi.fn(async () => [
          {
            id: 'a-1',
            patientId: PAT_ID,
            startsAt: new Date('2026-02-10T14:00:00.000Z'),
            paidAt: new Date('2026-02-10T15:00:00.000Z'),
            paymentStatus: 'PAID',
            paymentMethod: 'PIX',
            priceCents: 20000,
            status: AppointmentStatus.COMPLETED,
            modality: AppointmentModality.ONLINE,
            patient: patientWithGuardian,
          },
          // Paid via PACKAGE -> MUST NOT double count
          {
            id: 'a-2',
            patientId: PAT_ID,
            startsAt: new Date('2026-03-10T14:00:00.000Z'),
            paidAt: new Date('2026-03-10T15:00:00.000Z'),
            paymentStatus: 'PAID',
            paymentMethod: 'PACKAGE',
            priceCents: 20000,
            status: AppointmentStatus.COMPLETED,
            modality: AppointmentModality.ONLINE,
            patient: patientWithGuardian,
          },
          {
            id: 'a-3',
            patientId: patientMissingCpf.id,
            startsAt: new Date('2026-04-12T14:00:00.000Z'),
            paidAt: new Date('2026-04-12T15:00:00.000Z'),
            paymentStatus: 'PAID',
            paymentMethod: 'CARD',
            priceCents: 18000,
            status: AppointmentStatus.COMPLETED,
            modality: AppointmentModality.IN_PERSON,
            patient: patientMissingCpf,
          },
        ]),
      },
      patientPackage: {
        findMany: vi.fn(async () => [
          {
            id: PKG_ID,
            patientId: PAT_ID,
            name: 'Pacote Março 4x',
            totalSessions: 4,
            totalPriceCents: 72000,
            paymentStatus: 'PAID',
            paymentMethod: 'PIX',
            paidAt: new Date('2026-03-01T12:00:00.000Z'),
            createdAt: new Date('2026-03-01T12:00:00.000Z'),
            patient: patientWithGuardian,
          },
        ]),
      },
    };

    const svc = new PanelService(prismaMock, {} as any, {} as any, {
      clinicalCipher: null,
    });

    const annualRs = await svc.getReceitaSaudeAnnualReport(PROF_ID, 2026);
    // 20000 + 72000 (pkg) + 18000 = 110000 (a-2 PACKAGE skipped!)
    expect(annualRs.totalCents).toBe(110000);
    expect(annualRs.count).toBe(3);
    expect(annualRs.monthlySubtotals).toHaveLength(12);
    expect(annualRs.monthlySubtotals[1]?.totalCents).toBe(20000);
    expect(annualRs.monthlySubtotals[2]?.totalCents).toBe(72000);
    expect(annualRs.monthlySubtotals[3]?.totalCents).toBe(18000);
    expect(annualRs.missingCpfWarnings).toHaveLength(1);
    expect(annualRs.missingCpfWarnings[0]?.fixUrl).toBe(
      `/painel/pacientes/${patientMissingCpf.id}?aba=dados`,
    );

    const csv = svc.formatReceitaSaudeAnnualCsv(annualRs);
    expect(csv).toContain('Mariana Mãe');
    expect(csv).toContain('Lucas Menor');
    expect(csv).toContain('720,00');

    const annualRsPdf = buildAnnualReceitaSaudePdf({
      year: annualRs.year,
      professionalName: annualRs.professionalName,
      professionalCrp: annualRs.professionalCrp,
      generatedAtLabel: annualRs.generatedAtLabel,
      totalCount: annualRs.count,
      totalCents: annualRs.totalCents,
      totalFormatted: annualRs.totalFormatted,
      monthlySubtotals: annualRs.monthlySubtotals,
      payerTotals: annualRs.payerTotals,
      missingCpfCount: annualRs.missingCpfWarnings.length,
    });
    expect(annualRsPdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    const irpfStmt = await svc.getAnnualIrpfStatement(PROF_ID, { patientId: PAT_ID, year: 2026 });
    expect(irpfStmt.patientName).toBe('Lucas Menor');
    expect(irpfStmt.payerName).toBe('Mariana Mãe');
    expect(irpfStmt.monthlySubtotals).toHaveLength(12);
    expect(irpfStmt.entries.length).toBeGreaterThanOrEqual(2);

    const irpfPdf = buildAnnualIrpfStatementPdf(irpfStmt);
    expect(irpfPdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('inclui 6o modelo padrão PARECER_PSICOLOGICO (CFP 06/2019) e renderiza as 4 novas variáveis de documento', () => {
    expect(DOCUMENT_CATEGORIES).toContain('PARECER_PSICOLOGICO');
    expect(DOCUMENT_CATEGORY_LABELS.PARECER_PSICOLOGICO).toBe('Parecer psicológico');

    const parecer = DEFAULT_CFP_DOCUMENT_TEMPLATES.find(
      (t) => t.category === 'PARECER_PSICOLOGICO',
    );
    expect(parecer).toBeTruthy();
    expect(parecer?.body).toContain('IDENTIFICAÇÃO');
    expect(parecer?.body).toContain('DESCRIÇÃO DA DEMANDA');
    expect(parecer?.body).toContain('ANÁLISE');
    expect(parecer?.body).toContain('CONCLUSÃO');
    expect(parecer?.body).toContain('REFERÊNCIAS');

    const rendered = renderDocumentVariables(
      'Nasc.: {{paciente_data_nascimento}} | Sessão: {{sessao_data}} às {{sessao_horario}} | End.: {{profissional_endereco}}',
      {
        patientName: 'Clara Souza',
        patientCpf: '52998224725',
        patientBirthDate: '1994-05-12',
        professionalName: 'Dra. Ana Paula',
        professionalCrp: '06/112233',
        professionalAddress: 'Av. Paulista, 1000 - Sala 42',
        sessionStartsAt: new Date('2026-06-15T17:30:00.000Z'),
        timezone: 'America/Sao_Paulo',
        now: new Date('2026-06-15T12:00:00.000Z'),
      },
    );
    expect(rendered).toContain('12/05/1994');
    expect(rendered).toContain('15/06/2026');
    expect(rendered).toContain('14:30');
    expect(rendered).toContain('Av. Paulista, 1000 - Sala 42');
  });
});
