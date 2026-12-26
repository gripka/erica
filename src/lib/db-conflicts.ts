export const ROOM_CONFLICT_MESSAGE = 'Esta sala já está ocupada neste horário.';
export const PROFESSIONAL_CONFLICT_MESSAGE =
  'Já existe uma consulta confirmada ou pendente neste horário.';

export type AppointmentConflictKind = 'room' | 'professional' | null;

function extractDbErrorDetails(error: unknown): {
  codes: Set<string>;
  combinedText: string;
} {
  const codes = new Set<string>();
  const textParts: string[] = [];

  if (!error || typeof error !== 'object') {
    return { codes, combinedText: '' };
  }

  const err = error as {
    code?: unknown;
    message?: unknown;
    meta?: {
      code?: unknown;
      message?: unknown;
      target?: unknown;
      constraint?: unknown;
      driverAdapterError?: unknown;
    };
    cause?: {
      code?: unknown;
      message?: unknown;
      constraint?: unknown;
    };
  };

  for (const c of [err.code, err.meta?.code, err.cause?.code]) {
    if (typeof c === 'string' && c.trim().length > 0) {
      codes.add(c.trim());
    }
  }

  for (const part of [
    err.message,
    err.meta?.message,
    err.meta?.constraint,
    err.cause?.message,
    err.cause?.constraint,
  ]) {
    if (typeof part === 'string' && part.trim().length > 0) {
      textParts.push(part);
    }
  }

  if (err.meta?.target !== undefined) {
    if (Array.isArray(err.meta.target)) {
      textParts.push(err.meta.target.join(','));
    } else if (typeof err.meta.target === 'string') {
      textParts.push(err.meta.target);
    }
  }

  return {
    codes,
    combinedText: textParts.join(' ').toLowerCase(),
  };
}

export function classifyAppointmentDbConflict(error: unknown): AppointmentConflictKind {
  const { codes, combinedText } = extractDbErrorDetails(error);
  if (codes.size === 0 && !combinedText) {
    return null;
  }

  if (combinedText.includes('appointments_room_time_excl')) {
    return 'room';
  }

  if (
    combinedText.includes('appointments_professional_time_excl') ||
    combinedText.includes('uniq_appointments_active_slot')
  ) {
    return 'professional';
  }

  if (
    codes.has('23P01') ||
    combinedText.includes('23p01') ||
    combinedText.includes('conflicting key value violates exclusion constraint')
  ) {
    return combinedText.includes('professional') ? 'professional' : 'room';
  }

  if (codes.has('40P01') || combinedText.includes('deadlock detected')) {
    return 'professional';
  }

  if (codes.has('P2002') || codes.has('23505')) {
    if (
      combinedText.includes('idempotency_keys') ||
      combinedText.includes('uq_idempotency_scope_actor_key') ||
      combinedText.includes('patients_') ||
      combinedText.includes('professionals_') ||
      combinedText.includes('sessions_') ||
      combinedText.includes('clinic_invites') ||
      combinedText.includes('access_invite') ||
      combinedText.includes('professional_holidays')
    ) {
      return null;
    }
    return 'professional';
  }

  return null;
}

export function isRoomOverlapDbError(error: unknown): boolean {
  return classifyAppointmentDbConflict(error) === 'room';
}

export function isProfessionalOverlapDbError(error: unknown): boolean {
  return classifyAppointmentDbConflict(error) === 'professional';
}

export function getAppointmentConflictMessage(kind: 'room' | 'professional'): string {
  return kind === 'room' ? ROOM_CONFLICT_MESSAGE : PROFESSIONAL_CONFLICT_MESSAGE;
}
