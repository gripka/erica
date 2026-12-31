import { DateTime } from 'luxon';

export type AbsenceBillingMode = 'billed' | 'excused';
export type EffectiveFeeSource = 'scheduled' | 'patient' | 'default' | 'none';

export interface PatientFeeInput {
  sessionFeeCents?: number | null;
  customSessionPriceCents?: number | null;
  feeUpdatedAt?: Date | string | null;
  scheduledFeeCents?: number | null;
  scheduledFeeEffectiveDate?: Date | string | null;
}

export interface EffectiveSessionFeeDetail {
  amountCents: number | null;
  source: EffectiveFeeSource;
  effectiveDateIso: string | null;
}

export interface DecryptedGuardianInput {
  name?: string | null;
  cpf?: string | null;
  email?: string | null;
  hasFinancialGuardian?: boolean | null;
  financialGuardianName?: string | null;
  financialGuardianCpf?: string | null;
  financialGuardianRelationship?: string | null;
  financialResponsibleCpf?: string | null;
  financialResponsibleEmail?: string | null;
  guardianName?: string | null;
  guardianCpf?: string | null;
  guardianRelationship?: string | null;
}

export interface PayerBeneficiaryInfo {
  hasFinancialGuardian: boolean;
  beneficiaryName: string;
  beneficiaryCpf: string | null;
  payerName: string;
  payerCpf: string | null;
  payerRelationship: string | null;
}

export interface BillingRecipientInfo extends PayerBeneficiaryInfo {
  recipientName: string;
  recipientEmail: string | null;
  emailSource: 'financial_responsible' | 'patient_fallback' | 'patient' | 'none';
  missingBeneficiaryCpf: boolean;
  missingPayerCpf: boolean;
}

const FEE_ADJUSTMENT_DUE_DAYS = 365;
const MS_PER_DAY = 86_400_000;

/**
 * Validates a Brazilian CPF (11 digits, rejects repeated digits, checks mod-11 check digits).
 */
export function isValidBrazilianCpf(raw?: string | null): boolean {
  if (!raw) return false;
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(digits[i]) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  if (remainder !== Number(digits[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i += 1) {
    sum += Number(digits[i]) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  return remainder === Number(digits[10]);
}

export function normalizeDateOnlyIso(value?: Date | string | null): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return value.toISOString().slice(0, 10);
  }
  const str = String(value).trim();
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(str);
  return match ? match[1]! : null;
}

/**
 * Validates optional CID-10 (e.g., F32, F41.1) or CID-11 (e.g., 6A70, 6B00.0) code.
 * Returns normalized uppercase code or null when empty/invalid.
 */
export function validateCidCode(raw?: string | null): string | null {
  if (!raw) return null;
  const clean = String(raw).trim().toUpperCase().replace(/\s+/g, '');
  if (!clean) return null;
  const isCid10 = /^[A-Z][0-9]{2}(\.[0-9A-Z]{1,2})?$/.test(clean);
  const isCid11 = /^[0-9][A-Z][0-9A-Z]{2,4}(\.[0-9A-Z]{1,2})?$/.test(clean);
  if (isCid10 || isCid11) {
    return clean;
  }
  return null;
}

export function parseValidatedCidCode(raw?: string | null): string | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const validated = validateCidCode(trimmed);
  if (!validated) {
    throw new Error('Código CID inválido. Use o formato CID-10 (ex.: F41.1) ou CID-11 (ex.: 6B00.0).');
  }
  return validated;
}

/**
 * Deterministic precedence:
 * 1) patient.scheduledFeeCents when appointmentDateIso >= scheduledFeeEffectiveDate
 * 2) patient.sessionFeeCents (falling back to legacy customSessionPriceCents)
 * 3) globalDefaultFeeCents
 */
export function resolveEffectiveSessionFeeDetail(
  patient: PatientFeeInput | null | undefined,
  globalDefaultFeeCents: number | null | undefined,
  appointmentDateIso: string | Date | null | undefined,
): EffectiveSessionFeeDetail {
  const apptDate = normalizeDateOnlyIso(appointmentDateIso);
  const scheduledDate = normalizeDateOnlyIso(patient?.scheduledFeeEffectiveDate ?? null);

  if (
    patient &&
    patient.scheduledFeeCents !== null &&
    patient.scheduledFeeCents !== undefined &&
    scheduledDate !== null &&
    apptDate !== null &&
    apptDate >= scheduledDate
  ) {
    return {
      amountCents: patient.scheduledFeeCents,
      source: 'scheduled',
      effectiveDateIso: scheduledDate,
    };
  }

  const individualFee =
    patient?.sessionFeeCents !== null && patient?.sessionFeeCents !== undefined
      ? patient.sessionFeeCents
      : patient?.customSessionPriceCents !== null && patient?.customSessionPriceCents !== undefined
        ? patient.customSessionPriceCents
        : null;

  if (individualFee !== null) {
    return {
      amountCents: individualFee,
      source: 'patient',
      effectiveDateIso: scheduledDate,
    };
  }

  if (globalDefaultFeeCents !== null && globalDefaultFeeCents !== undefined) {
    return {
      amountCents: globalDefaultFeeCents,
      source: 'default',
      effectiveDateIso: null,
    };
  }

  return {
    amountCents: null,
    source: 'none',
    effectiveDateIso: null,
  };
}

