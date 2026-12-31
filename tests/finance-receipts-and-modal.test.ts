import { describe, expect, it, vi } from 'vitest';
import { AppointmentModality, AppointmentStatus, PrismaClient } from '@prisma/client';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import { IntegrationOutboxService } from '../src/lib/integration-outbox';
import {
  CID_CFP_ETHICAL_NOTE,
  formatBrlCentsInWords,
  RECEIPT_FISCAL_NOTICE,
  resolveBillingRecipient,
  resolveProfessionalTaxDocument,
} from '../src/modules/finance/brazil-finance';
import {
  buildIssuedReceiptPdf,
  formatReceiptNumber,
  ReceiptsService,
} from '../src/modules/finance/receipts.service';
import { renderPanelPage } from '../src/modules/panel/panel.page';
import type { EmailProvider, SendEmailInput } from '../src/providers/email/email.provider';

const PROF_ID = '11111111-1111-4111-8111-111111111111';
const REC_PROF_ID = '22222222-2222-4222-8222-222222222222';
const PAT_ID = '33333333-3333-4333-8333-333333333333';
const APPT_1 = '44444444-4444-4444-8444-444444444441';
const APPT_2 = '44444444-4444-4444-8444-444444444442';
const APPT_PENDING = '44444444-4444-4444-8444-444444444443';
const APPT_PKG = '44444444-4444-4444-8444-444444444444';
const APPT_ZERO = '44444444-4444-4444-8444-444444444445';
const PKG_ID = '55555555-5555-4555-8555-555555555555';
const RECEIPT_ID_1 = '66666666-6666-4666-8666-666666666661';
const SECRET = 'receipts-test-session-secret-32-chars-minimum!';
const AES_KEY = 'a'.repeat(64);
const CLIN_KEY = 'b'.repeat(64);

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    ADMIN_API_KEY: 'test-admin-key-123456',
    APP_BASE_URL: 'https://vernapsi.com.br',
    SESSION_SECRET: SECRET,
    TOKEN_ENCRYPTION_KEY: AES_KEY,
    CLINICAL_DATA_ENCRYPTION_KEY: CLIN_KEY,
    EMAIL_PROVIDER: 'log',
    WHATSAPP_PROVIDER: 'disabled',
  });
}

function makeCookie(pid: string) {
  const token = signToken(
    { pid, exp: Date.now() + 3_600_000 },
    SECRET,
  );
  return `agenda_session=${token}`;
}

