import { AppointmentStatus, PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import {
  decryptClinicalText,
  encryptClinicalText,
  isEncryptedClinicalText,
} from '../../lib/crypto';
import { formatFullDatePtBr, formatTimePtBr } from '../../lib/date';
import {
  IntegrationOutboxService,
  OutboxJobRow,
  OutboxLogger,
  PermanentOutboxError,
  sanitizeOutboxError,
} from '../../lib/integration-outbox';
import { EmailProvider } from '../../providers/email/email.provider';
import {
  resolveProfessionalDisplayName,
  resolveProfessionalPatientReplyTo,
} from '../profile/professional-identity';
import {
  BillingRecipientInfo,
  formatBrlCentsInWords,
  formatCpfDigits,
  isValidBrazilianCpf,
  parseValidatedCidCode,
  RECEIPT_FISCAL_NOTICE,
  resolveBillingRecipient,
  resolveProfessionalTaxDocument,
} from './brazil-finance';
import { formatBrlCents } from './pix';

export type IssuedReceiptKind =
  | 'SINGLE_SESSION'
  | 'MONTHLY_CONSOLIDATED'
  | 'PACKAGE';

export type IssuedReceiptStatus = 'ISSUED' | 'VOIDED';

export interface ReceiptSessionLine {
  dateLabel: string;
  timeLabel?: string | null;
  statusLabel: string;
  amountFormatted?: string | null;
}

export interface IssuedReceiptPdfInput {
  receiptNumber: string;
  kind: IssuedReceiptKind;
  issuedAtLabel: string;
  paidAtLabel: string;
  professionalName: string;
  professionalCrp: string | null;
  professionalTaxDocument?: string | null;
  professionalSpecialty?: string | null;
  professionalContact?: string | null;
  professionalAddress?: string | null;
  footerText?: string | null;
  beneficiaryName: string;
  beneficiaryCpfFormatted: string | null;
  hasFinancialGuardian: boolean;
  payerName: string;
  payerCpfFormatted: string | null;
  payerRelationship?: string | null;
  amountCents?: number | null;
  amountInWords?: string | null;
  amountFormatted: string;
  paymentMethodLabel: string;
  cidCode?: string | null;
  referenceMonthLabel?: string | null;
  sessionDateLabel?: string | null;
  packageInfo?: {
    name: string;
    totalSessions: number;
    usedSessions: number;
    remainingSessions: number;
    replacementCredits: number;
    status: string;
    validUntilLabel: string | null;
  } | null;
  sessionLines?: ReceiptSessionLine[];
}

export interface SerializedIssuedReceipt {
  id: string;
  year: number;
  sequenceNumber: number;
  receiptNumber: string;
  kind: IssuedReceiptKind;
  appointmentId: string | null;
  patientPackageId: string | null;
  appointmentIds: string[];
  referenceMonth: string | null;
  amountCents: number;
  amountFormatted: string;
  beneficiaryName: string;
  beneficiaryCpf: string | null;
  beneficiaryCpfFormatted: string | null;
  payerName: string;
  payerCpf: string | null;
  payerCpfFormatted: string | null;
  payerEmail: string | null;
  hasFinancialGuardian: boolean;
  cidCode: string | null;
  status: IssuedReceiptStatus;
  issuedAt: string;
  sentToEmail: string | null;
  sentAt: string | null;
  lastErrorCode: string | null;
  missingBeneficiaryCpf: boolean;
  missingPayerCpf: boolean;
}

export class ReceiptServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = 'ReceiptServiceError';
  }
}

const PAYMENT_METHOD_LABELS_PT: Record<string, string> = {
  PIX: 'Pix',
  CARD: 'Cartão',
  CASH: 'Dinheiro',
  TRANSFER: 'Transferência bancária',
  PACKAGE: 'Pacote de sessões',
};

const APPOINTMENT_STATUS_LABELS_PT: Record<string, string> = {
  COMPLETED: 'Realizada',
  CONFIRMED: 'Agendada',
  NO_SHOW: 'Falta',
  PENDING: 'Pendente',
  CANCELLED: 'Cancelada',
};

const MONTH_FULL_PT: Record<number, string> = {
  1: 'Janeiro',
  2: 'Fevereiro',
  3: 'Março',
  4: 'Abril',
  5: 'Maio',
  6: 'Junho',
  7: 'Julho',
  8: 'Agosto',
  9: 'Setembro',
  10: 'Outubro',
  11: 'Novembro',
  12: 'Dezembro',
};

export function formatReceiptNumber(year: number, sequenceNumber: number): string {
  return `REC-${year}-${String(sequenceNumber).padStart(4, '0')}`;
}

function toWinAnsiHex(text: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      bytes.push(code);
    } else if (code >= 0xa0 && code <= 0xff) {
      bytes.push(code);
    } else if (code === 0x2013 || code === 0x2014) {
      bytes.push(0x2d);
    } else if (code === 0x2026) {
      bytes.push(0x2e, 0x2e, 0x2e);
    } else {
      const normalized = text[i]!.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const fallback = normalized.charCodeAt(0);
      bytes.push(fallback >= 0x20 && fallback <= 0x7e ? fallback : 0x20);
    }
  }
  return `<${Buffer.from(bytes).toString('hex')}>`;
}