export function resolveEffectiveSessionFeeCents(
  patient: PatientFeeInput | null | undefined,
  globalDefaultFeeCents: number | null | undefined,
  appointmentDateIso: string | Date | null | undefined,
): number | null {
  return resolveEffectiveSessionFeeDetail(
    patient,
    globalDefaultFeeCents,
    appointmentDateIso,
  ).amountCents;
}

/**
 * Returns true when the patient has an individual fee set for >= 365 days without a scheduled adjustment.
 */
export function isFeeAdjustmentDue(
  patient: PatientFeeInput | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!patient) return false;
  const individualFee =
    patient.sessionFeeCents !== null && patient.sessionFeeCents !== undefined
      ? patient.sessionFeeCents
      : patient.customSessionPriceCents !== null && patient.customSessionPriceCents !== undefined
        ? patient.customSessionPriceCents
        : null;
  if (individualFee === null) return false;

  const hasScheduled =
    patient.scheduledFeeCents !== null &&
    patient.scheduledFeeCents !== undefined &&
    normalizeDateOnlyIso(patient.scheduledFeeEffectiveDate ?? null) !== null;
  if (hasScheduled) return false;

  if (!patient.feeUpdatedAt) return false;
  const updatedMs =
    patient.feeUpdatedAt instanceof Date
      ? patient.feeUpdatedAt.getTime()
      : DateTime.fromISO(String(patient.feeUpdatedAt)).toMillis();
  if (!Number.isFinite(updatedMs)) return false;

  const elapsedDays = (now.getTime() - updatedMs) / MS_PER_DAY;
  return elapsedDays >= FEE_ADJUSTMENT_DUE_DAYS;
}

export function resolvePayerAndBeneficiary(
  patient: DecryptedGuardianInput,
): PayerBeneficiaryInfo {
  const beneficiaryName = (patient.name ?? '').trim() || 'Paciente';
  const beneficiaryCpf = patient.cpf ? String(patient.cpf).replace(/\D/g, '') || null : null;

  const explicitGuardian = Boolean(patient.hasFinancialGuardian);
  const finGuardianCpf = patient.financialGuardianCpf
    ? String(patient.financialGuardianCpf).replace(/\D/g, '') || null
    : null;
  const legacyFinCpf = patient.financialResponsibleCpf
    ? String(patient.financialResponsibleCpf).replace(/\D/g, '') || null
    : null;
  const emergencyGuardianCpf = patient.guardianCpf
    ? String(patient.guardianCpf).replace(/\D/g, '') || null
    : null;

  const hasGuardian = explicitGuardian || Boolean(finGuardianCpf || legacyFinCpf);

  if (hasGuardian) {
    const payerCpf = finGuardianCpf || legacyFinCpf || emergencyGuardianCpf || null;
    const payerName =
      (patient.financialGuardianName ?? '').trim() ||
      (patient.guardianName ?? '').trim() ||
      'Responsável financeiro';
    const payerRelationship =
      (patient.financialGuardianRelationship ?? '').trim() ||
      (patient.guardianRelationship ?? '').trim() ||
      null;
    return {
      hasFinancialGuardian: true,
      beneficiaryName,
      beneficiaryCpf,
      payerName,
      payerCpf,
      payerRelationship,
    };
  }

  return {
    hasFinancialGuardian: false,
    beneficiaryName,
    beneficiaryCpf,
    payerName: beneficiaryName,
    payerCpf: beneficiaryCpf,
    payerRelationship: null,
  };
}

export function formatCpfDigits(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length !== 11) return digits || null;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

export function resolveBillingRecipient(
  patient: DecryptedGuardianInput | null | undefined,
): BillingRecipientInfo {
  const party = resolvePayerAndBeneficiary(patient ?? {});
  const respEmail = (patient?.financialResponsibleEmail ?? '').trim() || null;
  const patEmail = (patient?.email ?? '').trim() || null;

  let recipientEmail: string | null = null;
  let emailSource: BillingRecipientInfo['emailSource'] = 'none';

  if (party.hasFinancialGuardian) {
    if (respEmail) {
      recipientEmail = respEmail;
      emailSource = 'financial_responsible';
    } else if (patEmail) {
      recipientEmail = patEmail;
      emailSource = 'patient_fallback';
    }
  } else if (patEmail) {
    recipientEmail = patEmail;
    emailSource = 'patient';
  }

  return {
    ...party,
    recipientName: party.hasFinancialGuardian ? party.payerName : party.beneficiaryName,
    recipientEmail,
    emailSource,
    missingBeneficiaryCpf: !isValidBrazilianCpf(party.beneficiaryCpf),
    missingPayerCpf: !isValidBrazilianCpf(party.payerCpf),
  };
}