describe('Integração Financeiro × Sessão × Recibos + Receita Saúde (v52)', () => {
  it('1) resolveBillingRecipient prioriza e-mail do responsável financeiro e faz fallback limpo para o paciente', () => {
    const withRespEmail = resolveBillingRecipient({
      name: 'Lucas Silva',
      cpf: '52998224725',
      email: 'lucas@example.com',
      hasFinancialGuardian: true,
      financialGuardianName: 'Maria Silva',
      financialGuardianCpf: '11144477735',
      financialGuardianRelationship: 'Mãe',
      financialResponsibleEmail: 'maria.fin@example.com',
    });
    expect(withRespEmail.hasFinancialGuardian).toBe(true);
    expect(withRespEmail.recipientName).toBe('Maria Silva');
    expect(withRespEmail.recipientEmail).toBe('maria.fin@example.com');
    expect(withRespEmail.emailSource).toBe('financial_responsible');
    expect(withRespEmail.missingBeneficiaryCpf).toBe(false);
    expect(withRespEmail.missingPayerCpf).toBe(false);

    const withFallback = resolveBillingRecipient({
      name: 'Lucas Silva',
      cpf: null,
      email: 'lucas@example.com',
      hasFinancialGuardian: true,
      financialGuardianName: 'Maria Silva',
      financialGuardianCpf: null,
      financialResponsibleEmail: null,
    });
    expect(withFallback.recipientEmail).toBe('lucas@example.com');
    expect(withFallback.emailSource).toBe('patient_fallback');
    expect(withFallback.missingBeneficiaryCpf).toBe(true);
    expect(withFallback.missingPayerCpf).toBe(true);

    const directPatient = resolveBillingRecipient({
      name: 'Ana Costa',
      cpf: '52998224725',
      email: 'ana@example.com',
      hasFinancialGuardian: false,
    });
    expect(directPatient.recipientName).toBe('Ana Costa');
    expect(directPatient.recipientEmail).toBe('ana@example.com');
    expect(directPatient.emailSource).toBe('patient');
  });

  it('2) numeração sequencial REC-YYYY-NNNN, reuso idempotente e sanitização estrita na integration_outbox (zero CPF/CID/PDF base64)', async () => {
    const receiptsStore: any[] = [];
    const outboxStore: any[] = [];
    const sentEmails: SendEmailInput[] = [];

    const mockProf = {
      id: PROF_ID,
      name: 'Dra. Helena Prado',
      displayName: 'Dra. Helena Prado',
      crp: '06/98765',
      timezone: 'America/Sao_Paulo',
      publicEmail: 'contato@helena.psi.br',
      clinicAddress: 'Rua das Flores, 100',
      letterheadSetting: null,
    };
    const mockPatient = {
      id: PAT_ID,
      professionalId: PROF_ID,
      name: 'Carlos Pereira',
      phone: '5511999998888',
      email: 'carlos@example.com',
      cpf: '52998224725',
      hasFinancialGuardian: false,
    };
    const mockAppt = {
      id: APPT_1,
      professionalId: PROF_ID,
      patientId: PAT_ID,
      startsAt: new Date('2026-12-10T14:00:00.000Z'),
      endsAt: new Date('2026-12-10T14:50:00.000Z'),
      status: AppointmentStatus.COMPLETED,
      modality: AppointmentModality.ONLINE,
      paymentStatus: 'PAID',
      paymentMethod: 'PIX',
      paidAt: new Date('2026-12-10T15:00:00.000Z'),
      priceCents: 22000,
      patientPackageId: null,
      professional: mockProf,
      patient: mockPatient,
    };

    const mockPrisma = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: PROF_ID }]),
      $transaction: vi.fn(async (fn: any) => fn(mockPrisma)),
      appointment: {
        findFirst: vi.fn(async ({ where }: any) => (where.id === APPT_1 ? mockAppt : null)),
        findMany: vi.fn(async () => [mockAppt]),
      },
      issuedReceipt: {
        findFirst: vi.fn(async ({ where }: any) => {
          const found = receiptsStore.find((r) => {
            if (where.id && r.id !== where.id) return false;
            if (where.professionalId && r.professionalId !== where.professionalId) return false;
            if (where.appointmentId && r.appointmentId !== where.appointmentId) return false;
            if (where.kind && r.kind !== where.kind) return false;
            if (where.status && r.status !== where.status) return false;
            return true;
          });
          if (!found) return null;
          return {
            ...found,
            professional: mockProf,
            patient: mockPatient,
            appointment: mockAppt,
            patientPackage: null,
          };
        }),
        aggregate: vi.fn(async ({ where }: any) => {
          const filtered = receiptsStore.filter(
            (r) => r.professionalId === where.professionalId && r.year === where.year,
          );
          const max = filtered.reduce((m, r) => Math.max(m, r.sequenceNumber), 0);
          return { _max: { sequenceNumber: max || null } };
        }),
        create: vi.fn(async ({ data }: any) => {
          const row = {
            id: RECEIPT_ID_1,
            createdAt: new Date(),
            updatedAt: new Date(),
            sentAt: null,
            sentToEmail: null,
            lastErrorCode: null,
            ...data,
          };
          receiptsStore.push(row);
          return row;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = receiptsStore.findIndex((r) => r.id === where.id);
          receiptsStore[idx] = { ...receiptsStore[idx], ...data };
          return receiptsStore[idx];
        }),
      },
      integrationOutbox: {
        create: vi.fn(async ({ data }: any) => {
          const job = { id: 'outbox-1', ...data, createdAt: new Date(), updatedAt: new Date() };
          outboxStore.push(job);
          return job;
        }),
        findMany: vi.fn(async () => []),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = outboxStore.findIndex((j) => j.id === where.id);
          if (idx >= 0) outboxStore[idx] = { ...outboxStore[idx], ...data };
          return outboxStore[idx];
        }),
      },
    } as unknown as PrismaClient;

    const fakeEmailProvider: EmailProvider = {
      name: 'resend',
      sendEmail: vi.fn(async (input: SendEmailInput) => {
        sentEmails.push(input);
        return { sent: true, messageId: 'msg-rec-1' };
      }),
    };

    const outbox = new IntegrationOutboxService(mockPrisma);
    const receiptsSvc = new ReceiptsService(mockPrisma, {
      clinicalEncryptionKey: CLIN_KEY,
      outbox,
      emailProvider: fakeEmailProvider,
    });

    outbox.registerHandler('EMAIL_SEND', async (job) => {
      if (job.action === 'RECEIPT_PDF_EMAIL') {
        await receiptsSvc.processReceiptPdfEmailOutboxJob(job);
      }
    });

    const first = await receiptsSvc.issueOrReuseAppointmentReceipt(PROF_ID, APPT_1, {
      cidCode: 'F41.1',
      now: new Date('2026-12-10T16:00:00.000Z'),
    });
    expect(first.reused).toBe(false);
    expect(first.receipt.receiptNumber).toBe(formatReceiptNumber(2026, 1));
    expect(first.receipt.cidCode).toBe('F41.1');

    // Stored encrypted in DB, never plaintext
    expect(receiptsStore[0].beneficiaryCpf).not.toContain('52998224725');
    expect(receiptsStore[0].cidCode).not.toBe('F41.1');

    // Second call reuses the exact same receipt number idempotently
    const second = await receiptsSvc.issueOrReuseAppointmentReceipt(PROF_ID, APPT_1, {
      now: new Date('2026-12-10T16:05:00.000Z'),
    });
    expect(second.reused).toBe(true);
    expect(second.receipt.receiptNumber).toBe('REC-2026-0001');
    expect(receiptsStore).toHaveLength(1);

    // Enqueue email via outbox
    const emailRes = await receiptsSvc.enqueueReceiptPdfEmail(PROF_ID, first.receipt.id);
    expect(emailRes.sent).toBe(true);
    expect(outboxStore).toHaveLength(1);
    const storedPayloadStr = JSON.stringify(outboxStore[0].payload);
    expect(outboxStore[0].action).toBe('RECEIPT_PDF_EMAIL');
    expect(outboxStore[0].payload).toEqual({ issuedReceiptId: first.receipt.id });
    expect(storedPayloadStr).not.toContain('52998224725');
    expect(storedPayloadStr).not.toContain('F41.1');
    expect(storedPayloadStr).not.toContain('%PDF');

    // Email actually sent with PDF attachment & neutral subject/body (no clinical terms / CID)
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]!.subject).toBe('Recibo de atendimento — Dra. Helena Prado');
    expect(sentEmails[0]!.text).not.toContain('F41.1');
    expect(sentEmails[0]!.attachments?.[0]?.filename).toBe('REC-2026-0001.pdf');
    expect(Buffer.isBuffer(sentEmails[0]!.attachments?.[0]?.content)).toBe(true);
    expect((sentEmails[0]!.attachments?.[0]?.content as Buffer).subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(receiptsStore[0].sentToEmail).toBe('carlos@example.com');
    expect(receiptsStore[0].sentAt).toBeInstanceOf(Date);
  });

  it('3) PDFs dos 3 tipos (SINGLE_SESSION, MONTHLY_CONSOLIDATED, PACKAGE) exibem emitente completo (CRP, CPF/CNPJ, endereço mesmo em ONLINE), forma de pagamento, assinatura, aviso fiscal PF/PJ e zero null/undefined', () => {
    const decodePdfText = (buf: Buffer) => {
      expect(buf.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
      const raw = buf.toString('latin1');
      return Array.from(raw.matchAll(/<([0-9a-fA-F]+)>/g))
        .map((m) => Buffer.from(m[1]!, 'hex').toString('latin1'))
        .join('\n');
    };

    // Helper checks: tax document resolution (explicit CNPJ + Pix CPF fallback) & amount in words
    expect(
      resolveProfessionalTaxDocument({ taxDocument: '11222333000181' })?.labeled,
    ).toBe('CNPJ 11.222.333/0001-81');
    expect(
      resolveProfessionalTaxDocument({
        taxDocument: null,
        pixKeyType: 'CPF',
        pixKey: '52998224725',
      })?.labeled,
    ).toBe('CPF 529.982.247-25');
    expect(formatBrlCentsInWords(21000)).toBe('duzentos e dez reais');

    // A) SINGLE_SESSION (ONLINE) with full issuer data (CRP, CPF, professional address)
    const singleText = decodePdfText(
      buildIssuedReceiptPdf({
        receiptNumber: 'REC-2026-0001',
        kind: 'SINGLE_SESSION',
        issuedAtLabel: '30/12/2026',
        paidAtLabel: '30/12/2026',
        professionalName: 'Dra. Helena Prado',
        professionalCrp: '06/98765',
        professionalTaxDocument: 'CPF 529.982.247-25',
        professionalAddress: 'Av. Paulista, 1000 - Sala 12, São Paulo/SP',
        beneficiaryName: 'Carlos Pereira',
        beneficiaryCpfFormatted: '111.444.777-35',
        hasFinancialGuardian: false,
        payerName: 'Carlos Pereira',
        payerCpfFormatted: '111.444.777-35',
        amountCents: 21000,
        amountFormatted: 'R$ 210,00',
        paymentMethodLabel: 'Pix',
        sessionDateLabel: '30/12/2026 às 14:00 (Online)',
      }),
    );
    expect(singleText).toContain('REC-2026-0001');
    expect(singleText).toContain('CRP: 06/98765');
    expect(singleText).toContain('CPF 529.982.247-25');
    expect(singleText).toContain('Av. Paulista, 1000 - Sala 12');
    expect(singleText).toContain('duzentos e dez reais');
    expect(singleText).toContain('Pix');
    expect(singleText).toContain('Dra. Helena Prado');
    expect(singleText).toContain('CRP 06/98765');
    expect(singleText).toContain('Receita Saúde');
    expect(singleText).toContain('NFS-e');
    expect(singleText).not.toMatch(/\b(null|undefined)\b/i);

    // B) MONTHLY_CONSOLIDATED with CNPJ + itemized session dates
    const monthlyText = decodePdfText(
      buildIssuedReceiptPdf({
        receiptNumber: 'REC-2026-0002',
        kind: 'MONTHLY_CONSOLIDATED',
        issuedAtLabel: '30/12/2026',
        paidAtLabel: '30/12/2026',
        professionalName: 'Clínica Prado Psicologia Ltda',
        professionalCrp: '06/98765',
        professionalTaxDocument: 'CNPJ 11.222.333/0001-81',
        professionalAddress: 'Rua Augusta, 500, São Paulo/SP',
        beneficiaryName: 'Ana Costa',
        beneficiaryCpfFormatted: '529.982.247-25',
        hasFinancialGuardian: false,
        payerName: 'Ana Costa',
        payerCpfFormatted: '529.982.247-25',
        amountCents: 40000,
        amountFormatted: 'R$ 400,00',
        paymentMethodLabel: 'Transferência bancária',
        referenceMonthLabel: 'Dezembro de 2026',
        sessionLines: [
          { dateLabel: '05/12/2026', timeLabel: '10:00', statusLabel: 'Realizada', amountFormatted: 'R$ 200,00' },
          { dateLabel: '12/12/2026', timeLabel: '10:00', statusLabel: 'Realizada', amountFormatted: 'R$ 200,00' },
        ],
      }),
    );
    expect(monthlyText).toContain('REC-2026-0002');
    expect(monthlyText).toContain('CNPJ 11.222.333/0001-81');
    expect(monthlyText).toContain('Rua Augusta, 500');
    expect(monthlyText).toContain('Transferência bancária');
    expect(monthlyText).toContain('05/12/2026 às 10:00');
    expect(monthlyText).toContain('12/12/2026 às 10:00');
    expect(monthlyText).toContain('Receita Saúde');
    expect(monthlyText).toContain('NFS-e');
    expect(monthlyText).not.toMatch(/\b(null|undefined)\b/i);

    // C) PACKAGE (anti-glosa) with covered dates, remaining sessions, guardian payer, and omitted optional fields
    const pkgText = decodePdfText(
      buildIssuedReceiptPdf({
        receiptNumber: 'REC-2026-0009',
        kind: 'PACKAGE',
        issuedAtLabel: '30/12/2026',
        paidAtLabel: '01/12/2026',
        professionalName: 'Dra. Helena Prado',
        professionalCrp: '06/98765',
        professionalTaxDocument: 'CPF 529.982.247-25',
        professionalAddress: 'Rua das Flores, 100 - Curitiba/PR',
        beneficiaryName: 'Lucas Silva',
        beneficiaryCpfFormatted: '529.982.247-25',
        hasFinancialGuardian: true,
        payerName: 'Maria Silva',
        payerCpfFormatted: '111.444.777-35',
        payerRelationship: 'Mãe',
        amountCents: 80000,
        amountFormatted: 'R$ 800,00',
        paymentMethodLabel: 'Pix',
        packageInfo: {
          name: 'Pacote Mensal 4 sessões',
          totalSessions: 4,
          usedSessions: 2,
          remainingSessions: 2,
          replacementCredits: 0,
          status: 'ACTIVE',
          validUntilLabel: '31/01/2027',
        },
        sessionLines: [
          { dateLabel: '04/12/2026', timeLabel: '10:00', statusLabel: 'Realizada' },
          { dateLabel: '11/12/2026', timeLabel: '10:00', statusLabel: 'Falta cobrável' },
          { dateLabel: '18/12/2026', timeLabel: '10:00', statusLabel: 'Agendada' },
        ],
      }),
    );
    expect(pkgText).toContain('REC-2026-0009');
    expect(pkgText).toContain('CRP: 06/98765');
    expect(pkgText).toContain('CPF 529.982.247-25');
    expect(pkgText).toContain('Rua das Flores, 100');
    expect(pkgText).toContain('04/12/2026 às 10:00');
    expect(pkgText).toContain('11/12/2026 às 10:00');
    expect(pkgText).toContain('18/12/2026 às 10:00');
    expect(pkgText).toContain('2 restante(s)');
    expect(pkgText).toContain('Maria Silva');
    expect(pkgText).toContain('Receita Saúde');
    expect(pkgText).toContain('NFS-e');
    expect(pkgText).not.toMatch(/\b(null|undefined)\b/i);

    // D) Empty optional fields (address, CPF/CNPJ, CRP, patient CPF) produce zero "null" / "undefined" strings
    const sparseText = decodePdfText(
      buildIssuedReceiptPdf({
        receiptNumber: 'REC-2026-0010',
        kind: 'SINGLE_SESSION',
        issuedAtLabel: '30/12/2026',
        paidAtLabel: '30/12/2026',
        professionalName: 'Dra. Sem Opcionais',
        professionalCrp: null,
        professionalTaxDocument: null,
        professionalAddress: null,
        beneficiaryName: 'Paciente Sem CPF',
        beneficiaryCpfFormatted: null,
        hasFinancialGuardian: false,
        payerName: 'Paciente Sem CPF',
        payerCpfFormatted: null,
        amountCents: 15000,
        amountFormatted: 'R$ 150,00',
        paymentMethodLabel: 'Dinheiro',
        sessionDateLabel: '30/12/2026 às 09:00',
      }),
    );
    expect(sparseText).toContain('REC-2026-0010');
    expect(sparseText).toContain('Dinheiro');
    expect(sparseText).toContain('Receita Saúde');
    expect(sparseText).not.toContain('Endereço profissional:');
    expect(sparseText).not.toContain('CRP:');
    expect(sparseText).not.toMatch(/\b(null|undefined)\b/i);
  });

  it('3b) HTML do /painel exibe nota ética do CFP junto aos campos opcionais de CID, aviso fiscal no recibo e campo CPF/CNPJ em Configurações', () => {
    const html = renderPanelPage({ cspNonce: 'test-nonce' });
    expect(html).toContain('id="cfg-tax-document"');
    expect(html).toContain('id="pay-cid-code"');
    expect(html).toContain('id="rc-cid-input"');
    expect(html).toContain('id="cr-cid-code"');
    expect(html).toContain(CID_CFP_ETHICAL_NOTE);
    expect(html).toContain(RECEIPT_FISCAL_NOTICE);
    // Ensure the CFP note appears across all 3 static receipt/payment CID inputs in panel.page.ts
    const occurrences = html.split(CID_CFP_ETHICAL_NOTE).length - 1;
    expect(occurrences).toBeGreaterThanOrEqual(3);
  });

  it('4) batch-pix, batch-pay, Receita Saúde (409 em sessão de pacote) e RBAC 403 para recepção sem acesso financeiro', async () => {
    const profRow = {
      id: PROF_ID,
      name: 'Dra. Helena Prado',
      displayName: 'Dra. Helena Prado',
      slug: 'dra-helena',
      email: 'helena@example.com',
      crp: '06/98765',
      timezone: 'America/Sao_Paulo',
      role: 'professional',
      accountStatus: 'active',
      isActive: true,
      pixKey: 'helena@pix.br',
      pixKeyType: 'EMAIL',
      pixRecipientName: 'Helena Prado',
      pixRecipientCity: 'Sao Paulo',
      defaultSessionPriceCents: 20000,
    };
    const recProfRow = {
      ...profRow,
      id: REC_PROF_ID,
      slug: 'recepcao-clinic',
      email: 'recepcao@example.com',
    };
    const patRow = {
      id: PAT_ID,
      professionalId: PROF_ID,
      name: 'Paciente Teste',
      phone: '5511988887777',
      email: 'paciente@example.com',
      cpf: '52998224725',
      hasFinancialGuardian: false,
    };

    const apptsById: Record<string, any> = {
      [APPT_1]: {
        id: APPT_1,
        professionalId: PROF_ID,
        patientId: PAT_ID,
        startsAt: new Date('2026-12-05T14:00:00.000Z'),
        endsAt: new Date('2026-12-05T14:50:00.000Z'),
        status: AppointmentStatus.COMPLETED,
        modality: AppointmentModality.ONLINE,
        paymentStatus: 'PENDING',
        paymentMethod: null,
        priceCents: 18000,
        patientPackageId: null,
      },
      [APPT_2]: {
        id: APPT_2,
        professionalId: PROF_ID,
        patientId: PAT_ID,
        startsAt: new Date('2026-12-12T14:00:00.000Z'),
        endsAt: new Date('2026-12-12T14:50:00.000Z'),
        status: AppointmentStatus.CONFIRMED,
        modality: AppointmentModality.ONLINE,
        paymentStatus: 'PENDING',
        paymentMethod: null,
        priceCents: 18000,
        patientPackageId: null,
      },
      [APPT_PENDING]: {
        id: APPT_PENDING,
        professionalId: PROF_ID,
        patientId: PAT_ID,
        startsAt: new Date('2026-12-15T14:00:00.000Z'),
        endsAt: new Date('2026-12-15T14:50:00.000Z'),
        status: AppointmentStatus.PENDING,
        modality: AppointmentModality.ONLINE,
        paymentStatus: 'PENDING',
        paymentMethod: null,
        priceCents: 18000,
        patientPackageId: null,
      },
      [APPT_PKG]: {
        id: APPT_PKG,
        professionalId: PROF_ID,
        patientId: PAT_ID,
        startsAt: new Date('2026-12-16T14:00:00.000Z'),
        endsAt: new Date('2026-12-16T14:50:00.000Z'),
        status: AppointmentStatus.COMPLETED,
        modality: AppointmentModality.ONLINE,
        paymentStatus: 'PAID',
        paymentMethod: 'PACKAGE',
        priceCents: 0,
        patientPackageId: PKG_ID,
      },
      [APPT_ZERO]: {
        id: APPT_ZERO,
        professionalId: PROF_ID,
        patientId: PAT_ID,
        startsAt: new Date('2026-12-18T14:00:00.000Z'),
        endsAt: new Date('2026-12-18T14:50:00.000Z'),
        status: AppointmentStatus.COMPLETED,
        modality: AppointmentModality.ONLINE,
        paymentStatus: 'PENDING',
        paymentMethod: null,
        priceCents: 0,
        patientPackageId: null,
      },
    };

    const receiptsStore: any[] = [];

    const mockPrisma = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: PROF_ID }]),
      $transaction: vi.fn(async (fn: any) => fn(mockPrisma)),
      professional: {
        findUnique: vi.fn(async ({ where }: any) => {
          if (where.id === PROF_ID) return profRow;
          if (where.id === REC_PROF_ID) return recProfRow;
          return null;
        }),
        findFirst: vi.fn(async ({ where }: any) => {
          if (where.id === PROF_ID) return profRow;
          if (where.id === REC_PROF_ID) return recProfRow;
          return null;
        }),
      },
      patient: {
        findFirst: vi.fn(async ({ where }: any) => (where.id === PAT_ID ? patRow : null)),
      },
      appointment: {
        findFirst: vi.fn(async ({ where }: any) => apptsById[where.id] ?? null),
        findMany: vi.fn(async ({ where }: any) => {
          const ids: string[] = where.id?.in ?? [];
          return ids.map((id) => apptsById[id]).filter(Boolean);
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const ids: string[] = where.id?.in ?? [];
          for (const id of ids) {
            if (apptsById[id]) apptsById[id] = { ...apptsById[id], ...data };
          }
          return { count: ids.length };
        }),
        update: vi.fn(async ({ where, data }: any) => {
          apptsById[where.id] = { ...apptsById[where.id], ...data };
          return apptsById[where.id];
        }),
      },
      patientPackage: {
        findFirst: vi.fn(async () => ({
          id: PKG_ID,
          professionalId: PROF_ID,
          patientId: PAT_ID,
          name: 'Pacote 4 sessões',
          totalSessions: 4,
          usedSessions: 1,
          replacementCredits: 0,
          totalPriceCents: 60000,
          paymentStatus: 'PAID',
          paymentMethod: 'PIX',
          paidAt: new Date('2026-12-01T12:00:00.000Z'),
          status: 'ACTIVE',
          receitaSaudeReportedAt: null,
          professional: profRow,
          patient: patRow,
          appointments: [apptsById[APPT_PKG]],
        })),
        update: vi.fn(async ({ data }: any) => ({
          id: PKG_ID,
          receitaSaudeReportedAt: data.receitaSaudeReportedAt ?? null,
        })),
      },
      issuedReceipt: {
        findFirst: vi.fn(async ({ where }: any) =>
          receiptsStore.find((r) => (where.id ? r.id === where.id : false)) ?? null,
        ),
        findMany: vi.fn(async () => receiptsStore),
        aggregate: vi.fn(async () => ({
          _max: { sequenceNumber: receiptsStore.length || null },
        })),
        create: vi.fn(async ({ data }: any) => {
          const row = {
            id: RECEIPT_ID_1,
            createdAt: new Date(),
            updatedAt: new Date(),
            sentAt: null,
            sentToEmail: null,
            lastErrorCode: null,
            ...data,
          };
          receiptsStore.push(row);
          return row;
        }),
      },
      clinicMember: {
        findMany: vi.fn(async ({ where }: any) => {
          if (where?.professionalId === REC_PROF_ID) {
            return [
              {
                id: 'cm-rec-1',
                clinicId: 'clinic-1',
                professionalId: REC_PROF_ID,
                role: 'receptionist',
                canManageFinance: false,
                canManageAllAgendas: true,
                status: 'active',
                clinic: {
                  id: 'clinic-1',
                  name: 'Clínica',
                  slug: 'clinica',
                  ownerProfessionalId: PROF_ID,
                  isActive: true,
                  publicBookingEnabled: false,
                  logoVersion: 0,
                },
              },
            ];
          }
          return [];
        }),
        findFirst: vi.fn(async ({ where }: any) => {
          if (where?.professionalId === REC_PROF_ID) {
            return {
              id: 'cm-rec-1',
              clinicId: 'clinic-1',
              professionalId: REC_PROF_ID,
              role: 'receptionist',
              canManageFinance: false,
              canManageAllAgendas: true,
              status: 'active',
              clinic: {
                id: 'clinic-1',
                name: 'Clínica',
                slug: 'clinica',
                ownerProfessionalId: PROF_ID,
                isActive: true,
                publicBookingEnabled: false,
                logoVersion: 0,
              },
            };
          }
          return null;
        }),
      },
      subscription: {
        findUnique: vi.fn(async () => null),
        findFirst: vi.fn(async () => ({
          id: 'sub-1',
          professionalId: PROF_ID,
          planTier: 'clinic',
          status: 'active',
          entitlementOverrides: {},
        })),
      },
      clinicAuditLog: { create: vi.fn(async () => ({})) },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma: mockPrisma,
    });

    const profHeaders = {
      host: 'vernapsi.com.br',
      cookie: makeCookie(PROF_ID),
      origin: 'https://vernapsi.com.br',
    };
    const recHeaders = {
      host: 'vernapsi.com.br',
      cookie: makeCookie(REC_PROF_ID),
      origin: 'https://vernapsi.com.br',
    };

    // 1. batch-pix rejects PENDING, ZERO, and PACKAGE
    for (const badId of [APPT_PENDING, APPT_ZERO, APPT_PKG]) {
      const badRes = await app.inject({
        method: 'POST',
        url: `/api/panel/finance/patients/${PAT_ID}/batch-pix`,
        headers: profHeaders,
        payload: { appointmentIds: [badId] },
      });
      expect([400, 409]).toContain(badRes.statusCode);
    }

    // 2. batch-pix succeeds for 2 eligible sessions (180 + 180 = 360)
    const pixRes = await app.inject({
      method: 'POST',
      url: `/api/panel/finance/patients/${PAT_ID}/batch-pix`,
      headers: profHeaders,
      payload: { appointmentIds: [APPT_1, APPT_2], sendEmail: false },
    });
    expect(pixRes.statusCode).toBe(200);
    expect(pixRes.json().amountCents).toBe(36000);
    expect(pixRes.json().sessionCount).toBe(2);
    expect(pixRes.json().brCode).toContain('br.gov.bcb.pix');

    // 3. batch-pay marks both PAID and creates MONTHLY_CONSOLIDATED receipt
    const payRes = await app.inject({
      method: 'POST',
      url: `/api/panel/finance/patients/${PAT_ID}/batch-pay`,
      headers: profHeaders,
      payload: {
        appointmentIds: [APPT_1, APPT_2],
        paymentMethod: 'PIX',
        issueConsolidatedReceipt: true,
        sendReceiptEmail: false,
      },
    });
    expect(payRes.statusCode).toBe(200);
    expect(payRes.json().paidCount).toBe(2);
    expect(payRes.json().receipt.kind).toBe('MONTHLY_CONSOLIDATED');
    expect(payRes.json().receipt.receiptNumber).toBe('REC-2026-0001');
    expect(payRes.json().receipt.amountCents).toBe(36000);

    // 4. Receita Saúde mark blocks 409 on package-covered appointment, succeeds on package
    const rsBlocked = await app.inject({
      method: 'PATCH',
      url: '/api/panel/finance/receita-saude/mark',
      headers: profHeaders,
      payload: { targetType: 'appointment', targetId: APPT_PKG, reported: true },
    });
    expect(rsBlocked.statusCode).toBe(409);

    const rsPkgOk = await app.inject({
      method: 'PATCH',
      url: '/api/panel/finance/receita-saude/mark',
      headers: profHeaders,
      payload: { targetType: 'package', targetId: PKG_ID, reported: true },
    });
    expect(rsPkgOk.statusCode).toBe(200);
    expect(rsPkgOk.json().reported).toBe(true);

    // 5. RBAC: receptionist without canManageFinance gets 403 on ALL new finance/receipt routes
    const rbacChecks = [
      { method: 'GET' as const, url: '/api/panel/receipts' },
      { method: 'GET' as const, url: `/api/panel/receipts/${RECEIPT_ID_1}/pdf` },
      { method: 'POST' as const, url: `/api/panel/receipts/${RECEIPT_ID_1}/send-email`, payload: {} },
      {
        method: 'POST' as const,
        url: `/api/panel/finance/patients/${PAT_ID}/batch-pix`,
        payload: { appointmentIds: [APPT_1] },
      },
      {
        method: 'POST' as const,
        url: `/api/panel/finance/patients/${PAT_ID}/batch-pay`,
        payload: { appointmentIds: [APPT_1], paymentMethod: 'PIX' },
      },
      { method: 'GET' as const, url: `/api/panel/packages/${PKG_ID}/receipt` },
      { method: 'POST' as const, url: `/api/panel/packages/${PKG_ID}/receipt/send`, payload: {} },
      {
        method: 'PATCH' as const,
        url: '/api/panel/finance/receita-saude/mark',
        payload: { targetType: 'package', targetId: PKG_ID, reported: true },
      },
    ];
    for (const req of rbacChecks) {
      const r = await app.inject({
        method: req.method,
        url: req.url,
        headers: recHeaders,
        ...(req.payload !== undefined ? { payload: req.payload } : {}),
      });
      expect(r.statusCode, `Expected 403 for ${req.method} ${req.url}`).toBe(403);
    }

    await app.close();
  });
});