function truncateText(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 3))}...`;
}

function wrapTextLines(text: string, maxChars: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    if (!word) continue;
    if (!cur) {
      cur = word;
    } else if (cur.length + 1 + word.length <= maxChars) {
      cur += ` ${word}`;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Generates an A4 PDF receipt in memory (%PDF-1.4, Helvetica WinAnsi, zero external deps).
 */
export function buildIssuedReceiptPdf(input: IssuedReceiptPdfInput): Buffer {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginLeft = 44;
  const marginRight = 551;

  const ops: string[] = [];
  const drawText = (
    x: number,
    y: number,
    text: string,
    size = 9.5,
    bold = false,
    r = 0.09,
    g = 0.09,
    b = 0.11,
  ) => {
    ops.push(
      `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${r.toFixed(2)} ${g.toFixed(2)} ${b.toFixed(2)} rg 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm ${toWinAnsiHex(text)} Tj ET`,
    );
  };

  const drawLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    gray = 0.84,
    width = 0.7,
  ) => {
    ops.push(
      `${gray.toFixed(2)} G ${width.toFixed(2)} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`,
    );
  };

  const drawRectFill = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    g: number,
    b: number,
  ) => {
    ops.push(
      `${r.toFixed(2)} ${g.toFixed(2)} ${b.toFixed(2)} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`,
    );
  };

  // Subtle top accent bar in VernaPsi deep green (#134a31)
  drawRectFill(marginLeft, 804, marginRight - marginLeft, 3, 0.07, 0.29, 0.19);

  // Header block — complete issuer identification (omits empty optional fields cleanly)
  let y = 786;
  const cleanName = (input.professionalName ?? '').trim() || 'Profissional';
  const cleanCrp = (input.professionalCrp ?? '').trim() || null;
  const cleanTaxDoc = (input.professionalTaxDocument ?? '').trim() || null;
  const cleanSpecialty = (input.professionalSpecialty ?? '').trim() || null;
  const cleanAddress = (input.professionalAddress ?? '').trim() || null;
  const cleanContact = (input.professionalContact ?? '').trim() || null;

  drawText(
    marginLeft,
    y,
    truncateText(cleanName, 54),
    13.5,
    true,
    0.07,
    0.29,
    0.19,
  );
  drawText(412, y, `Recibo N. ${input.receiptNumber}`, 10, true, 0.07, 0.29, 0.19);
  y -= 15;

  const issuerIdParts = [
    cleanCrp ? `CRP: ${cleanCrp}` : null,
    cleanTaxDoc ? cleanTaxDoc : null,
    cleanSpecialty ? truncateText(cleanSpecialty, 34) : null,
  ].filter((part): part is string => Boolean(part));

  if (issuerIdParts.length > 0) {
    drawText(marginLeft, y, truncateText(issuerIdParts.join('  |  '), 64), 8.6, false, 0.28, 0.28, 0.32);
  }
  drawText(412, y, `Emissão: ${input.issuedAtLabel}`, 8.5, false, 0.38, 0.38, 0.42);
  y -= 13;

  if (cleanAddress) {
    drawText(marginLeft, y, `Endereço profissional: ${truncateText(cleanAddress, 74)}`, 8.2, false, 0.34, 0.34, 0.38);
    y -= 12;
  }
  if (cleanContact) {
    drawText(marginLeft, y, truncateText(cleanContact, 88), 8.2, false, 0.38, 0.38, 0.42);
    y -= 12;
  }

  y -= 4;
  drawLine(marginLeft, y, marginRight, y, 0.78, 0.8);
  y -= 22;

  // Title
  const heading =
    input.kind === 'PACKAGE'
      ? 'RECIBO DE PACOTE DE SESSÕES DE PSICOLOGIA'
      : input.kind === 'MONTHLY_CONSOLIDATED'
        ? 'RECIBO MENSAL CONSOLIDADO DE PSICOLOGIA'
        : 'RECIBO DE ATENDIMENTO PSICOLÓGICO';
  drawText(marginLeft, y, heading, 11.2, true, 0.09, 0.09, 0.11);
  y -= 19;

  // Declaration paragraph (numeric + amount in words)
  const amountWords =
    (input.amountInWords ?? '').trim() ||
    (typeof input.amountCents === 'number' && input.amountCents > 0
      ? formatBrlCentsInWords(input.amountCents)
      : '');
  const amountPhrase = amountWords
    ? `${input.amountFormatted} (${amountWords})`
    : input.amountFormatted;

  const benCpfPart = input.beneficiaryCpfFormatted
    ? ` (CPF ${input.beneficiaryCpfFormatted})`
    : '';
  const payerCpfPart = input.payerCpfFormatted
    ? ` (CPF ${input.payerCpfFormatted})`
    : '';

  const payerIntro = input.hasFinancialGuardian
    ? `Recebi de ${input.payerName}${payerCpfPart}, responsável financeiro pelo(a) beneficiário(a) ${input.beneficiaryName}${benCpfPart}, a importância de ${amountPhrase}`
    : `Recebi de ${input.beneficiaryName}${benCpfPart} a importância de ${amountPhrase}`;

  const serviceDesc =
    input.kind === 'PACKAGE' && input.packageInfo
      ? `, referente ao pacote "${input.packageInfo.name}" (${input.packageInfo.totalSessions} sessões de psicologia), pago em ${input.paidAtLabel} via ${input.paymentMethodLabel}.`
      : input.kind === 'MONTHLY_CONSOLIDATED'
        ? `, referente às sessões de psicologia realizadas${input.referenceMonthLabel ? ` em ${input.referenceMonthLabel}` : ''}, pago em ${input.paidAtLabel} via ${input.paymentMethodLabel}.`
        : `, referente à sessão de psicologia${input.sessionDateLabel ? ` realizada em ${input.sessionDateLabel}` : ''}, pago em ${input.paidAtLabel} via ${input.paymentMethodLabel}.`;

  const declLines = wrapTextLines(payerIntro + serviceDesc, 88);
  for (const line of declLines) {
    drawText(marginLeft, y, line, 9.3, false, 0.14, 0.14, 0.17);
    y -= 13.5;
  }
  y -= 8;

  // Structured details table
  const drawDetailRow = (label: string, value: string, highlight = false) => {
    drawLine(marginLeft, y + 11, marginRight, y + 11, 0.9, 0.45);
    drawText(marginLeft, y, label, 8.6, false, 0.36, 0.36, 0.4);
    drawText(
      235,
      y,
      truncateText(value, 56),
      9.0,
      highlight,
      highlight ? 0.07 : 0.1,
      highlight ? 0.29 : 0.1,
      highlight ? 0.19 : 0.12,
    );
    y -= 17;
  };

  drawDetailRow('Número do recibo', input.receiptNumber, true);
  drawDetailRow(
    input.hasFinancialGuardian ? 'Beneficiário (Paciente)' : 'Paciente',
    input.beneficiaryName,
  );
  if (input.beneficiaryCpfFormatted) {
    drawDetailRow(
      input.hasFinancialGuardian ? 'CPF do beneficiário' : 'CPF do paciente',
      input.beneficiaryCpfFormatted,
    );
  }
  if (input.hasFinancialGuardian) {
    drawDetailRow(
      'Pagador (Responsável financeiro)',
      input.payerRelationship
        ? `${input.payerName} (${input.payerRelationship})`
        : input.payerName,
    );
    if (input.payerCpfFormatted) {
      drawDetailRow('CPF do pagador', input.payerCpfFormatted);
    }
  }
  drawDetailRow('Valor recebido', amountPhrase, true);
  drawDetailRow('Forma de pagamento', input.paymentMethodLabel);
  drawDetailRow('Data do pagamento', input.paidAtLabel);
  drawDetailRow('Data de emissão', input.issuedAtLabel);
  if (input.sessionDateLabel && input.kind === 'SINGLE_SESSION') {
    drawDetailRow('Data da sessão', input.sessionDateLabel);
  }
  if (input.referenceMonthLabel && input.kind === 'MONTHLY_CONSOLIDATED') {
    drawDetailRow('Competência', input.referenceMonthLabel);
  }
  if (input.cidCode) {
    drawDetailRow('CID informado (a pedido)', input.cidCode);
  }
  if (input.kind === 'PACKAGE' && input.packageInfo) {
    const pkg = input.packageInfo;
    const statusText =
      pkg.status === 'ACTIVE'
        ? `${pkg.usedSessions} de ${pkg.totalSessions} utilizadas · ${pkg.remainingSessions} restante(s)`
        : `${pkg.usedSessions} de ${pkg.totalSessions} utilizadas (${pkg.status === 'COMPLETED' ? 'Encerrado' : pkg.status === 'EXPIRED' ? 'Vencido' : pkg.status})`;
    drawDetailRow('Pacote', pkg.name);
    drawDetailRow('Saldo do pacote', statusText);
    if (pkg.validUntilLabel) {
      drawDetailRow('Validade do pacote', pkg.validUntilLabel);
    }
  }
  drawLine(marginLeft, y + 11, marginRight, y + 11, 0.85, 0.5);
  y -= 10;

  // Itemized sessions (for MONTHLY_CONSOLIDATED and PACKAGE anti-glosa)
  const lines = input.sessionLines ?? [];
  if (lines.length > 0) {
    const sectionHeading =
      input.kind === 'PACKAGE'
        ? 'Demonstrativo das sessões vinculadas ao pacote (para reembolso / convênio)'
        : 'Demonstrativo das sessões cobertas por este recibo';
    drawText(marginLeft, y, sectionHeading, 9.0, true, 0.07, 0.29, 0.19);
    y -= 14;

    drawText(marginLeft, y, 'Data e horário', 8.1, true, 0.3, 0.3, 0.34);
    drawText(235, y, 'Situação', 8.1, true, 0.3, 0.3, 0.34);
    if (input.kind === 'MONTHLY_CONSOLIDATED') {
      drawText(455, y, 'Valor', 8.1, true, 0.3, 0.3, 0.34);
    }
    drawLine(marginLeft, y - 5, marginRight, y - 5, 0.8, 0.6);
    y -= 16;

    const maxLines = Math.max(1, Math.floor((y - 182) / 14.5));
    const shown = lines.slice(0, maxLines);
    for (const s of shown) {
      const dtText = s.timeLabel ? `${s.dateLabel} às ${s.timeLabel}` : s.dateLabel;
      drawText(marginLeft, y, dtText, 8.3, false, 0.14, 0.14, 0.17);
      drawText(235, y, truncateText(s.statusLabel, 34), 8.3, false, 0.22, 0.22, 0.26);
      if (input.kind === 'MONTHLY_CONSOLIDATED' && s.amountFormatted) {
        drawText(455, y, s.amountFormatted, 8.3, true, 0.1, 0.1, 0.12);
      }
      drawLine(marginLeft, y - 4, marginRight, y - 4, 0.92, 0.35);
      y -= 14.5;
    }
    if (lines.length > shown.length) {
      drawText(
        marginLeft,
        y,
        `... e mais ${lines.length - shown.length} sessão(ões) vinculada(s).`,
        8,
        false,
        0.4,
        0.4,
        0.44,
      );
      y -= 13;
    }
  } else if (input.kind === 'PACKAGE') {
    drawText(
      marginLeft,
      y,
      'Nenhuma sessão vinculada ainda — datas serão registradas conforme agendamentos realizados.',
      8.3,
      false,
      0.38,
      0.38,
      0.42,
    );
    y -= 15;
  }

  // Signature block — ample blank space above line for physical or Gov.br / ICP-Brasil digital signature
  const sigY = Math.min(Math.max(122, y - 44), 178);
  drawLine(165, sigY, 430, sigY, 0.55, 0.7);
  drawText(
    165,
    sigY - 13,
    truncateText(cleanName, 50),
    8.8,
    true,
    0.14,
    0.14,
    0.18,
  );
  const sigCredParts = [
    cleanCrp ? `CRP ${cleanCrp}` : null,
    cleanTaxDoc ? cleanTaxDoc : null,
  ].filter((part): part is string => Boolean(part));
  if (sigCredParts.length > 0) {
    drawText(165, sigY - 24, truncateText(sigCredParts.join('  |  '), 56), 8.0, false, 0.34, 0.34, 0.38);
    drawText(165, sigY - 35, 'Psicólogo(a) Responsável', 7.8, false, 0.44, 0.44, 0.48);
  } else {
    drawText(165, sigY - 24, 'Psicólogo(a) Responsável', 7.8, false, 0.44, 0.44, 0.48);
  }

  // Mandatory legal fiscal notice in PDF footer (never overlaps signature block)
  drawLine(marginLeft, 76, marginRight, 76, 0.86, 0.5);
  const fiscalLines = wrapTextLines(RECEIPT_FISCAL_NOTICE, 102);
  let fy = 64;
  for (const fl of fiscalLines.slice(0, 3)) {
    drawText(marginLeft, fy, fl, 7.3, false, 0.38, 0.38, 0.42);
    fy -= 10;
  }
  const cleanFooter = (input.footerText ?? '').trim();
  if (cleanFooter) {
    drawText(marginLeft, Math.max(22, fy - 2), truncateText(cleanFooter, 102), 7.1, false, 0.48, 0.48, 0.52);
  }

  const stream = ops.join('\n');
  const streamLen = Buffer.byteLength(stream, 'latin1');

  const objects: string[] = [];
  objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [6 0 R] /Count 1 >>\nendobj\n`;
  objects[3] = `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;
  objects[4] = `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;
  objects[5] = `5 0 obj\n<< /Length ${streamLen} >>\nstream\n${stream}\nendstream\nendobj\n`;
  objects[6] = `6 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`;

  const header = '%PDF-1.4\n';
  let body = '';
  const offsets: number[] = [0];
  let cursor = Buffer.byteLength(header, 'latin1');
  for (let i = 1; i <= 6; i += 1) {
    const objStr = objects[i]!;
    offsets[i] = cursor;
    body += objStr;
    cursor += Buffer.byteLength(objStr, 'latin1');
  }
  const xrefStart = cursor;
  let xref = `xref\n0 7\n0000000000 65535 f \n`;
  for (let i = 1; i <= 6; i += 1) {
    xref += `${String(offsets[i]!).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(header + body + xref + trailer, 'latin1');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ReceiptsServiceOptions {
  clinicalEncryptionKey?: string;
  clinicalEncryptionPreviousKeys?: string[];
  outbox?: IntegrationOutboxService;
  emailProvider?: EmailProvider;
  logger?: OutboxLogger;
}

export class ReceiptsService {
  private readonly clinicalKey: string | null;
  private readonly clinicalPreviousKeys: string[];
  private readonly outbox?: IntegrationOutboxService;
  private readonly emailProvider?: EmailProvider;
  private readonly logger?: OutboxLogger;

  constructor(
    private readonly prisma: PrismaClient,
    options: ReceiptsServiceOptions = {},
  ) {
    this.clinicalKey = options.clinicalEncryptionKey ?? null;
    this.clinicalPreviousKeys = options.clinicalEncryptionPreviousKeys ?? [];
    this.outbox = options.outbox;
    this.emailProvider = options.emailProvider;
    this.logger = options.logger;
  }

  private encryptNullable(
    value: string | null | undefined,
    professionalId: string,
  ): string | null {
    if (value === null || value === undefined) return null;
    const trimmed = String(value).trim();
    if (!trimmed) return null;
    if (!this.clinicalKey) return trimmed;
    if (isEncryptedClinicalText(trimmed)) return trimmed;
    return encryptClinicalText(trimmed, this.clinicalKey, professionalId);
  }

  private decryptNullable(
    value: string | null | undefined,
    professionalId: string,
  ): string | null {
    if (value === null || value === undefined) return null;
    const trimmed = String(value).trim();
    if (!trimmed) return null;
    if (!this.clinicalKey || !isEncryptedClinicalText(trimmed)) return trimmed;
    try {
      return decryptClinicalText(trimmed, this.clinicalKey, {
        aad: professionalId,
        fallbackKeys: this.clinicalPreviousKeys,
      });
    } catch {
      return null;
    }
  }

  resolvePatientBillingRecipient(
    patient: any,
    professionalId: string,
  ): BillingRecipientInfo {
    if (!patient) {
      return resolveBillingRecipient(null);
    }
    return resolveBillingRecipient({
      name: patient.name ?? null,
      cpf: this.decryptNullable(patient.cpf, professionalId),
      email: patient.email ?? null,
      hasFinancialGuardian: Boolean(patient.hasFinancialGuardian),
      financialGuardianName: this.decryptNullable(
        patient.financialGuardianName,
        professionalId,
      ),
      financialGuardianCpf: this.decryptNullable(
        patient.financialGuardianCpf,
        professionalId,
      ),
      financialGuardianRelationship: this.decryptNullable(
        patient.financialGuardianRelationship,
        professionalId,
      ),
      financialResponsibleCpf: this.decryptNullable(
        patient.financialResponsibleCpf,
        professionalId,
      ),
      financialResponsibleEmail: patient.financialResponsibleEmail ?? null,
      guardianName: this.decryptNullable(patient.guardianName, professionalId),
      guardianCpf: this.decryptNullable(patient.guardianCpf, professionalId),
      guardianRelationship: this.decryptNullable(
        patient.guardianRelationship,
        professionalId,
      ),
    });
  }

  serializeReceipt(row: any, professionalId: string): SerializedIssuedReceipt {
    const benCpf = this.decryptNullable(row.beneficiaryCpf, professionalId);
    const payCpf = this.decryptNullable(row.payerCpf, professionalId);
    const cid = this.decryptNullable(row.cidCode, professionalId);
    const benDigits = benCpf ? benCpf.replace(/\D/g, '') || null : null;
    const payDigits = payCpf ? payCpf.replace(/\D/g, '') || null : null;
    const hasFinancialGuardian =
      (row.payerName || '').trim() !== (row.beneficiaryName || '').trim() ||
      (Boolean(payDigits) && payDigits !== benDigits);

    const apptIds = Array.isArray(row.appointmentIds)
      ? row.appointmentIds.map((v: unknown) => String(v))
      : [];

    return {
      id: row.id,
      year: Number(row.year),
      sequenceNumber: Number(row.sequenceNumber),
      receiptNumber: row.receiptNumber,
      kind: row.kind as IssuedReceiptKind,
      appointmentId: row.appointmentId ?? null,
      patientPackageId: row.patientPackageId ?? null,
      appointmentIds: apptIds,
      referenceMonth: row.referenceMonth ?? null,
      amountCents: Number(row.amountCents ?? 0),
      amountFormatted: formatBrlCents(Number(row.amountCents ?? 0)),
      beneficiaryName: row.beneficiaryName,
      beneficiaryCpf: benDigits,
      beneficiaryCpfFormatted: formatCpfDigits(benDigits),
      payerName: row.payerName,
      payerCpf: payDigits,
      payerCpfFormatted: formatCpfDigits(payDigits),
      payerEmail: row.payerEmail ?? null,
      hasFinancialGuardian,
      cidCode: cid,
      status: (row.status || 'ISSUED') as IssuedReceiptStatus,
      issuedAt:
        row.issuedAt instanceof Date
          ? row.issuedAt.toISOString()
          : String(row.issuedAt),
      sentToEmail: row.sentToEmail ?? null,
      sentAt: row.sentAt
        ? row.sentAt instanceof Date
          ? row.sentAt.toISOString()
          : String(row.sentAt)
        : null,
      lastErrorCode: row.lastErrorCode ?? null,
      missingBeneficiaryCpf: !isValidBrazilianCpf(benDigits),
      missingPayerCpf: !isValidBrazilianCpf(payDigits),
    };
  }

  private async allocateNextSequence(
    tx: any,
    professionalId: string,
    year: number,
  ): Promise<{ sequenceNumber: number; receiptNumber: string }> {
    if (typeof tx.$queryRaw === 'function') {
      await tx.$queryRaw`
        SELECT id FROM professionals WHERE id = ${professionalId}::uuid FOR UPDATE
      `;
    }

    let maxSeq = 0;
    if (typeof tx.issuedReceipt?.aggregate === 'function') {
      const agg = await tx.issuedReceipt.aggregate({
        where: { professionalId, year },
        _max: { sequenceNumber: true },
      });
      maxSeq = Number(agg?._max?.sequenceNumber ?? 0);
    } else if (typeof tx.issuedReceipt?.findFirst === 'function') {
      const latest = await tx.issuedReceipt.findFirst({
        where: { professionalId, year },
        orderBy: { sequenceNumber: 'desc' },
        select: { sequenceNumber: true },
      });
      maxSeq = Number(latest?.sequenceNumber ?? 0);
    }

    const sequenceNumber = maxSeq + 1;
    return {
      sequenceNumber,
      receiptNumber: formatReceiptNumber(year, sequenceNumber),
    };
  }

  private async runInTx<T>(
    tx: any | undefined,
    fn: (client: any) => Promise<T>,
  ): Promise<T> {
    if (tx) return fn(tx);
    if (typeof (this.prisma as any).$transaction === 'function') {
      return (this.prisma as any).$transaction(fn);
    }
    return fn(this.prisma);
  }

  async issueOrReuseAppointmentReceipt(
    professionalId: string,
    appointmentId: string,
    opts: { cidCode?: string | null; tx?: any; now?: Date } = {},
  ): Promise<{
    receipt: SerializedIssuedReceipt;
    reused: boolean;
    billingRecipient: BillingRecipientInfo;
  }> {
    let parsedCid: string | null = null;
    try {
      parsedCid = parseValidatedCidCode(opts.cidCode);
    } catch (err) {
      throw new ReceiptServiceError(
        err instanceof Error ? err.message : 'Código CID inválido.',
        400,
      );
    }

    const now = opts.now ?? new Date();

    return this.runInTx(opts.tx, async (tx) => {
      const appt = await tx.appointment.findFirst({
        where: { id: appointmentId, professionalId },
        include: { professional: true, patient: true },
      });

      if (!appt) {
        throw new ReceiptServiceError('Consulta não encontrada.', 404);
      }
      if (
        appt.status === AppointmentStatus.CANCELLED ||
        appt.status === AppointmentStatus.PENDING
      ) {
        throw new ReceiptServiceError(
          'Não é possível emitir recibo para esta consulta.',
          400,
        );
      }
      if (appt.patientPackageId || appt.paymentMethod === 'PACKAGE') {
        throw new ReceiptServiceError(
          'Sessões vinculadas a pacote devem usar o recibo do pacote.',
          409,
        );
      }
      if (appt.paymentStatus !== 'PAID') {
        throw new ReceiptServiceError(
          'Registre o pagamento antes de emitir o recibo.',
          409,
        );
      }
      const amountCents = Number(appt.priceCents ?? 0);
      if (!amountCents || amountCents <= 0) {
        throw new ReceiptServiceError(
          'Defina um valor maior que zero para esta consulta antes de emitir o recibo.',
          400,
        );
      }
      if (!appt.patientId || !appt.patient) {
        throw new ReceiptServiceError(
          'Vincule um paciente antes de emitir o recibo.',
          400,
        );
      }

      const billingRecipient = this.resolvePatientBillingRecipient(
        appt.patient,
        professionalId,
      );

      const existing = await tx.issuedReceipt.findFirst({
        where: {
          professionalId,
          appointmentId: appt.id,
          kind: 'SINGLE_SESSION',
          status: 'ISSUED',
        },
        orderBy: { issuedAt: 'desc' },
      });

      if (existing) {
        const refreshed = await tx.issuedReceipt.update({
          where: { id: existing.id },
          data: {
            amountCents,
            beneficiaryName: billingRecipient.beneficiaryName,
            beneficiaryCpf: this.encryptNullable(
              billingRecipient.beneficiaryCpf,
              professionalId,
            ),
            payerName: billingRecipient.payerName,
            payerCpf: this.encryptNullable(
              billingRecipient.payerCpf,
              professionalId,
            ),
            payerEmail: billingRecipient.recipientEmail,
            ...(opts.cidCode !== undefined
              ? { cidCode: this.encryptNullable(parsedCid, professionalId) }
              : {}),
          },
        });
        return {
          receipt: this.serializeReceipt(refreshed, professionalId),
          reused: true,
          billingRecipient,
        };
      }

      const zone = appt.professional?.timezone || 'America/Sao_Paulo';
      const year = DateTime.fromJSDate(now, { zone }).year;
      const { sequenceNumber, receiptNumber } = await this.allocateNextSequence(
        tx,
        professionalId,
        year,
      );

      const created = await tx.issuedReceipt.create({
        data: {
          professionalId,
          patientId: appt.patientId,
          year,
          sequenceNumber,
          receiptNumber,
          kind: 'SINGLE_SESSION',
          appointmentId: appt.id,
          patientPackageId: null,
          appointmentIds: [appt.id],
          referenceMonth: DateTime.fromJSDate(appt.startsAt, { zone }).toFormat(
            'yyyy-MM',
          ),
          amountCents,
          beneficiaryName: billingRecipient.beneficiaryName,
          beneficiaryCpf: this.encryptNullable(
            billingRecipient.beneficiaryCpf,
            professionalId,
          ),
          payerName: billingRecipient.payerName,
          payerCpf: this.encryptNullable(
            billingRecipient.payerCpf,
            professionalId,
          ),
          payerEmail: billingRecipient.recipientEmail,
          cidCode: this.encryptNullable(parsedCid, professionalId),
          status: 'ISSUED',
          issuedAt: now,
        },
      });

      return {
        receipt: this.serializeReceipt(created, professionalId),
        reused: false,
        billingRecipient,
      };
    });
  }

  async issueConsolidatedMonthlyReceipt(
    professionalId: string,
    patientId: string,
    appointmentIds: string[],
    opts: {
      cidCode?: string | null;
      referenceMonth?: string | null;
      tx?: any;
      now?: Date;
    } = {},
  ): Promise<{
    receipt: SerializedIssuedReceipt;
    reused: boolean;
    billingRecipient: BillingRecipientInfo;
  }> {
    let parsedCid: string | null = null;
    try {
      parsedCid = parseValidatedCidCode(opts.cidCode);
    } catch (err) {
      throw new ReceiptServiceError(
        err instanceof Error ? err.message : 'Código CID inválido.',
        400,
      );
    }

    const uniqueIds = [...new Set(appointmentIds)].sort();
    if (uniqueIds.length === 0) {
      throw new ReceiptServiceError(
        'Selecione ao menos uma sessão paga para emitir o recibo consolidado.',
        400,
      );
    }

    const now = opts.now ?? new Date();

    return this.runInTx(opts.tx, async (tx) => {
      const [professional, patient, appointments] = await Promise.all([
        tx.professional.findUnique({ where: { id: professionalId } }),
        tx.patient.findFirst({ where: { id: patientId, professionalId } }),
        tx.appointment.findMany({
          where: {
            id: { in: uniqueIds },
            professionalId,
            patientId,
          },
          orderBy: { startsAt: 'asc' },
        }),
      ]);

      if (!professional) {
        throw new ReceiptServiceError('Profissional não encontrado.', 404);
      }
      if (!patient) {
        throw new ReceiptServiceError('Paciente não encontrado.', 404);
      }
      if (appointments.length !== uniqueIds.length) {
        throw new ReceiptServiceError(
          'Uma ou mais sessões selecionadas não pertencem a este paciente.',
          404,
        );
      }

      let totalCents = 0;
      for (const appt of appointments) {
        if (
          appt.status === AppointmentStatus.CANCELLED ||
          appt.status === AppointmentStatus.PENDING
        ) {
          throw new ReceiptServiceError(
            'Não é possível consolidar sessões pendentes de aprovação ou canceladas.',
            400,
          );
        }
        if (appt.patientPackageId || appt.paymentMethod === 'PACKAGE') {
          throw new ReceiptServiceError(
            'Sessões cobertas por pacote devem usar o recibo do pacote.',
            409,
          );
        }
        if (appt.paymentStatus !== 'PAID') {
          throw new ReceiptServiceError(
            'Todas as sessões precisam estar pagas para emitir o recibo consolidado.',
            409,
          );
        }
        const price = Number(appt.priceCents ?? 0);
        if (price <= 0) {
          throw new ReceiptServiceError(
            'Todas as sessões precisam ter valor maior que zero.',
            400,
          );
        }
        totalCents += price;
      }

      const billingRecipient = this.resolvePatientBillingRecipient(
        patient,
        professionalId,
      );
      const zone = professional.timezone || 'America/Sao_Paulo';
      const refMonth =
        opts.referenceMonth ||
        DateTime.fromJSDate(appointments[0]!.startsAt, { zone }).toFormat(
          'yyyy-MM',
        );

      const year = DateTime.fromJSDate(now, { zone }).year;
      const { sequenceNumber, receiptNumber } = await this.allocateNextSequence(
        tx,
        professionalId,
        year,
      );

      const created = await tx.issuedReceipt.create({
        data: {
          professionalId,
          patientId,
          year,
          sequenceNumber,
          receiptNumber,
          kind: 'MONTHLY_CONSOLIDATED',
          appointmentId: appointments.length === 1 ? appointments[0]!.id : null,
          patientPackageId: null,
          appointmentIds: appointments.map((a: any) => a.id),
          referenceMonth: refMonth,
          amountCents: totalCents,
          beneficiaryName: billingRecipient.beneficiaryName,
          beneficiaryCpf: this.encryptNullable(
            billingRecipient.beneficiaryCpf,
            professionalId,
          ),
          payerName: billingRecipient.payerName,
          payerCpf: this.encryptNullable(
            billingRecipient.payerCpf,
            professionalId,
          ),
          payerEmail: billingRecipient.recipientEmail,
          cidCode: this.encryptNullable(parsedCid, professionalId),
          status: 'ISSUED',
          issuedAt: now,
        },
      });

      return {
        receipt: this.serializeReceipt(created, professionalId),
        reused: false,
        billingRecipient,
      };
    });
  }

  async issueOrReusePackageReceipt(
    professionalId: string,
    packageId: string,
    opts: { cidCode?: string | null; tx?: any; now?: Date } = {},
  ): Promise<{
    receipt: SerializedIssuedReceipt;
    reused: boolean;
    billingRecipient: BillingRecipientInfo;
    packageSummary: {
      id: string;
      name: string;
      totalSessions: number;
      usedSessions: number;
      remainingSessions: number;
      replacementCredits: number;
      status: string;
      validUntil: string | null;
      paidAt: string | null;
      paymentMethod: string | null;
      totalPriceCents: number;
      totalPriceFormatted: string;
    };
    coveredSessions: Array<{
      id: string;
      dateIso: string;
      dateLabel: string;
      timeLabel: string;
      status: string;
      statusLabel: string;
    }>;
  }> {
    let parsedCid: string | null = null;
    try {
      parsedCid = parseValidatedCidCode(opts.cidCode);
    } catch (err) {
      throw new ReceiptServiceError(
        err instanceof Error ? err.message : 'Código CID inválido.',
        400,
      );
    }

    const now = opts.now ?? new Date();

    return this.runInTx(opts.tx, async (tx) => {
      const pkg = await tx.patientPackage.findFirst({
        where: { id: packageId, professionalId },
        include: {
          professional: true,
          patient: true,
          appointments: {
            where: {
              professionalId,
              status: { not: AppointmentStatus.CANCELLED },
            },
            orderBy: { startsAt: 'asc' },
          },
        },
      });

      if (!pkg) {
        throw new ReceiptServiceError('Pacote não encontrado.', 404);
      }
      if (pkg.paymentStatus !== 'PAID') {
        throw new ReceiptServiceError(
          'Registre o pagamento do pacote antes de emitir o recibo.',
          409,
        );
      }
      const amountCents = Number(pkg.totalPriceCents ?? 0);
      if (amountCents <= 0) {
        throw new ReceiptServiceError(
          'O pacote precisa ter valor maior que zero para emitir recibo.',
          400,
        );
      }

      const billingRecipient = this.resolvePatientBillingRecipient(
        pkg.patient,
        professionalId,
      );
      const zone = pkg.professional?.timezone || 'America/Sao_Paulo';
      const linkedAppointments = Array.isArray(pkg.appointments)
        ? pkg.appointments
        : [];
      const linkedIds = linkedAppointments.map((a: any) => a.id);

      const coveredSessions = linkedAppointments.map((a: any) => {
        const dt = DateTime.fromJSDate(a.startsAt, { zone });
        const statusLabel =
          a.status === AppointmentStatus.NO_SHOW
            ? a.absenceBillingMode === 'excused'
              ? 'Falta isenta (reposição)'
              : 'Falta cobrável'
            : APPOINTMENT_STATUS_LABELS_PT[a.status] || a.status;
        return {
          id: a.id,
          dateIso: dt.toISODate()!,
          dateLabel: dt.toFormat('dd/MM/yyyy'),
          timeLabel: dt.toFormat('HH:mm'),
          status: a.status,
          statusLabel,
        };
      });

      const remainingSessions = Math.max(
        0,
        Number(pkg.totalSessions ?? 0) - Number(pkg.usedSessions ?? 0),
      );
      const packageSummary = {
        id: pkg.id,
        name: pkg.name || 'Pacote de sessões',
        totalSessions: Number(pkg.totalSessions ?? 0),
        usedSessions: Number(pkg.usedSessions ?? 0),
        remainingSessions,
        replacementCredits: Number(pkg.replacementCredits ?? 0),
        status: pkg.status || 'ACTIVE',
        validUntil: pkg.validUntil
          ? new Date(pkg.validUntil).toISOString().slice(0, 10)
          : null,
        paidAt: pkg.paidAt ? new Date(pkg.paidAt).toISOString() : null,
        paymentMethod: pkg.paymentMethod ?? null,
        totalPriceCents: amountCents,
        totalPriceFormatted: formatBrlCents(amountCents),
      };

      const existing = await tx.issuedReceipt.findFirst({
        where: {
          professionalId,
          patientPackageId: pkg.id,
          kind: 'PACKAGE',
          status: 'ISSUED',
        },
        orderBy: { issuedAt: 'desc' },
      });

      if (existing) {
        const refreshed = await tx.issuedReceipt.update({
          where: { id: existing.id },
          data: {
            appointmentIds: linkedIds,
            amountCents,
            beneficiaryName: billingRecipient.beneficiaryName,
            beneficiaryCpf: this.encryptNullable(
              billingRecipient.beneficiaryCpf,
              professionalId,
            ),
            payerName: billingRecipient.payerName,
            payerCpf: this.encryptNullable(
              billingRecipient.payerCpf,
              professionalId,
            ),
            payerEmail: billingRecipient.recipientEmail,
            ...(opts.cidCode !== undefined
              ? { cidCode: this.encryptNullable(parsedCid, professionalId) }
              : {}),
          },
        });
        return {
          receipt: this.serializeReceipt(refreshed, professionalId),
          reused: true,
          billingRecipient,
          packageSummary,
          coveredSessions,
        };
      }

      const year = DateTime.fromJSDate(now, { zone }).year;
      const { sequenceNumber, receiptNumber } = await this.allocateNextSequence(
        tx,
        professionalId,
        year,
      );

      const created = await tx.issuedReceipt.create({
        data: {
          professionalId,
          patientId: pkg.patientId,
          year,
          sequenceNumber,
          receiptNumber,
          kind: 'PACKAGE',
          appointmentId: null,
          patientPackageId: pkg.id,
          appointmentIds: linkedIds,
          referenceMonth: pkg.paidAt
            ? DateTime.fromJSDate(new Date(pkg.paidAt), { zone }).toFormat(
                'yyyy-MM',
              )
            : DateTime.fromJSDate(now, { zone }).toFormat('yyyy-MM'),
          amountCents,
          beneficiaryName: billingRecipient.beneficiaryName,
          beneficiaryCpf: this.encryptNullable(
            billingRecipient.beneficiaryCpf,
            professionalId,
          ),
          payerName: billingRecipient.payerName,
          payerCpf: this.encryptNullable(
            billingRecipient.payerCpf,
            professionalId,
          ),
          payerEmail: billingRecipient.recipientEmail,
          cidCode: this.encryptNullable(parsedCid, professionalId),
          status: 'ISSUED',
          issuedAt: now,
        },
      });

      return {
        receipt: this.serializeReceipt(created, professionalId),
        reused: false,
        billingRecipient,
        packageSummary,
        coveredSessions,
      };
    });
  }

  async listReceipts(
    professionalId: string,
    filters: { patientId?: string; appointmentId?: string } = {},
  ): Promise<SerializedIssuedReceipt[]> {
    if (typeof (this.prisma as any).issuedReceipt?.findMany !== 'function') {
      return [];
    }
    const rows = await this.prisma.issuedReceipt.findMany({
      where: {
        professionalId,
        ...(filters.patientId ? { patientId: filters.patientId } : {}),
        ...(filters.appointmentId ? { appointmentId: filters.appointmentId } : {}),
      },
      orderBy: [{ issuedAt: 'desc' }, { sequenceNumber: 'desc' }],
      take: 100,
    });
    return rows.map((r) => this.serializeReceipt(r, professionalId));
  }

  async renderReceiptPdfById(
    professionalId: string,
    receiptId: string,
  ): Promise<{
    receipt: SerializedIssuedReceipt;
    filename: string;
    pdfBuffer: Buffer;
  }> {
    const row = await this.prisma.issuedReceipt.findFirst({
      where: { id: receiptId, professionalId },
      include: {
        professional: {
          include: { letterheadSetting: true },
        },
        patient: true,
        appointment: true,
        patientPackage: true,
      },
    });

    if (!row) {
      throw new ReceiptServiceError('Recibo não encontrado.', 404);
    }

    const serialized = this.serializeReceipt(row, professionalId);
    const prof = row.professional;
    const lh = (prof as any)?.letterheadSetting ?? null;
    const zone = prof?.timezone || 'America/Sao_Paulo';

    const apptIds = Array.isArray(row.appointmentIds)
      ? (row.appointmentIds as unknown[]).map((v) => String(v))
      : [];

    let coveredAppointments: any[] = [];
    if (row.kind === 'PACKAGE' && row.patientPackageId) {
      coveredAppointments = await this.prisma.appointment.findMany({
        where: {
          professionalId,
          patientPackageId: row.patientPackageId,
          status: { not: AppointmentStatus.CANCELLED },
        },
        orderBy: { startsAt: 'asc' },
      });
    } else if (apptIds.length > 0 && row.kind === 'MONTHLY_CONSOLIDATED') {
      coveredAppointments = await this.prisma.appointment.findMany({
        where: {
          professionalId,
          id: { in: apptIds },
        },
        orderBy: { startsAt: 'asc' },
      });
    }

    const sessionLines: ReceiptSessionLine[] = coveredAppointments.map((a) => {
      const dt = DateTime.fromJSDate(a.startsAt, { zone });
      const statusLabel =
        a.status === AppointmentStatus.NO_SHOW
          ? a.absenceBillingMode === 'excused'
            ? 'Falta isenta (reposicao)'
            : 'Falta cobravel'
          : APPOINTMENT_STATUS_LABELS_PT[a.status] || a.status;
      return {
        dateLabel: dt.toFormat('dd/MM/yyyy'),
        timeLabel: dt.toFormat('HH:mm'),
        statusLabel,
        amountFormatted:
          a.priceCents !== null && a.priceCents !== undefined
            ? formatBrlCents(Number(a.priceCents))
            : null,
      };
    });

    let paymentMethodKey =
      row.appointment?.paymentMethod ??
      row.patientPackage?.paymentMethod ??
      coveredAppointments[0]?.paymentMethod ??
      null;
    let paidAtDate: Date =
      row.appointment?.paidAt ??
      row.patientPackage?.paidAt ??
      coveredAppointments[0]?.paidAt ??
      row.issuedAt;

    let referenceMonthLabel: string | null = null;
    if (row.referenceMonth && /^\d{4}-\d{2}$/.test(row.referenceMonth)) {
      const [yStr, mStr] = row.referenceMonth.split('-');
      const mName = MONTH_FULL_PT[Number(mStr)] ?? mStr;
      referenceMonthLabel = `${mName} de ${yStr}`;
    }

    let sessionDateLabel: string | null = null;
    if (row.appointment?.startsAt) {
      sessionDateLabel = `${formatFullDatePtBr(row.appointment.startsAt, zone)} as ${formatTimePtBr(row.appointment.startsAt, zone)}`;
    }

    const recipientInfo = this.resolvePatientBillingRecipient(
      row.patient,
      professionalId,
    );

    const pkg = row.patientPackage;
    const packageInfo =
      row.kind === 'PACKAGE' && pkg
        ? {
            name: pkg.name || 'Pacote de sessoes',
            totalSessions: Number(pkg.totalSessions ?? 0),
            usedSessions: Number(pkg.usedSessions ?? 0),
            remainingSessions: Math.max(
              0,
              Number(pkg.totalSessions ?? 0) - Number(pkg.usedSessions ?? 0),
            ),
            replacementCredits: Number(pkg.replacementCredits ?? 0),
            status: pkg.status || 'ACTIVE',
            validUntilLabel: pkg.validUntil
              ? DateTime.fromJSDate(new Date(pkg.validUntil), { zone: 'utc' }).toFormat(
                  'dd/MM/yyyy',
                )
              : null,
          }
        : null;

    const taxDocInfo = resolveProfessionalTaxDocument(prof);
    const pdfBuffer = buildIssuedReceiptPdf({
      receiptNumber: serialized.receiptNumber,
      kind: serialized.kind,
      issuedAtLabel: DateTime.fromJSDate(row.issuedAt, { zone }).toFormat(
        'dd/MM/yyyy',
      ),
      paidAtLabel: DateTime.fromJSDate(new Date(paidAtDate), { zone }).toFormat(
        'dd/MM/yyyy',
      ),
      professionalName:
        (lh?.applyToReceipts && lh?.headerName) ||
        resolveProfessionalDisplayName(prof),
      professionalCrp: (lh?.applyToReceipts && lh?.headerCrp) || prof?.crp || null,
      professionalTaxDocument: taxDocInfo ? taxDocInfo.labeled : null,
      professionalSpecialty: lh?.applyToReceipts ? lh?.headerSpecialty ?? null : null,
      professionalContact: lh?.applyToReceipts ? lh?.headerContact ?? null : null,
      professionalAddress:
        (lh?.applyToReceipts && lh?.headerAddress) || prof?.clinicAddress || null,
      footerText: lh?.applyToReceipts ? lh?.footerText ?? null : null,
      beneficiaryName: serialized.beneficiaryName,
      beneficiaryCpfFormatted: serialized.beneficiaryCpfFormatted,
      hasFinancialGuardian: serialized.hasFinancialGuardian,
      payerName: serialized.payerName,
      payerCpfFormatted: serialized.payerCpfFormatted,
      payerRelationship: recipientInfo.payerRelationship,
      amountCents: serialized.amountCents,
      amountInWords: formatBrlCentsInWords(serialized.amountCents),
      amountFormatted: serialized.amountFormatted,
      paymentMethodLabel: paymentMethodKey
        ? PAYMENT_METHOD_LABELS_PT[paymentMethodKey] || paymentMethodKey
        : 'Confirmado',
      cidCode: serialized.cidCode,
      referenceMonthLabel,
      sessionDateLabel,
      packageInfo,
      sessionLines,
    });

    return {
      receipt: serialized,
      filename: `${serialized.receiptNumber}.pdf`,
      pdfBuffer,
    };
  }

  async enqueueReceiptPdfEmail(
    professionalId: string,
    issuedReceiptId: string,
    opts: { recipientEmail?: string | null } = {},
  ): Promise<{
    queued: boolean;
    sent: boolean;
    to: string;
    receiptNumber: string;
    error?: string;
  }> {
    const row = await this.prisma.issuedReceipt.findFirst({
      where: { id: issuedReceiptId, professionalId },
      include: { patient: true },
    });

    if (!row) {
      throw new ReceiptServiceError('Recibo não encontrado.', 404);
    }
    if (row.status !== 'ISSUED') {
      throw new ReceiptServiceError(
        'Não é possível enviar um recibo cancelado.',
        409,
      );
    }

    const recipientInfo = this.resolvePatientBillingRecipient(
      row.patient,
      professionalId,
    );
    const overrideEmail = opts.recipientEmail?.trim() || null;
    const effectiveEmail =
      overrideEmail || row.payerEmail?.trim() || recipientInfo.recipientEmail;

    if (!effectiveEmail) {
      throw new ReceiptServiceError(
        'Cadastre um e-mail para o paciente ou responsável financeiro antes de enviar o recibo.',
        400,
      );
    }

    // Strict OpSec: ONLY issuedReceiptId and optional recipientEmail in outbox payload.
    // NEVER store CPF, CID, PDF base64 or clinical data in integration_outbox.payload.
    const outboxPayload: Record<string, unknown> = {
      issuedReceiptId: row.id,
      ...(overrideEmail ? { recipientEmail: overrideEmail } : {}),
    };

    if (this.outbox) {
      const outcome = await this.outbox.enqueueAndAttemptOnce({
        kind: 'EMAIL_SEND',
        action: 'RECEIPT_PDF_EMAIL',
        professionalId,
        appointmentId: row.appointmentId ?? null,
        payload: outboxPayload,
      });

      return {
        queued: outcome.queued,
        sent: outcome.succeeded,
        to: effectiveEmail,
        receiptNumber: row.receiptNumber,
        ...(outcome.error ? { error: outcome.error } : {}),
      };
    }

    // Fallback direct execution when outbox is not wired (e.g., isolated tests)
    await this.processReceiptPdfEmailOutboxJob({
      id: 'direct',
      kind: 'EMAIL_SEND',
      action: 'RECEIPT_PDF_EMAIL',
      professionalId,
      appointmentId: row.appointmentId ?? null,
      dedupeKey: null,
      payload: outboxPayload,
      status: 'PROCESSING',
      attempts: 1,
      maxAttempts: 4,
      nextRunAt: new Date(),
      lastError: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return {
      queued: false,
      sent: true,
      to: effectiveEmail,
      receiptNumber: row.receiptNumber,
    };
  }

  async processReceiptPdfEmailOutboxJob(job: OutboxJobRow): Promise<void> {
    const issuedReceiptId = String(job.payload?.issuedReceiptId ?? '').trim();
    if (!issuedReceiptId) {
      throw new PermanentOutboxError('missing_issued_receipt_id');
    }

    const row = await this.prisma.issuedReceipt.findFirst({
      where: {
        id: issuedReceiptId,
        ...(job.professionalId ? { professionalId: job.professionalId } : {}),
      },
      include: {
        professional: true,
        patient: true,
      },
    });

    if (!row) {
      throw new PermanentOutboxError('issued_receipt_not_found');
    }
    if (row.status !== 'ISSUED') {
      throw new PermanentOutboxError('issued_receipt_voided');
    }

    const recipientInfo = this.resolvePatientBillingRecipient(
      row.patient,
      row.professionalId,
    );
    const overrideEmail =
      typeof job.payload?.recipientEmail === 'string'
        ? job.payload.recipientEmail.trim()
        : null;
    const toEmail =
      overrideEmail || row.payerEmail?.trim() || recipientInfo.recipientEmail;

    if (!toEmail) {
      await this.prisma.issuedReceipt
        .update({
          where: { id: row.id },
          data: { lastErrorCode: 'patient_without_email' },
        })
        .catch(() => undefined);
      throw new PermanentOutboxError('patient_without_email');
    }

    if (!this.emailProvider) {
      throw new PermanentOutboxError('email_provider_unavailable');
    }

    try {
      const rendered = await this.renderReceiptPdfById(row.professionalId, row.id);
      const profName = resolveProfessionalDisplayName(row.professional);
      const replyTo = resolveProfessionalPatientReplyTo(row.professional) ?? undefined;
      const recipientGreeting = recipientInfo.recipientName || 'Cliente';

      const subject = `Recibo de atendimento — ${profName}`;
      const text = [
        `Olá, ${recipientGreeting}.`,
        '',
        `Segue em anexo o recibo ${rendered.receipt.receiptNumber} referente ao atendimento realizado por ${profName}, no valor de ${rendered.receipt.amountFormatted}.`,
        '',
        'Guarde este documento para seu controle financeiro.',
        '',
        `Atenciosamente,`,
        profName,
      ].join('\n');

      const html = [
        '<div style="font-family: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif; color: #18181b; line-height: 1.55; max-width: 560px;">',
        `<p>Olá, <strong>${escapeHtml(recipientGreeting)}</strong>.</p>`,
        `<p>Segue em anexo o recibo <strong>${escapeHtml(rendered.receipt.receiptNumber)}</strong> referente ao atendimento realizado por <strong>${escapeHtml(profName)}</strong>, no valor de <strong>${escapeHtml(rendered.receipt.amountFormatted)}</strong>.</p>`,
        '<p style="color: #52525b; font-size: 14px;">Guarde este arquivo em PDF para seu controle financeiro.</p>',
        `<p style="margin-top: 20px;">Atenciosamente,<br/><strong>${escapeHtml(profName)}</strong></p>`,
        '</div>',
      ].join('');

      const result = await this.emailProvider.sendEmail({
        to: toEmail,
        replyTo,
        fromName: profName,
        subject,
        text,
        html,
        attachments: [
          {
            filename: rendered.filename,
            content: rendered.pdfBuffer,
            contentType: 'application/pdf',
          },
        ],
      });

      if (
        !result.sent &&
        this.emailProvider.name !== 'disabled' &&
        result.skippedReason !== 'disabled'
      ) {
        throw new Error(result.skippedReason || 'email_provider_not_sent');
      }

      await this.prisma.issuedReceipt.update({
        where: { id: row.id },
        data: {
          sentToEmail: toEmail,
          sentAt: new Date(),
          lastErrorCode: null,
        },
      });
    } catch (error) {
      const sanitized = sanitizeOutboxError(error).slice(0, 120);
      await this.prisma.issuedReceipt
        .update({
          where: { id: row.id },
          data: { lastErrorCode: sanitized },
        })
        .catch(() => undefined);
      this.logger?.error?.(
        {
          issuedReceiptId: row.id,
          professionalId: row.professionalId,
          err: sanitized,
        },
        'Falha ao enviar recibo PDF via outbox',
      );
      throw error;
    }
  }
}
