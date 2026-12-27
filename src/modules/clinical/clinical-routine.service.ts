import { PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import {
  ClinicalEncryptionKeySet,
  decryptClinicalEnvelope,
  decryptClinicalText,
  encryptClinicalEnvelope,
  encryptClinicalText,
} from '../../lib/crypto';
import { dateOnlyIsoToUtcDate, toDateOnlyIso } from '../../lib/date';
import {
  AnamnesisCategory,
  AnamnesisFieldDef,
  DEFAULT_ANAMNESIS_TEMPLATES,
  extractEvolutionStructure,
} from './anamnesis-templates';

export class ClinicalRoutineError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = 'ClinicalRoutineError';
  }
}

export class ClinicalRoutineService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly clinicalCrypto?: ClinicalEncryptionKeySet,
  ) {}

  private encryptEnv(plaintext: string, aad: string) {
    if (!this.clinicalCrypto) {
      throw new ClinicalRoutineError(
        'Criptografia clínica não configurada no servidor.',
        500,
      );
    }
    return encryptClinicalEnvelope(
      plaintext,
      this.clinicalCrypto.primaryKey,
      aad,
    );
  }

  private decryptEnv(
    ciphertext: string,
    iv: string,
    tag: string,
    aad: string,
  ): string {
    if (!this.clinicalCrypto) {
      throw new ClinicalRoutineError(
        'Criptografia clínica não configurada no servidor.',
        500,
      );
    }
    return decryptClinicalEnvelope(
      { ciphertext, iv, tag },
      this.clinicalCrypto.primaryKey,
      { aad, fallbackKeys: this.clinicalCrypto.fallbackKeys },
    );
  }

  private encryptText(plaintext: string, aad: string): string {
    if (!this.clinicalCrypto) return plaintext;
    return encryptClinicalText(plaintext, this.clinicalCrypto.primaryKey, aad);
  }

  private decryptText(stored: string, aad: string): string {
    if (!this.clinicalCrypto) return stored;
    return decryptClinicalText(stored, this.clinicalCrypto.primaryKey, {
      aad,
      fallbackKeys: this.clinicalCrypto.fallbackKeys,
    });
  }

  /* ---------- Rascunho Rápido Pós-Sessão (AES-256-GCM) ---------- */

  async getAppointmentQuickDraft(professionalId: string, appointmentId: string) {
    const appt = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, professionalId },
      select: {
        id: true,
        quickDraftCiphertext: true,
        quickDraftIv: true,
        quickDraftTag: true,
        quickDraftUpdatedAt: true,
      },
    });
    if (!appt) {
      throw new ClinicalRoutineError('Consulta não encontrada.', 404);
    }
    if (
      !appt.quickDraftCiphertext ||
      !appt.quickDraftIv ||
      !appt.quickDraftTag
    ) {
      return {
        appointmentId: appt.id,
        text: '',
        updatedAt: null,
      };
    }
    const text = this.decryptEnv(
      appt.quickDraftCiphertext,
      appt.quickDraftIv,
      appt.quickDraftTag,
      professionalId,
    );
    return {
      appointmentId: appt.id,
      text,
      updatedAt: appt.quickDraftUpdatedAt
        ? appt.quickDraftUpdatedAt.toISOString()
        : null,
    };
  }

  async saveAppointmentQuickDraft(
    professionalId: string,
    appointmentId: string,
    rawText: string,
    now = new Date(),
  ) {
    const appt = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, professionalId },
      select: { id: true },
    });
    if (!appt) {
      throw new ClinicalRoutineError('Consulta não encontrada.', 404);
    }

    const cleaned = rawText.trim();
    if (!cleaned) {
      await this.prisma.appointment.updateMany({
        where: { id: appt.id, professionalId },
        data: {
          quickDraftCiphertext: null,
          quickDraftIv: null,
          quickDraftTag: null,
          quickDraftUpdatedAt: null,
        },
      });
      return {
        appointmentId: appt.id,
        saved: true,
        cleared: true,
        updatedAt: null,
      };
    }

    const env = this.encryptEnv(cleaned, professionalId);
    await this.prisma.appointment.updateMany({
      where: { id: appt.id, professionalId },
      data: {
        quickDraftCiphertext: env.ciphertext,
        quickDraftIv: env.iv,
        quickDraftTag: env.tag,
        quickDraftUpdatedAt: now,
      },
    });
    return {
      appointmentId: appt.id,
      saved: true,
      cleared: false,
      updatedAt: now.toISOString(),
    };
  }

  async promoteAppointmentQuickDraft(
    professionalId: string,
    appointmentId: string,
    options: {
      title?: string | null;
      fallbackText?: string | null;
      nextSessionFocus?: string | null;
    } = {},
    now = new Date(),
  ) {
    const runPromote = async (tx: any) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${appointmentId}::uuid AND professional_id = ${professionalId}::uuid FOR UPDATE`;
      }

      const appt = await tx.appointment.findFirst({
        where: { id: appointmentId, professionalId },
        include: {
          professional: { select: { timezone: true } },
        },
      });
      if (!appt) {
        throw new ClinicalRoutineError('Consulta não encontrada.', 404);
      }

      const hasStoredDraft = Boolean(
        appt.quickDraftCiphertext && appt.quickDraftIv && appt.quickDraftTag,
      );
      let text = '';
      if (hasStoredDraft) {
        text = this.decryptEnv(
          appt.quickDraftCiphertext,
          appt.quickDraftIv,
          appt.quickDraftTag,
          professionalId,
        ).trim();
      }
      if (!text && options.fallbackText && options.fallbackText.trim()) {
        text = options.fallbackText.trim();
      }
      if (!text) {
        if (
          !hasStoredDraft &&
          typeof tx.clinicalEvolution?.findFirst === 'function'
        ) {
          const existingEvolution = await tx.clinicalEvolution.findFirst({
            where: { appointmentId: appt.id, professionalId },
            select: { id: true },
          });
          if (existingEvolution) {
            throw new ClinicalRoutineError(
              'Este rascunho rápido já foi transformado em evolução.',
              409,
            );
          }
        }
        throw new ClinicalRoutineError(
          'Escreva uma anotação rápida antes de transformar em evolução.',
          400,
        );
      }

      // Atomically consume the stored draft before inserting the evolution to prevent duplicate promotions
      if (hasStoredDraft) {
        const cleared = await tx.appointment.updateMany({
          where: {
            id: appt.id,
            professionalId,
            quickDraftCiphertext: { not: null },
          },
          data: {
            quickDraftCiphertext: null,
            quickDraftIv: null,
            quickDraftTag: null,
            quickDraftUpdatedAt: null,
          },
        });
        if (!cleared || cleared.count !== 1) {
          throw new ClinicalRoutineError(
            'Este rascunho rápido já foi transformado em evolução.',
            409,
          );
        }
      }

      const zone = appt.professional?.timezone || 'America/Sao_Paulo';
      if (!appt.patientId) {
        throw new ClinicalRoutineError(
          'Aprove o pedido e vincule um paciente antes de registrar evolução.',
          400,
        );
      }
      const sessionDateIso = DateTime.fromJSDate(appt.startsAt, { zone }).toISODate()!;
      const evoTitle = options.title?.trim() || 'Evolução da sessão';
      const nextFocusClean = options.nextSessionFocus?.trim() || '';
      const nextFocusLimited = nextFocusClean ? nextFocusClean.slice(0, 500) : null;

      const created = await tx.clinicalEvolution.create({
        data: {
          professionalId,
          patientId: appt.patientId,
          appointmentId: appt.id,
          sessionDate: dateOnlyIsoToUtcDate(sessionDateIso),
          title: this.encryptText(evoTitle, professionalId),
          content: this.encryptText(text, professionalId),
          nextSessionFocusCiphertext: nextFocusLimited
            ? this.encryptText(nextFocusLimited, professionalId)
            : null,
        },
      });

      return { created, sessionDateIso, evoTitle, text, nextSessionFocus: nextFocusLimited };
    };

    const {
      created: evolution,
      sessionDateIso,
      evoTitle,
      text,
      nextSessionFocus,
    } =
      typeof (this.prisma as unknown as { $transaction?: unknown }).$transaction ===
      'function'
        ? await (this.prisma as any).$transaction(runPromote)
        : await runPromote(this.prisma);

    return {
      evolution: {
        id: evolution.id,
        patientId: evolution.patientId,
        appointmentId: evolution.appointmentId ?? null,
        sessionDate: sessionDateIso,
        title: evoTitle,
        content: text,
        nextSessionFocus,
        createdAt:
          evolution.createdAt instanceof Date
            ? evolution.createdAt.toISOString()
            : now.toISOString(),
      },
      draftCleared: true,
    };
  }

  /* ---------- Modelos de Anamnese Estruturada ---------- */

  private async ensureDefaultAnamnesisTemplates() {
    if (typeof this.prisma.anamnesisTemplate?.findMany !== 'function') {
      return;
    }
    const existingDefaults = await this.prisma.anamnesisTemplate.findMany({
      where: { professionalId: null },
      select: { id: true, category: true, title: true },
    });
    const existingCategories = new Set(existingDefaults.map((t) => t.category));

    for (const def of DEFAULT_ANAMNESIS_TEMPLATES) {
      if (existingCategories.has(def.category)) continue;
      if (typeof this.prisma.anamnesisTemplate.create === 'function') {
        await this.prisma.anamnesisTemplate.create({
          data: {
            professionalId: null,
            title: def.title,
            category: def.category,
            fieldsJson: def.fieldsJson as unknown as object,
            isActive: true,
          },
        });
      }
    }
  }

  private serializeTemplate(tpl: any) {
    return {
      id: tpl.id,
      professionalId: tpl.professionalId ?? null,
      isSystem: tpl.professionalId === null || tpl.professionalId === undefined,
      title: tpl.title,
      category: tpl.category as AnamnesisCategory,
      fields: Array.isArray(tpl.fieldsJson)
        ? (tpl.fieldsJson as AnamnesisFieldDef[])
        : [],
      isActive: Boolean(tpl.isActive ?? true),
      createdAt:
        tpl.createdAt instanceof Date
          ? tpl.createdAt.toISOString()
          : String(tpl.createdAt ?? ''),
    };
  }

  async listAnamnesisTemplates(professionalId: string) {
    await this.ensureDefaultAnamnesisTemplates();
    const rows = await this.prisma.anamnesisTemplate.findMany({
      where: {
        isActive: true,
        OR: [{ professionalId: null }, { professionalId }],
      },
      orderBy: [{ createdAt: 'asc' }],
    });
    const categoryOrder: Record<string, number> = {
      adult: 1,
      child: 2,
      couple: 3,
      custom: 4,
    };
    rows.sort((a: any, b: any) => {
      const oa = categoryOrder[a.category] ?? 9;
      const ob = categoryOrder[b.category] ?? 9;
      if (oa !== ob) return oa - ob;
      return String(a.title || '').localeCompare(String(b.title || ''), 'pt-BR');
    });
    return {
      templates: rows.map((r: any) => this.serializeTemplate(r)),
    };
  }

  async createAnamnesisTemplate(
    professionalId: string,
    input: {
      title: string;
      category?: AnamnesisCategory;
      fields: AnamnesisFieldDef[];
    },
  ) {
    const cleanTitle = input.title.trim();
    if (cleanTitle.length < 2) {
      throw new ClinicalRoutineError('Informe o título do modelo.', 400);
    }
    if (!Array.isArray(input.fields) || input.fields.length === 0) {
      throw new ClinicalRoutineError('Adicione pelo menos um campo ao modelo.', 400);
    }
    const created = await this.prisma.anamnesisTemplate.create({
      data: {
        professionalId,
        title: cleanTitle.slice(0, 140),
        category: input.category && input.category !== 'custom' ? input.category : 'custom',
        fieldsJson: input.fields.slice(0, 30) as unknown as object,
        isActive: true,
      },
    });
    return { template: this.serializeTemplate(created) };
  }

  async updateAnamnesisTemplate(
    professionalId: string,
    templateId: string,
    input: {
      title?: string;
      fields?: AnamnesisFieldDef[];
      isActive?: boolean;
    },
  ) {
    const existing = await this.prisma.anamnesisTemplate.findFirst({
      where: { id: templateId, professionalId },
    });
    if (!existing) {
      throw new ClinicalRoutineError('Modelo não encontrado ou protegido.', 404);
    }
    const updated = await this.prisma.anamnesisTemplate.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim().slice(0, 140) } : {}),
        ...(input.fields !== undefined
          ? { fieldsJson: input.fields.slice(0, 30) as unknown as object }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
    return { template: this.serializeTemplate(updated) };
  }

  async deleteAnamnesisTemplate(professionalId: string, templateId: string) {
    const existing = await this.prisma.anamnesisTemplate.findFirst({
      where: { id: templateId, professionalId },
    });
    if (!existing) {
      throw new ClinicalRoutineError('Modelo não encontrado ou protegido.', 404);
    }
    await this.prisma.anamnesisTemplate.delete({ where: { id: existing.id } });
    return { deleted: true, id: existing.id };
  }

  /* ---------- Anamneses Estruturadas do Paciente (AES-256-GCM) ---------- */

  private serializeAnamnesis(row: any, professionalId: string) {
    let parsedContent: {
      fields?: Array<{ key: string; label: string; value: string }>;
      answers?: Record<string, string>;
    } = {};
    try {
      const jsonStr = this.decryptEnv(
        row.contentCiphertext,
        row.contentIv,
        row.contentTag,
        professionalId,
      );
      parsedContent = JSON.parse(jsonStr);
    } catch {
      parsedContent = {};
    }
    return {
      id: row.id,
      patientId: row.patientId,
      templateId: row.templateId ?? null,
      title: row.title,
      fields: Array.isArray(parsedContent.fields) ? parsedContent.fields : [],
      answers: parsedContent.answers ?? {},
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : String(row.createdAt ?? ''),
      updatedAt:
        row.updatedAt instanceof Date
          ? row.updatedAt.toISOString()
          : String(row.updatedAt ?? ''),
    };
  }

  async listPatientAnamneses(professionalId: string, patientId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, professionalId },
      select: { id: true },
    });
    if (!patient) {
      throw new ClinicalRoutineError('Paciente não encontrado.', 404);
    }
    const rows = await this.prisma.patientAnamnesis.findMany({
      where: { professionalId, patientId: patient.id },
      orderBy: { updatedAt: 'desc' },
    });
    return {
      anamneses: rows.map((r: any) => this.serializeAnamnesis(r, professionalId)),
    };
  }

  async createPatientAnamnesis(
    professionalId: string,
    patientId: string,
    input: {
      templateId?: string | null;
      title: string;
      fields: Array<{ key: string; label: string; value: string }>;
    },
  ) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, professionalId },
      select: { id: true },
    });
    if (!patient) {
      throw new ClinicalRoutineError('Paciente não encontrado.', 404);
    }

    const answers: Record<string, string> = {};
    for (const f of input.fields) {
      answers[f.key] = String(f.value ?? '');
    }
    const payload = JSON.stringify({ fields: input.fields, answers });
    const env = this.encryptEnv(payload, professionalId);

    const created = await this.prisma.patientAnamnesis.create({
      data: {
        professionalId,
        patientId: patient.id,
        templateId: input.templateId ?? null,
        title: input.title.trim().slice(0, 160) || 'Anamnese',
        contentCiphertext: env.ciphertext,
        contentIv: env.iv,
        contentTag: env.tag,
      },
    });
    return { anamnesis: this.serializeAnamnesis(created, professionalId) };
  }

  async updatePatientAnamnesis(
    professionalId: string,
    patientId: string,
    anamnesisId: string,
    input: {
      title?: string;
      fields: Array<{ key: string; label: string; value: string }>;
    },
  ) {
    const existing = await this.prisma.patientAnamnesis.findFirst({
      where: { id: anamnesisId, patientId, professionalId },
    });
    if (!existing) {
      throw new ClinicalRoutineError('Anamnese não encontrada.', 404);
    }

    const answers: Record<string, string> = {};
    for (const f of input.fields) {
      answers[f.key] = String(f.value ?? '');
    }
    const payload = JSON.stringify({ fields: input.fields, answers });
    const env = this.encryptEnv(payload, professionalId);

    const updated = await this.prisma.patientAnamnesis.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined
          ? { title: input.title.trim().slice(0, 160) || existing.title }
          : {}),
        contentCiphertext: env.ciphertext,
        contentIv: env.iv,
        contentTag: env.tag,
      },
    });
    return { anamnesis: this.serializeAnamnesis(updated, professionalId) };
  }

  async deletePatientAnamnesis(
    professionalId: string,
    patientId: string,
    anamnesisId: string,
  ) {
    const existing = await this.prisma.patientAnamnesis.findFirst({
      where: { id: anamnesisId, patientId, professionalId },
      select: { id: true },
    });
    if (!existing) {
      throw new ClinicalRoutineError('Anamnese não encontrada.', 404);
    }
    await this.prisma.patientAnamnesis.delete({ where: { id: existing.id } });
    return { deleted: true, id: existing.id };
  }

  /* ---------- Estrutura da Última Evolução (sem copiar narrativa clínica) ---------- */

  async getLastEvolutionStructure(professionalId: string, patientId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, professionalId },
      select: { id: true },
    });
    if (!patient) {
      throw new ClinicalRoutineError('Paciente não encontrado.', 404);
    }
    const latest = await this.prisma.clinicalEvolution.findFirst({
      where: { professionalId, patientId: patient.id },
      orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
      select: { id: true, sessionDate: true, content: true },
    });
    if (!latest) {
      return {
        hasPrevious: false,
        sessionDate: null,
        structure: '',
      };
    }
    const decrypted = this.decryptText(latest.content, professionalId);
    const structure = extractEvolutionStructure(decrypted);
    return {
      hasPrevious: true,
      sessionDate: toDateOnlyIso(latest.sessionDate),
      structure,
    };
  }
}
