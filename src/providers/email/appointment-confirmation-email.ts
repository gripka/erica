import { AppointmentModality, PrismaClient } from '@prisma/client';
import { DEFAULT_TIMEZONE } from '../../config/constants';
import { resolvePublicSiteConfig } from '../../config/public-url';
import { formatFullDatePtBr, formatTimePtBr } from '../../lib/date';
import { maskEmail } from '../../lib/phone';
import { formatBrlCents } from '../../modules/finance/pix';
import {
  buildPatientSelfServiceUrl,
  issueAppointmentActionToken,
} from '../../modules/self-service/appointment-action-token';
import type { IntegrationOutboxService, OutboxJobRow } from '../../lib/integration-outbox';
import { PermanentOutboxError } from '../../lib/integration-outbox';
import { EmailLogger, EmailProvider, SendEmailInput, SendEmailResult } from './email.provider';

export interface InitialConfirmationEmailInput {
  professionalId: string;
  appointmentId: string;
  professionalName: string;
  professionalCrp?: string | null;
  /** Exclusively the professional's public/contact email (never the Google login email). */
  professionalEmail?: string | null;
  clinicAddress?: string | null;
  patientName: string;
  patientEmail?: string | null;
  startsAt: Date;
  endsAt: Date;
  timezone?: string | null;
  modality: AppointmentModality;
  meetingUrl?: string | null;
  manageUrl?: string | null;
  appBaseUrl?: string;
}

export interface AppointmentReminderEmailInput {
  professionalId: string;
  appointmentId: string;
  professionalName: string;
  professionalCrp?: string | null;
  professionalEmail?: string | null;
  clinicAddress?: string | null;
  patientName: string;
  patientEmail: string;
  startsAt: Date;
  endsAt: Date;
  timezone?: string | null;
  modality: AppointmentModality;
  meetingUrl?: string | null;
  windowKey: '24H' | '2H';
  manageUrl: string;
  appBaseUrl?: string;
}

export interface PatientSelfCancelledProfessionalEmailInput {
  professionalId: string;
  appointmentId: string;
  professionalName: string;
  professionalEmail?: string | null;
  patientName: string;
  startsAt: Date;
  endsAt: Date;
  timezone?: string | null;
  modality: AppointmentModality;
  waitingListMatchCount: number;
  appBaseUrl?: string;
}

export interface PatientSelfRescheduledEmailInput {
  professionalId: string;
  appointmentId: string;
  professionalName: string;
  professionalCrp?: string | null;
  professionalEmail?: string | null;
  patientName: string;
  patientEmail?: string | null;
  previousStartsAt: Date;
  previousEndsAt: Date;
  startsAt: Date;
  endsAt: Date;
  timezone?: string | null;
  modality: AppointmentModality;
  clinicAddress?: string | null;
  meetingUrl?: string | null;
  manageUrl?: string | null;
  appBaseUrl?: string;
}

export interface SeriesConfirmationEmailInput {
  professionalId: string;
  seriesGroupId: string;
  professionalName: string;
  professionalCrp?: string | null;
  /** Exclusively the professional's public/contact email (never the Google login email). */
  professionalEmail?: string | null;
  clinicAddress?: string | null;
  patientName: string;
  patientEmail?: string | null;
  frequency: string;
  startTime: string;
  endTime: string;
  sessionDates: string[];
  timezone?: string | null;
  modality: AppointmentModality;
  appBaseUrl?: string;
}

export interface BookingRequestReceivedPatientEmailInput {
  professionalId: string;
  appointmentId: string;
  professionalName: string;
  professionalCrp?: string | null;
  /** Exclusively the professional's public/contact email (never the Google login email). */
  professionalEmail?: string | null;
  clinicAddress?: string | null;
  patientName: string;
  patientEmail?: string | null;
  startsAt: Date;
  endsAt: Date;
  timezone?: string | null;
  modality: AppointmentModality;
  appBaseUrl?: string;
}

export interface ProfessionalBookingAlertEmailInput {
  professionalId: string;
  appointmentId: string;
  professionalName: string;
  /** Professional's notification email (public/contact email first, Google login email as fallback). */
  professionalEmail?: string | null;
  patientName: string;
  patientPhone?: string | null;
  patientEmail?: string | null;
  startsAt: Date;
  endsAt: Date;
  timezone?: string | null;
  modality: AppointmentModality;
  clinicAddress?: string | null;
  meetingUrl?: string | null;
  appBaseUrl?: string;
}

export interface PixChargeEmailInput {
  professionalId: string;
  appointmentId: string;
  professionalName: string;
  professionalCrp?: string | null;
  /** Exclusively the professional's public/contact email (never the Google login email). */
  professionalEmail?: string | null;
  patientName: string;
  patientEmail: string;
  startsAt: Date;
  endsAt: Date;
  timezone?: string | null;
  amountCents: number;
  brCode: string;
  appBaseUrl?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBrazilianPhoneDisplay(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  const local =
    digits.startsWith('55') && (digits.length === 12 || digits.length === 13)
      ? digits.slice(2)
      : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return raw.trim() || null;
}

const HONORIFIC_GREETING_PREFIXES = new Set([
  'dr',
  'dr.',
  'dra',
  'dra.',
  'psi',
  'psi.',
  'prof',
  'prof.',
  'profa',
  'profa.',
]);

function resolveProfessionalGreetingName(rawName?: string | null): string {
  const parts = (rawName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Profissional';
  if (
    parts.length >= 2 &&
    HONORIFIC_GREETING_PREFIXES.has(parts[0]!.toLowerCase())
  ) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0]!;
}

interface EmailDetailRow {
  label: string;
  valueHtml: string;
}

function renderEmailDetailRows(rows: EmailDetailRow[]): string {
  const rowsHtml = rows
    .map((row, index) => {
      const borderStyle =
        index < rows.length - 1 ? 'border-bottom:1px solid #e6ece8;' : '';
      return `<tr>
        <td style="padding:10px 0;vertical-align:top;box-sizing:border-box;${borderStyle}overflow-wrap:anywhere;word-break:break-word;">
          <div style="font-size:12px;font-weight:600;color:#52635d;margin:0 0 4px;line-height:1.35;">${escapeHtml(row.label)}</div>
          <div style="font-size:14px;font-weight:600;color:#18241d;line-height:1.45;overflow-wrap:anywhere;word-break:break-word;">${row.valueHtml}</div>
        </td>
      </tr>`;
    })
    .join('\n      ');

  return `<div style="width:100%;max-width:100%;box-sizing:border-box;background:#f8f7f3;border:1px solid #dfe5e0;border-radius:10px;padding:4px 14px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:100%;border-collapse:collapse;table-layout:fixed;">
      ${rowsHtml}
    </table>
  </div>`;
}

function renderEmailShell(
  title: string,
  innerHtml: string,
  siteHost: string,
  supportEmail: string,
): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#f8f7f3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,sans-serif;color:#18241d;-webkit-text-size-adjust:100%;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:100%;border-collapse:collapse;table-layout:fixed;background:#f8f7f3;">
    <tr>
      <td align="center" style="padding:20px 12px;box-sizing:border-box;">
        <div style="max-width:560px;width:100%;margin:0 auto;background:#ffffff;border:1px solid #dfe5e0;border-radius:14px;padding:22px;box-sizing:border-box;text-align:left;overflow-wrap:anywhere;word-break:break-word;">
          ${innerHtml}
          <div style="margin:18px 0 0;padding:12px 0 0;border-top:1px solid #e6ece8;font-size:11px;line-height:1.5;color:#62756a;">
            Enviado via <strong style="color:#134a31;">VernaPsi</strong> &middot; ${escapeHtml(siteHost)} &middot; Suporte: <a href="mailto:${escapeHtml(supportEmail)}" style="color:#134a31;text-decoration:none;">${escapeHtml(supportEmail)}</a>
          </div>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildInitialConfirmationEmailContent(
  input: InitialConfirmationEmailInput,
): { subject: string; text: string; html: string } {
  const tz = input.timezone || DEFAULT_TIMEZONE;
  const fullDate = formatFullDatePtBr(input.startsAt, tz);
  const startTime = formatTimePtBr(input.startsAt, tz);
  const endTime = formatTimePtBr(input.endsAt, tz);
  const tzLabel = tz === 'America/Sao_Paulo' ? 'Horário de Brasília' : tz;
  const patientName = input.patientName.trim() || 'Paciente';
  const profLine = input.professionalCrp
    ? `${input.professionalName} (CRP ${input.professionalCrp})`
    : input.professionalName;
  const modalityLabel =
    input.modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';

  const detailLines: string[] = [
    `Profissional: ${profLine}`,
    `Data e horário: ${fullDate}, das ${startTime} às ${endTime} (${tzLabel})`,
    `Modalidade: ${modalityLabel}`,
  ];

  const detailRows: EmailDetailRow[] = [
    {
      label: 'Profissional',
      valueHtml: escapeHtml(profLine),
    },
    {
      label: 'Data e horário',
      valueHtml: `${escapeHtml(fullDate)}, das ${escapeHtml(startTime)} às ${escapeHtml(endTime)} (${escapeHtml(tzLabel)})`,
    },
    {
      label: 'Modalidade',
      valueHtml: escapeHtml(modalityLabel),
    },
  ];

  if (input.modality === AppointmentModality.ONLINE && input.meetingUrl) {
    detailLines.push(`Videochamada pelo Google Meet: ${input.meetingUrl}`);
    detailRows.push({
      label: 'Videochamada',
      valueHtml: `<a href="${escapeHtml(input.meetingUrl)}" style="display:inline-block;padding:8px 14px;background:#134a31;color:#f8f7f3;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;line-height:1.3;">Entrar no Google Meet</a><div style="margin-top:8px;font-weight:400;font-size:12px;color:#52635d;line-height:1.45;word-break:break-all;overflow-wrap:anywhere;">${escapeHtml(input.meetingUrl)}</div>`,
    });
  } else if (
    input.modality === AppointmentModality.IN_PERSON &&
    input.clinicAddress
  ) {
    detailLines.push(`Endereço do consultório: ${input.clinicAddress}`);
    detailRows.push({
      label: 'Endereço',
      valueHtml: escapeHtml(input.clinicAddress),
    });
  }

  const noticeText =
    'Observação: esta é uma confirmação inicial enviada por e-mail enquanto o canal de atendimento pelo WhatsApp não está ativo no sistema.';

  const manageUrl = input.manageUrl?.trim() || null;
  const manageTextLines = manageUrl
    ? [
        '',
        'Confirmar presença ou gerenciar horário:',
        manageUrl,
      ]
    : [];
  const manageHtml = manageUrl
    ? `<div style="margin:18px 0 0;">
        <a href="${escapeHtml(manageUrl)}" style="display:inline-block;padding:11px 18px;background:#134a31;color:#f8f7f3;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;line-height:1.3;">Confirmar presença ou gerenciar horário</a>
      </div>`
    : '';

  const site = resolvePublicSiteConfig(input.appBaseUrl);
  const subject = `Confirmação inicial da sua consulta — ${input.professionalName}`;
  const text = [
    `Olá, ${patientName}!`,
    '',
    'Sua consulta foi confirmada com os seguintes detalhes:',
    ...detailLines,
    ...manageTextLines,
    '',
    noticeText,
    '',
    'Atenciosamente,',
    profLine,
    '',
    `VernaPsi — ${site.host} · Suporte: ${site.supportEmail}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#134a31;">Confirmação inicial da consulta</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word;">Olá, <strong>${escapeHtml(patientName)}</strong>! Sua consulta foi confirmada.</p>
    ${renderEmailDetailRows(detailRows)}
    ${manageHtml}
    <p style="margin:16px 0 0;padding:12px 14px;width:100%;max-width:100%;box-sizing:border-box;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:13px;line-height:1.5;color:#92400e;overflow-wrap:anywhere;word-break:break-word;">
      ${escapeHtml(noticeText)}
    </p>
    <p style="margin:18px 0 4px;padding:0;font-size:13px;line-height:1.5;color:#52635d;box-sizing:border-box;overflow-wrap:anywhere;word-break:break-word;">
      Atenciosamente,<br>
      <strong style="color:#18241d;">${escapeHtml(profLine)}</strong>
    </p>`,
    site.host,
    site.supportEmail,
  );

  return { subject, text, html };
}

export function buildAppointmentReminderEmailContent(
  input: AppointmentReminderEmailInput,
): { subject: string; text: string; html: string } {
  const tz = input.timezone || DEFAULT_TIMEZONE;
  const fullDate = formatFullDatePtBr(input.startsAt, tz);
  const startTime = formatTimePtBr(input.startsAt, tz);
  const endTime = formatTimePtBr(input.endsAt, tz);
  const tzLabel = tz === 'America/Sao_Paulo' ? 'Horário de Brasília' : tz;
  const firstName = (input.patientName.trim().split(/\s+/)[0] || 'Paciente');
  const profLine = input.professionalCrp
    ? `${input.professionalName} (CRP ${input.professionalCrp})`
    : input.professionalName;
  const modalityLabel =
    input.modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';
  const leadLabel =
    input.windowKey === '2H'
      ? 'Seu atendimento começa em breve.'
      : 'Lembrete do seu próximo atendimento.';

  const detailLines: string[] = [
    `Profissional: ${profLine}`,
    `Data e horário: ${fullDate}, das ${startTime} às ${endTime} (${tzLabel})`,
    `Modalidade: ${modalityLabel}`,
  ];
  const detailRows: EmailDetailRow[] = [
    { label: 'Profissional', valueHtml: escapeHtml(profLine) },
    {
      label: 'Data e horário',
      valueHtml: `${escapeHtml(fullDate)}, das ${escapeHtml(startTime)} às ${escapeHtml(endTime)} (${escapeHtml(tzLabel)})`,
    },
    { label: 'Modalidade', valueHtml: escapeHtml(modalityLabel) },
  ];

  if (input.modality === AppointmentModality.IN_PERSON && input.clinicAddress) {
    detailLines.push(`Endereço: ${input.clinicAddress}`);
    detailRows.push({ label: 'Endereço', valueHtml: escapeHtml(input.clinicAddress) });
  } else if (input.modality === AppointmentModality.ONLINE && input.meetingUrl) {
    detailLines.push(`Link de acesso: ${input.meetingUrl}`);
    detailRows.push({
      label: 'Acesso online',
      valueHtml: `<a href="${escapeHtml(input.meetingUrl)}" style="color:#134a31;font-weight:600;word-break:break-all;">${escapeHtml(input.meetingUrl)}</a>`,
    });
  }

  const site = resolvePublicSiteConfig(input.appBaseUrl);
  // Subject is intentionally discreet for mobile lock screens (no clinical terms).
  const subject = `Lembrete de atendimento — ${input.professionalName}`;
  const text = [
    `Olá, ${firstName}!`,
    '',
    leadLabel,
    ...detailLines,
    '',
    'Confirmar presença ou gerenciar horário:',
    input.manageUrl,
    '',
    'Atenciosamente,',
    profLine,
    '',
    `VernaPsi — ${site.host}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 10px;font-size:20px;line-height:1.3;color:#134a31;">Lembrete de atendimento</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">Olá, <strong>${escapeHtml(firstName)}</strong>. ${escapeHtml(leadLabel)}</p>
    ${renderEmailDetailRows(detailRows)}
    <div style="margin:20px 0 0;">
      <a href="${escapeHtml(input.manageUrl)}" style="display:inline-block;padding:11px 18px;background:#134a31;color:#f8f7f3;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;line-height:1.3;">Confirmar presença ou gerenciar horário</a>
    </div>
    <p style="margin:18px 0 4px;padding:0;font-size:13px;line-height:1.5;color:#52635d;">
      Atenciosamente,<br>
      <strong style="color:#18241d;">${escapeHtml(profLine)}</strong>
    </p>`,
    site.host,
    site.supportEmail,
  );

  return { subject, text, html };
}

export function buildPatientSelfCancelledProfessionalEmailContent(
  input: PatientSelfCancelledProfessionalEmailInput,
): { subject: string; text: string; html: string } {
  const tz = input.timezone || DEFAULT_TIMEZONE;
  const fullDate = formatFullDatePtBr(input.startsAt, tz);
  const startTime = formatTimePtBr(input.startsAt, tz);
  const endTime = formatTimePtBr(input.endsAt, tz);
  const modalityLabel =
    input.modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';
  const site = resolvePublicSiteConfig(input.appBaseUrl);
  const panelUrl = `${site.baseUrl}/painel/agenda`;
  const wlCount = Math.max(0, Math.floor(input.waitingListMatchCount || 0));
  const wlNotice =
    wlCount > 0
      ? wlCount === 1
        ? 'Há 1 pessoa na lista de espera compatível com este horário — acesse o painel para encaixar.'
        : `Há ${wlCount} pessoas na lista de espera compatíveis com este horário — acesse o painel para encaixar.`
      : null;

  const subject = `Horário cancelado pelo paciente — ${fullDate} às ${startTime}`;
  const detailRows: EmailDetailRow[] = [
    { label: 'Paciente', valueHtml: escapeHtml(input.patientName || 'Paciente') },
    {
      label: 'Horário liberado',
      valueHtml: `${escapeHtml(fullDate)}, das ${escapeHtml(startTime)} às ${escapeHtml(endTime)}`,
    },
    { label: 'Modalidade', valueHtml: escapeHtml(modalityLabel) },
  ];

  const text = [
    `Olá, ${input.professionalName}.`,
    '',
    'Um horário foi cancelado pelo próprio paciente através do link de gerenciamento:',
    `Paciente: ${input.patientName || 'Paciente'}`,
    `Horário liberado: ${fullDate}, das ${startTime} às ${endTime}`,
    `Modalidade: ${modalityLabel}`,
    ...(wlNotice ? ['', wlNotice] : []),
    '',
    `Abrir agenda: ${panelUrl}`,
    '',
    `VernaPsi — ${site.host}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 10px;font-size:19px;line-height:1.3;color:#134a31;">Horário cancelado pelo paciente</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.5;">O horário abaixo foi liberado na sua agenda pelo link de autoatendimento.</p>
    ${renderEmailDetailRows(detailRows)}
    ${wlNotice ? `<p style="margin:16px 0 0;padding:12px 14px;background:#f3f7f4;border:1px solid #d7e3dc;border-radius:10px;font-size:13px;line-height:1.5;color:#18241d;">${escapeHtml(wlNotice)}</p>` : ''}
    <div style="margin:18px 0 0;">
      <a href="${escapeHtml(panelUrl)}" style="display:inline-block;padding:10px 16px;background:#134a31;color:#f8f7f3;text-decoration:none;border-radius:10px;font-size:13px;font-weight:600;">Abrir Agenda</a>
    </div>`,
    site.host,
    site.supportEmail,
  );

  return { subject, text, html };
}

export function buildPatientSelfRescheduledPatientEmailContent(
  input: PatientSelfRescheduledEmailInput,
): { subject: string; text: string; html: string } {
  const tz = input.timezone || DEFAULT_TIMEZONE;
  const oldDate = formatFullDatePtBr(input.previousStartsAt, tz);
  const oldTime = formatTimePtBr(input.previousStartsAt, tz);
  const newDate = formatFullDatePtBr(input.startsAt, tz);
  const newStart = formatTimePtBr(input.startsAt, tz);
  const newEnd = formatTimePtBr(input.endsAt, tz);
  const firstName = input.patientName.trim().split(/\s+/)[0] || 'Paciente';
  const profLine = input.professionalCrp
    ? `${input.professionalName} (CRP ${input.professionalCrp})`
    : input.professionalName;
  const modalityLabel =
    input.modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';
  const site = resolvePublicSiteConfig(input.appBaseUrl);

  const detailRows: EmailDetailRow[] = [
    { label: 'Profissional', valueHtml: escapeHtml(profLine) },
    { label: 'Novo horário', valueHtml: `${escapeHtml(newDate)}, das ${escapeHtml(newStart)} às ${escapeHtml(newEnd)}` },
    { label: 'Horário anterior', valueHtml: `${escapeHtml(oldDate)} às ${escapeHtml(oldTime)}` },
    { label: 'Modalidade', valueHtml: escapeHtml(modalityLabel) },
  ];
  if (input.modality === AppointmentModality.IN_PERSON && input.clinicAddress) {
    detailRows.push({ label: 'Endereço', valueHtml: escapeHtml(input.clinicAddress) });
  }
  const subject = `Horário atualizado — ${input.professionalName}`;
  const text = [
    `Olá, ${firstName}!`,
    '',
    'Seu atendimento foi remarcado com sucesso.',
    `Profissional: ${profLine}`,
    `Novo horário: ${newDate}, das ${newStart} às ${newEnd}`,
    `Horário anterior: ${oldDate} às ${oldTime}`,
    `Modalidade: ${modalityLabel}`,
    ...(input.manageUrl ? ['', 'Gerenciar horário:', input.manageUrl] : []),
    '',
    `VernaPsi — ${site.host}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 10px;font-size:19px;line-height:1.3;color:#134a31;">Horário atualizado</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.5;">Olá, <strong>${escapeHtml(firstName)}</strong>. Seu atendimento foi remarcado.</p>
    ${renderEmailDetailRows(detailRows)}
    ${input.manageUrl ? `<div style="margin:18px 0 0;"><a href="${escapeHtml(input.manageUrl)}" style="display:inline-block;padding:10px 16px;background:#134a31;color:#f8f7f3;text-decoration:none;border-radius:10px;font-size:13px;font-weight:600;">Confirmar presença ou gerenciar horário</a></div>` : ''}`,
    site.host,
    site.supportEmail,
  );
  return { subject, text, html };
}

export function buildPatientSelfRescheduledProfessionalEmailContent(
  input: PatientSelfRescheduledEmailInput,
): { subject: string; text: string; html: string } {
  const tz = input.timezone || DEFAULT_TIMEZONE;
  const oldDate = formatFullDatePtBr(input.previousStartsAt, tz);
  const oldTime = formatTimePtBr(input.previousStartsAt, tz);
  const newDate = formatFullDatePtBr(input.startsAt, tz);
  const newStart = formatTimePtBr(input.startsAt, tz);
  const newEnd = formatTimePtBr(input.endsAt, tz);
  const site = resolvePublicSiteConfig(input.appBaseUrl);
  const panelUrl = `${site.baseUrl}/painel/agenda`;
  const subject = `Consulta remarcada pelo paciente — ${newDate} às ${newStart}`;

  const detailRows: EmailDetailRow[] = [
    { label: 'Paciente', valueHtml: escapeHtml(input.patientName || 'Paciente') },
    { label: 'Horário anterior', valueHtml: `${escapeHtml(oldDate)} às ${escapeHtml(oldTime)}` },
    { label: 'Novo horário', valueHtml: `${escapeHtml(newDate)}, das ${escapeHtml(newStart)} às ${escapeHtml(newEnd)}` },
  ];

  const text = [
    `Olá, ${input.professionalName}.`,
    '',
    'Um atendimento foi remarcado pelo próprio paciente:',
    `Paciente: ${input.patientName || 'Paciente'}`,
    `Horário anterior: ${oldDate} às ${oldTime}`,
    `Novo horário: ${newDate}, das ${newStart} às ${newEnd}`,
    '',
    `Abrir agenda: ${panelUrl}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 10px;font-size:19px;line-height:1.3;color:#134a31;">Consulta remarcada pelo paciente</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.5;">O paciente alterou o horário pelo link de autoatendimento.</p>
    ${renderEmailDetailRows(detailRows)}
    <div style="margin:18px 0 0;"><a href="${escapeHtml(panelUrl)}" style="display:inline-block;padding:10px 16px;background:#134a31;color:#f8f7f3;text-decoration:none;border-radius:10px;font-size:13px;font-weight:600;">Abrir Agenda</a></div>`,
    site.host,
    site.supportEmail,
  );
  return { subject, text, html };
}

export function buildBookingRequestReceivedPatientEmailContent(
  input: BookingRequestReceivedPatientEmailInput,
): { subject: string; text: string; html: string } {
  const tz = input.timezone || DEFAULT_TIMEZONE;
  const fullDate = formatFullDatePtBr(input.startsAt, tz);
  const startTime = formatTimePtBr(input.startsAt, tz);
  const endTime = formatTimePtBr(input.endsAt, tz);
  const tzLabel = tz === 'America/Sao_Paulo' ? 'Horário de Brasília' : tz;
  const patientName = input.patientName.trim() || 'Paciente';
  const profLine = input.professionalCrp
    ? `${input.professionalName} (CRP ${input.professionalCrp})`
    : input.professionalName;
  const modalityLabel =
    input.modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';

  const detailLines: string[] = [
    `Profissional: ${profLine}`,
    `Data e horário solicitados: ${fullDate}, das ${startTime} às ${endTime} (${tzLabel})`,
    `Modalidade: ${modalityLabel}`,
    'Situação: Aguardando confirmação do profissional',
  ];

  const detailRows: EmailDetailRow[] = [
    {
      label: 'Profissional',
      valueHtml: escapeHtml(profLine),
    },
    {
      label: 'Data e horário solicitados',
      valueHtml: `${escapeHtml(fullDate)}, das ${escapeHtml(startTime)} às ${escapeHtml(endTime)} (${escapeHtml(tzLabel)})`,
    },
    {
      label: 'Modalidade',
      valueHtml: escapeHtml(modalityLabel),
    },
    {
      label: 'Situação',
      valueHtml: '<span style="color:#92400e;">Aguardando confirmação do profissional</span>',
    },
  ];

  if (
    input.modality === AppointmentModality.IN_PERSON &&
    input.clinicAddress
  ) {
    detailLines.push(`Endereço do consultório: ${input.clinicAddress}`);
    detailRows.push({
      label: 'Endereço',
      valueHtml: escapeHtml(input.clinicAddress),
    });
  }

  const noticeText =
    input.modality === AppointmentModality.ONLINE
      ? 'Sua solicitação ainda aguarda confirmação do profissional. Assim que for aprovada, você receberá um novo e-mail com a confirmação e o link da videochamada.'
      : 'Sua solicitação ainda aguarda confirmação do profissional. Assim que for aprovada, você receberá um novo e-mail confirmando o horário.';

  const site = resolvePublicSiteConfig(input.appBaseUrl);
  const subject = `Solicitação de agendamento recebida — ${input.professionalName}`;
  const text = [
    `Olá, ${patientName}!`,
    '',
    'Recebemos a sua solicitação de agendamento com os seguintes dados:',
    ...detailLines,
    '',
    noticeText,
    '',
    'Atenciosamente,',
    profLine,
    '',
    `VernaPsi — ${site.host} · Suporte: ${site.supportEmail}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#134a31;">Solicitação de agendamento recebida</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word;">Olá, <strong>${escapeHtml(patientName)}</strong>! Recebemos seu pedido de horário.</p>
    ${renderEmailDetailRows(detailRows)}
    <p style="margin:16px 0 0;padding:12px 14px;width:100%;max-width:100%;box-sizing:border-box;background:#f8f7f3;border:1px solid #dfe5e0;border-radius:10px;font-size:13px;line-height:1.5;color:#34473c;overflow-wrap:anywhere;word-break:break-word;">
      ${escapeHtml(noticeText)}
    </p>
    <p style="margin:18px 0 4px;padding:0;font-size:13px;line-height:1.5;color:#52635d;box-sizing:border-box;overflow-wrap:anywhere;word-break:break-word;">
      Atenciosamente,<br>
      <strong style="color:#18241d;">${escapeHtml(profLine)}</strong>
    </p>`,
    site.host,
    site.supportEmail,
  );

  return { subject, text, html };
}

export function buildNewBookingRequestProfessionalEmailContent(
  input: ProfessionalBookingAlertEmailInput,
): { subject: string; text: string; html: string } {
  const tz = input.timezone || DEFAULT_TIMEZONE;
  const fullDate = formatFullDatePtBr(input.startsAt, tz);
  const startTime = formatTimePtBr(input.startsAt, tz);
  const endTime = formatTimePtBr(input.endsAt, tz);
  const tzLabel = tz === 'America/Sao_Paulo' ? 'Horário de Brasília' : tz;
  const patientName = input.patientName.trim() || 'Paciente';
  const profFirstName = resolveProfessionalGreetingName(input.professionalName);
  const modalityLabel =
    input.modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';
  const phoneDisplay = formatBrazilianPhoneDisplay(input.patientPhone);
  const patientEmail = input.patientEmail?.trim() || null;

  const site = resolvePublicSiteConfig(input.appBaseUrl);
  const pedidosUrl = `${site.baseUrl}/painel/pedidos`;
  const subject = `Nova solicitação de agendamento — ${patientName}`;

  const detailLines: string[] = [
    `Paciente: ${patientName}`,
    `Data e horário: ${fullDate}, das ${startTime} às ${endTime} (${tzLabel})`,
    `Modalidade: ${modalityLabel}`,
  ];
  const detailRows: EmailDetailRow[] = [
    { label: 'Paciente', valueHtml: escapeHtml(patientName) },
    {
      label: 'Data e horário',
      valueHtml: `${escapeHtml(fullDate)}, das ${escapeHtml(startTime)} às ${escapeHtml(endTime)} (${escapeHtml(tzLabel)})`,
    },
    { label: 'Modalidade', valueHtml: escapeHtml(modalityLabel) },
  ];

  if (phoneDisplay) {
    detailLines.push(`Telefone / WhatsApp: ${phoneDisplay}`);
    detailRows.push({ label: 'Telefone / WhatsApp', valueHtml: escapeHtml(phoneDisplay) });
  }
  if (patientEmail) {
    detailLines.push(`E-mail do paciente: ${patientEmail}`);
    detailRows.push({ label: 'E-mail do paciente', valueHtml: escapeHtml(patientEmail) });
  }

  const text = [
    `Olá, ${profFirstName}.`,
    '',
    'Você recebeu uma nova solicitação de agendamento pelo seu link público:',
    ...detailLines,
    '',
    `Revise e aprove ou recuse o pedido em: ${pedidosUrl}`,
    '',
    `VernaPsi — ${site.host} · Suporte: ${site.supportEmail}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#134a31;">Nova solicitação de agendamento</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word;">Olá, <strong>${escapeHtml(profFirstName)}</strong>. Um paciente solicitou um horário pelo seu link público e aguarda sua confirmação.</p>
    ${renderEmailDetailRows(detailRows)}
    <div style="margin:18px 0 0;">
      <a href="${escapeHtml(pedidosUrl)}" style="display:inline-block;padding:11px 18px;background:#134a31;color:#f8f7f3;text-decoration:none;border-radius:9px;font-size:14px;font-weight:600;line-height:1.3;">Revisar solicitação em Pedidos</a>
    </div>
    <p style="margin:12px 0 0;font-size:12px;color:#62756a;line-height:1.45;word-break:break-all;overflow-wrap:anywhere;">Se o botão não abrir, acesse: ${escapeHtml(pedidosUrl)}</p>`,
    site.host,
    site.supportEmail,
  );

  return { subject, text, html };
}

export function buildConfirmedBookingProfessionalEmailContent(
  input: ProfessionalBookingAlertEmailInput,
): { subject: string; text: string; html: string } {
  const tz = input.timezone || DEFAULT_TIMEZONE;
  const fullDate = formatFullDatePtBr(input.startsAt, tz);
  const startTime = formatTimePtBr(input.startsAt, tz);
  const endTime = formatTimePtBr(input.endsAt, tz);
  const tzLabel = tz === 'America/Sao_Paulo' ? 'Horário de Brasília' : tz;
  const patientName = input.patientName.trim() || 'Paciente';
  const profFirstName = resolveProfessionalGreetingName(input.professionalName);
  const modalityLabel =
    input.modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';
  const phoneDisplay = formatBrazilianPhoneDisplay(input.patientPhone);
  const patientEmail = input.patientEmail?.trim() || null;

  const site = resolvePublicSiteConfig(input.appBaseUrl);
  const agendaUrl = `${site.baseUrl}/painel/agenda`;
  const subject = `Nova consulta confirmada — ${patientName}`;

  const detailLines: string[] = [
    `Paciente: ${patientName}`,
    `Data e horário: ${fullDate}, das ${startTime} às ${endTime} (${tzLabel})`,
    `Modalidade: ${modalityLabel}`,
  ];
  const detailRows: EmailDetailRow[] = [
    { label: 'Paciente', valueHtml: escapeHtml(patientName) },
    {
      label: 'Data e horário',
      valueHtml: `${escapeHtml(fullDate)}, das ${escapeHtml(startTime)} às ${escapeHtml(endTime)} (${escapeHtml(tzLabel)})`,
    },
    { label: 'Modalidade', valueHtml: escapeHtml(modalityLabel) },
  ];

  if (phoneDisplay) {
    detailLines.push(`Telefone / WhatsApp: ${phoneDisplay}`);
    detailRows.push({ label: 'Telefone / WhatsApp', valueHtml: escapeHtml(phoneDisplay) });
  }
  if (patientEmail) {
    detailLines.push(`E-mail do paciente: ${patientEmail}`);
    detailRows.push({ label: 'E-mail do paciente', valueHtml: escapeHtml(patientEmail) });
  }
  if (input.modality === AppointmentModality.ONLINE && input.meetingUrl) {
    detailLines.push(`Link do Google Meet: ${input.meetingUrl}`);
    detailRows.push({
      label: 'Google Meet',
      valueHtml: `<a href="${escapeHtml(input.meetingUrl)}" style="color:#134a31;font-weight:600;word-break:break-all;">${escapeHtml(input.meetingUrl)}</a>`,
    });
  }

  const text = [
    `Olá, ${profFirstName}.`,
    '',
    'Uma nova consulta foi agendada e confirmada automaticamente pelo seu link público:',
    ...detailLines,
    '',
    `Veja na sua agenda: ${agendaUrl}`,
    '',
    `VernaPsi — ${site.host} · Suporte: ${site.supportEmail}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#134a31;">Nova consulta confirmada</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word;">Olá, <strong>${escapeHtml(profFirstName)}</strong>. Um novo atendimento foi confirmado automaticamente pelo seu link público.</p>
    ${renderEmailDetailRows(detailRows)}
    <div style="margin:18px 0 0;">
      <a href="${escapeHtml(agendaUrl)}" style="display:inline-block;padding:11px 18px;background:#134a31;color:#f8f7f3;text-decoration:none;border-radius:9px;font-size:14px;font-weight:600;line-height:1.3;">Abrir Agenda</a>
    </div>
    <p style="margin:12px 0 0;font-size:12px;color:#62756a;line-height:1.45;word-break:break-all;overflow-wrap:anywhere;">Se o botão não abrir, acesse: ${escapeHtml(agendaUrl)}</p>`,
    site.host,
    site.supportEmail,
  );

  return { subject, text, html };
}

export function buildPixChargeEmailContent(
  input: PixChargeEmailInput,
): { subject: string; text: string; html: string } {
  const tz = input.timezone || DEFAULT_TIMEZONE;
  const fullDate = formatFullDatePtBr(input.startsAt, tz);
  const startTime = formatTimePtBr(input.startsAt, tz);
  const endTime = formatTimePtBr(input.endsAt, tz);
  const tzLabel = tz === 'America/Sao_Paulo' ? 'Horário de Brasília' : tz;
  const patientName = input.patientName.trim() || 'Paciente';
  const profLine = input.professionalCrp
    ? `${input.professionalName} (CRP ${input.professionalCrp})`
    : input.professionalName;
  const amountLabel = formatBrlCents(input.amountCents);

  const site = resolvePublicSiteConfig(input.appBaseUrl);
  const subject = `Cobrança via Pix — consulta com ${input.professionalName} (${amountLabel})`;
  const text = [
    `Olá, ${patientName}!`,
    '',
    `Segue a cobrança via Pix referente à sua sessão com ${profLine}:`,
    `Data e horário: ${fullDate}, das ${startTime} às ${endTime} (${tzLabel})`,
    `Valor: ${amountLabel}`,
    '',
    'Código Pix Copia e Cola:',
    input.brCode,
    '',
    'Para pagar, copie o código acima e cole na opção Pix Copia e Cola do aplicativo do seu banco.',
    '',
    'Atenciosamente,',
    profLine,
    '',
    `VernaPsi — ${site.host} · Suporte: ${site.supportEmail}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#134a31;">Cobrança via Pix</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word;">Olá, <strong>${escapeHtml(patientName)}</strong>! Seguem os dados para pagamento da sua sessão:</p>
    ${renderEmailDetailRows([
      {
        label: 'Profissional',
        valueHtml: escapeHtml(profLine),
      },
      {
        label: 'Sessão',
        valueHtml: `${escapeHtml(fullDate)}, das ${escapeHtml(startTime)} às ${escapeHtml(endTime)} (${escapeHtml(tzLabel)})`,
      },
      {
        label: 'Valor',
        valueHtml: `<span style="font-weight:700;color:#134a31;font-size:16px;">${escapeHtml(amountLabel)}</span>`,
      },
    ])}
    <div style="margin:16px 0 0;padding:14px;width:100%;max-width:100%;box-sizing:border-box;background:#f8f7f3;border:1px dashed #134a31;border-radius:10px;overflow-wrap:anywhere;word-break:break-word;">
      <div style="font-size:12px;font-weight:700;color:#134a31;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:8px;">Pix Copia e Cola</div>
      <div style="font-family:monospace;font-size:12px;word-break:break-all;overflow-wrap:anywhere;color:#18241d;line-height:1.45;">${escapeHtml(input.brCode)}</div>
    </div>
    <p style="margin:14px 0 0;font-size:13px;color:#52635d;line-height:1.5;box-sizing:border-box;overflow-wrap:anywhere;word-break:break-word;">Copie o código acima e cole na opção <strong>Pix Copia e Cola</strong> do aplicativo do seu banco.</p>
    <p style="margin:18px 0 4px;padding:0;font-size:13px;line-height:1.5;color:#52635d;box-sizing:border-box;overflow-wrap:anywhere;word-break:break-word;">
      Atenciosamente,<br>
      <strong style="color:#18241d;">${escapeHtml(profLine)}</strong>
    </p>`,
    site.host,
    site.supportEmail,
  );

  return { subject, text, html };
}

export function buildSeriesConfirmationEmailContent(
  input: SeriesConfirmationEmailInput,
): { subject: string; text: string; html: string } {
  const tz = input.timezone || DEFAULT_TIMEZONE;
  const tzLabel = tz === 'America/Sao_Paulo' ? 'Horário de Brasília' : tz;
  const patientName = input.patientName.trim() || 'Paciente';
  const profLine = input.professionalCrp
    ? `${input.professionalName} (CRP ${input.professionalCrp})`
    : input.professionalName;
  const modalityLabel =
    input.modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';
  const normalizedFreq = String(input.frequency || '').toUpperCase();
  const freqLabel = normalizedFreq === 'BIWEEKLY' ? 'Quinzenal' : 'Semanal';
  const sortedDates = [...input.sessionDates].filter(Boolean).sort();
  const formatBrDate = (iso: string): string => {
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };
  const formattedDates = sortedDates.map(formatBrDate);
  const previewDates = formattedDates.slice(0, 12);
  const remainingCount = Math.max(0, formattedDates.length - previewDates.length);
  const totalCount = formattedDates.length;
  const site = resolvePublicSiteConfig(input.appBaseUrl);
  const subject = `Resumo da sua série de ${totalCount} ${totalCount === 1 ? 'consulta' : 'consultas'} — ${input.professionalName}`;

  const detailLines: string[] = [
    `Profissional: ${profLine}`,
    `Frequência: ${freqLabel}`,
    `Horário: das ${input.startTime} às ${input.endTime} (${tzLabel})`,
    `Modalidade: ${modalityLabel}`,
    `Quantidade de sessões: ${totalCount}`,
  ];
  const detailRows: EmailDetailRow[] = [
    { label: 'Profissional', valueHtml: escapeHtml(profLine) },
    { label: 'Frequência', valueHtml: escapeHtml(freqLabel) },
    {
      label: 'Horário',
      valueHtml: `Das ${escapeHtml(input.startTime)} às ${escapeHtml(input.endTime)} (${escapeHtml(tzLabel)})`,
    },
    { label: 'Modalidade', valueHtml: escapeHtml(modalityLabel) },
    { label: 'Total de sessões', valueHtml: escapeHtml(String(totalCount)) },
  ];

  if (
    input.modality === AppointmentModality.IN_PERSON &&
    input.clinicAddress
  ) {
    detailLines.push(`Endereço do consultório: ${input.clinicAddress}`);
    detailRows.push({
      label: 'Endereço',
      valueHtml: escapeHtml(input.clinicAddress),
    });
  }

  const datesLine =
    previewDates.join(', ') +
    (remainingCount > 0 ? ` e mais ${remainingCount} data(s)` : '');
  const datesHtmlList = previewDates
    .map(
      (d) =>
        `<span style="display:inline-block;margin:2px 6px 2px 0;padding:3px 8px;background:#ffffff;border:1px solid #dfe5e0;border-radius:6px;font-size:12px;font-variant-numeric:tabular-nums;color:#18241d;">${escapeHtml(d)}</span>`,
    )
    .join('');

  const noticeText =
    'Este e-mail reúne todas as datas da sua série em uma única mensagem. Caso precise reagendar alguma data, responda a este e-mail.';

  const text = [
    `Olá, ${patientName}!`,
    '',
    `Sua série recorrente foi registrada com ${totalCount} ${totalCount === 1 ? 'sessão' : 'sessões'}:`,
    ...detailLines,
    '',
    `Datas agendadas: ${datesLine}`,
    '',
    noticeText,
    '',
    'Atenciosamente,',
    profLine,
    '',
    `VernaPsi — ${site.host} · Suporte: ${site.supportEmail}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#134a31;">Série de consultas confirmada</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word;">Olá, <strong>${escapeHtml(patientName)}</strong>! Suas <strong>${escapeHtml(String(totalCount))}</strong> sessões foram organizadas em uma única confirmação.</p>
    ${renderEmailDetailRows(detailRows)}
    <div style="margin:14px 0 0;padding:12px 14px;background:#f8f7f3;border:1px solid #dfe5e0;border-radius:10px;">
      <div style="font-size:12px;font-weight:600;color:#52635d;margin:0 0 6px;">Datas agendadas</div>
      <div style="line-height:1.7;">${datesHtmlList}${remainingCount > 0 ? `<span style="font-size:12px;color:#52635d;"> + ${escapeHtml(String(remainingCount))} data(s)</span>` : ''}</div>
    </div>
    <p style="margin:14px 0 0;font-size:13px;color:#52635d;line-height:1.5;">${escapeHtml(noticeText)}</p>
    <p style="margin:18px 0 4px;padding:0;font-size:13px;line-height:1.5;color:#52635d;">
      Atenciosamente,<br>
      <strong style="color:#18241d;">${escapeHtml(profLine)}</strong>
    </p>`,
    site.host,
    site.supportEmail,
  );

  return { subject, text, html };
}

export class AppointmentConfirmationEmailService {
  constructor(
    private readonly emailProvider: EmailProvider,
    private readonly logger?: EmailLogger,
    private readonly appBaseUrl?: string,
    private readonly outbox?: IntegrationOutboxService,
    private readonly options?: {
      prisma?: PrismaClient;
      useDynamicInitialConfirmationOutbox?: boolean;
    },
  ) {}

  private async deliverViaOutboxOrDirect(meta: {
    action: string;
    professionalId: string;
    appointmentId?: string | null;
    dedupeKey?: string;
    email: SendEmailInput;
  }): Promise<SendEmailResult> {
    if (this.outbox && this.outbox.isAvailable()) {
      const res = await this.outbox.enqueueAndAttemptOnce({
        kind: 'EMAIL_SEND',
        action: meta.action,
        professionalId: meta.professionalId,
        appointmentId: meta.appointmentId ?? null,
        dedupeKey: meta.dedupeKey,
        payload: {
          to: meta.email.to,
          replyTo: meta.email.replyTo,
          fromName: meta.email.fromName,
          subject: meta.email.subject,
          text: meta.email.text,
          html: meta.email.html,
        },
      });
      if (res.queued) {
        if (res.succeeded) {
          return {
            sent: true,
            messageId: res.jobId ? `outbox:${res.jobId}` : 'outbox',
          };
        }
        return {
          sent: false,
          skippedReason: 'queued_for_retry',
        };
      }
    }
    return this.emailProvider.sendEmail(meta.email);
  }

  private resolvePatientReplyTo(
    professionalPublicEmail: string | null | undefined,
    appBaseUrl?: string,
  ): string {
    const publicEmail = professionalPublicEmail?.trim();
    if (publicEmail && publicEmail.length > 0) {
      return publicEmail;
    }
    return resolvePublicSiteConfig(appBaseUrl ?? this.appBaseUrl).supportEmail;
  }

  private resolveSystemReplyTo(appBaseUrl?: string): string {
    return resolvePublicSiteConfig(appBaseUrl ?? this.appBaseUrl).supportEmail;
  }

  async sendPixCharge(input: PixChargeEmailInput): Promise<SendEmailResult> {
    const recipient = input.patientEmail.trim();
    const effectiveBaseUrl = input.appBaseUrl ?? this.appBaseUrl;
    const { subject, text, html } = buildPixChargeEmailContent({
      ...input,
      appBaseUrl: effectiveBaseUrl,
    });
    const recipientHint = maskEmail(recipient);

    try {
      const result = await this.emailProvider.sendEmail({
        to: recipient,
        replyTo: this.resolvePatientReplyTo(input.professionalEmail, effectiveBaseUrl),
        fromName: input.professionalName?.trim() || undefined,
        subject,
        text,
        html,
      });

      if (result.sent) {
        this.logger?.info?.(
          {
            provider: this.emailProvider.name,
            kind: 'pix_charge',
            appointmentId: input.appointmentId,
            professionalId: input.professionalId,
            recipientHint,
            messageId: result.messageId,
          },
          'E-mail de cobrança Pix enviado com sucesso.',
        );
      } else {
        this.logger?.warn?.(
          {
            provider: this.emailProvider.name,
            kind: 'pix_charge',
            appointmentId: input.appointmentId,
            professionalId: input.professionalId,
            recipientHint,
            skippedReason: result.skippedReason ?? 'provider_not_sent',
          },
          'Envio de e-mail de cobrança Pix não foi concluído.',
        );
      }

      return result;
    } catch (error) {
      this.logger?.error(
        {
          err: error,
          provider: this.emailProvider.name,
          kind: 'pix_charge',
          appointmentId: input.appointmentId,
          professionalId: input.professionalId,
          recipientHint,
        },
        'Falha ao enviar e-mail de cobrança Pix.',
      );
      throw error;
    }
  }

  async sendInitialConfirmation(
    input: InitialConfirmationEmailInput,
  ): Promise<SendEmailResult> {
    const recipient = input.patientEmail?.trim();
    if (!recipient) {
      return {
        sent: false,
        skippedReason: 'patient_without_email',
      };
    }

    const effectiveBaseUrl = input.appBaseUrl ?? this.appBaseUrl;
    const recipientHint = maskEmail(recipient);

    if (
      this.options?.useDynamicInitialConfirmationOutbox &&
      this.outbox &&
      this.outbox.isAvailable() &&
      input.appointmentId
    ) {
      const res = await this.outbox.enqueueAndAttemptOnce({
        kind: 'EMAIL_SEND',
        action: 'APPOINTMENT_INITIAL_CONFIRMATION_EMAIL',
        professionalId: input.professionalId,
        appointmentId: input.appointmentId,
        dedupeKey: `email:initial_confirmation:${input.appointmentId}`,
        payload: {
          appointmentId: input.appointmentId,
          professionalId: input.professionalId,
        },
      });
      if (res.queued) {
        return res.succeeded
          ? { sent: true, messageId: res.jobId ? `outbox:${res.jobId}` : 'outbox' }
          : { sent: false, skippedReason: 'queued_for_retry' };
      }
    }

    const { subject, text, html } = buildInitialConfirmationEmailContent({
      ...input,
      appBaseUrl: effectiveBaseUrl,
    });

    try {
      const result = await this.deliverViaOutboxOrDirect({
        action: 'initial_confirmation',
        professionalId: input.professionalId,
        appointmentId: input.appointmentId,
        dedupeKey: `email:initial_confirmation:${input.appointmentId}`,
        email: {
          to: recipient,
          replyTo: this.resolvePatientReplyTo(input.professionalEmail, effectiveBaseUrl),
          fromName: input.professionalName?.trim() || undefined,
          subject,
          text,
          html,
        },
      });

      if (result.sent) {
        this.logger?.info?.(
          {
            provider: this.emailProvider.name,
            kind: 'initial_confirmation',
            appointmentId: input.appointmentId,
            professionalId: input.professionalId,
            recipientHint,
            messageId: result.messageId,
          },
          'E-mail de confirmação inicial enviado com sucesso.',
        );
      } else {
        this.logger?.warn?.(
          {
            provider: this.emailProvider.name,
            kind: 'initial_confirmation',
            appointmentId: input.appointmentId,
            professionalId: input.professionalId,
            recipientHint,
            skippedReason: result.skippedReason ?? 'provider_not_sent',
          },
          'E-mail de confirmação inicial não enviado pelo provedor.',
        );
      }

      return result;
    } catch (error) {
      this.logger?.error(
        {
          err: error,
          provider: this.emailProvider.name,
          kind: 'initial_confirmation',
          appointmentId: input.appointmentId,
          professionalId: input.professionalId,
          recipientHint,
        },
        'Falha ao enviar e-mail de confirmação inicial (consulta permanece confirmada).',
      );

      return {
        sent: false,
        skippedReason: 'send_error',
      };
    }
  }

  async sendSeriesConfirmation(
    input: SeriesConfirmationEmailInput,
  ): Promise<SendEmailResult> {
    const recipient = input.patientEmail?.trim();
    if (!recipient) {
      return {
        sent: false,
        skippedReason: 'patient_without_email',
      };
    }
    if (!input.sessionDates || input.sessionDates.length === 0) {
      return {
        sent: false,
        skippedReason: 'empty_series',
      };
    }

    const effectiveBaseUrl = input.appBaseUrl ?? this.appBaseUrl;
    const { subject, text, html } = buildSeriesConfirmationEmailContent({
      ...input,
      appBaseUrl: effectiveBaseUrl,
    });
    const recipientHint = maskEmail(recipient);

    try {
      const result = await this.deliverViaOutboxOrDirect({
        action: 'series_confirmation',
        professionalId: input.professionalId,
        appointmentId: null,
        dedupeKey: `email:series_confirmation:${input.seriesGroupId}`,
        email: {
          to: recipient,
          replyTo: this.resolvePatientReplyTo(input.professionalEmail, effectiveBaseUrl),
          fromName: input.professionalName?.trim() || undefined,
          subject,
          text,
          html,
        },
      });

      if (result.sent) {
        this.logger?.info?.(
          {
            provider: this.emailProvider.name,
            kind: 'series_confirmation',
            seriesGroupId: input.seriesGroupId,
            professionalId: input.professionalId,
            sessionCount: input.sessionDates.length,
            recipientHint,
            messageId: result.messageId,
          },
          'E-mail consolidado de série enviado com sucesso.',
        );
      } else {
        this.logger?.warn?.(
          {
            provider: this.emailProvider.name,
            kind: 'series_confirmation',
            seriesGroupId: input.seriesGroupId,
            professionalId: input.professionalId,
            sessionCount: input.sessionDates.length,
            recipientHint,
            skippedReason: result.skippedReason ?? 'provider_not_sent',
          },
          'E-mail consolidado de série pendente ou não enviado.',
        );
      }

      return result;
    } catch (error) {
      this.logger?.error(
        {
          err: error,
          provider: this.emailProvider.name,
          kind: 'series_confirmation',
          seriesGroupId: input.seriesGroupId,
          professionalId: input.professionalId,
          recipientHint,
        },
        'Falha ao enviar e-mail consolidado de série (sessões permanecem confirmadas).',
      );

      return {
        sent: false,
        skippedReason: 'send_error',
      };
    }
  }

  async sendBookingRequestReceivedToPatient(
    input: BookingRequestReceivedPatientEmailInput,
  ): Promise<SendEmailResult> {
    const recipient = input.patientEmail?.trim();
    if (!recipient) {
      return {
        sent: false,
        skippedReason: 'patient_without_email',
      };
    }

    const effectiveBaseUrl = input.appBaseUrl ?? this.appBaseUrl;
    const { subject, text, html } = buildBookingRequestReceivedPatientEmailContent({
      ...input,
      appBaseUrl: effectiveBaseUrl,
    });
    const recipientHint = maskEmail(recipient);

    try {
      const result = await this.deliverViaOutboxOrDirect({
        action: 'booking_request_received_patient',
        professionalId: input.professionalId,
        appointmentId: input.appointmentId,
        dedupeKey: `email:booking_request_received_patient:${input.appointmentId}`,
        email: {
          to: recipient,
          replyTo: this.resolvePatientReplyTo(input.professionalEmail, effectiveBaseUrl),
          fromName: input.professionalName?.trim() || undefined,
          subject,
          text,
          html,
        },
      });

      if (result.sent) {
        this.logger?.info?.(
          {
            provider: this.emailProvider.name,
            kind: 'booking_request_received_patient',
            appointmentId: input.appointmentId,
            professionalId: input.professionalId,
            recipientHint,
            messageId: result.messageId,
          },
          'E-mail de solicitação recebida enviado ao paciente.',
        );
      } else {
        this.logger?.warn?.(
          {
            provider: this.emailProvider.name,
            kind: 'booking_request_received_patient',
            appointmentId: input.appointmentId,
            professionalId: input.professionalId,
            recipientHint,
            skippedReason: result.skippedReason ?? 'provider_not_sent',
          },
          'E-mail de solicitação recebida ao paciente não enviado pelo provedor.',
        );
      }

      return result;
    } catch (error) {
      this.logger?.error(
        {
          err: error,
          provider: this.emailProvider.name,
          kind: 'booking_request_received_patient',
          appointmentId: input.appointmentId,
          professionalId: input.professionalId,
          recipientHint,
        },
        'Falha ao enviar e-mail de solicitação recebida ao paciente (pedido permanece registrado).',
      );

      return {
        sent: false,
        skippedReason: 'send_error',
      };
    }
  }

  async sendNewBookingRequestToProfessional(
    input: ProfessionalBookingAlertEmailInput,
  ): Promise<SendEmailResult> {
    const recipient = input.professionalEmail?.trim();
    if (!recipient) {
      this.logger?.warn?.(
        {
          provider: this.emailProvider.name,
          kind: 'booking_request_professional_alert',
          appointmentId: input.appointmentId,
          professionalId: input.professionalId,
          skippedReason: 'professional_without_email',
        },
        'Notificação de nova solicitação ignorada: profissional sem e-mail cadastrado.',
      );
      return {
        sent: false,
        skippedReason: 'professional_without_email',
      };
    }

    const effectiveBaseUrl = input.appBaseUrl ?? this.appBaseUrl;
    const { subject, text, html } = buildNewBookingRequestProfessionalEmailContent({
      ...input,
      appBaseUrl: effectiveBaseUrl,
    });
    const recipientHint = maskEmail(recipient);

    try {
      const result = await this.deliverViaOutboxOrDirect({
        action: 'booking_request_professional_alert',
        professionalId: input.professionalId,
        appointmentId: input.appointmentId,
        dedupeKey: `email:booking_request_professional_alert:${input.appointmentId}`,
        email: {
          to: recipient,
          replyTo: this.resolveSystemReplyTo(effectiveBaseUrl),
          subject,
          text,
          html,
        },
      });

      if (result.sent) {
        this.logger?.info?.(
          {
            provider: this.emailProvider.name,
            kind: 'booking_request_professional_alert',
            appointmentId: input.appointmentId,
            professionalId: input.professionalId,
            recipientHint,
            messageId: result.messageId,
          },
          'E-mail de nova solicitação enviado ao profissional.',
        );
      } else {
        this.logger?.warn?.(
          {
            provider: this.emailProvider.name,
            kind: 'booking_request_professional_alert',
            appointmentId: input.appointmentId,
            professionalId: input.professionalId,
            recipientHint,
            skippedReason: result.skippedReason ?? 'provider_not_sent',
          },
          'E-mail de nova solicitação ao profissional não enviado pelo provedor.',
        );
      }

      return result;
    } catch (error) {
      this.logger?.error(
        {
          err: error,
          provider: this.emailProvider.name,
          kind: 'booking_request_professional_alert',
          appointmentId: input.appointmentId,
          professionalId: input.professionalId,
          recipientHint,
        },
        'Falha ao enviar e-mail de nova solicitação ao profissional (pedido permanece registrado).',
      );

      return {
        sent: false,
        skippedReason: 'send_error',
      };
    }
  }

  async sendConfirmedBookingAlertToProfessional(
    input: ProfessionalBookingAlertEmailInput,
  ): Promise<SendEmailResult> {
    const recipient = input.professionalEmail?.trim();
    if (!recipient) {
      this.logger?.warn?.(
        {
          provider: this.emailProvider.name,
          kind: 'booking_confirmed_professional_alert',
          appointmentId: input.appointmentId,
          professionalId: input.professionalId,
          skippedReason: 'professional_without_email',
        },
        'Notificação de consulta confirmada ignorada: profissional sem e-mail cadastrado.',
      );
      return {
        sent: false,
        skippedReason: 'professional_without_email',
      };
    }

    const effectiveBaseUrl = input.appBaseUrl ?? this.appBaseUrl;
    const { subject, text, html } = buildConfirmedBookingProfessionalEmailContent({
      ...input,
      appBaseUrl: effectiveBaseUrl,
    });
    const recipientHint = maskEmail(recipient);

    try {
      const result = await this.deliverViaOutboxOrDirect({
        action: 'booking_confirmed_professional_alert',
        professionalId: input.professionalId,
        appointmentId: input.appointmentId,
        dedupeKey: `email:booking_confirmed_professional_alert:${input.appointmentId}`,
        email: {
          to: recipient,
          replyTo: this.resolveSystemReplyTo(effectiveBaseUrl),
          subject,
          text,
          html,
        },
      });

      if (result.sent) {
        this.logger?.info?.(
          {
            provider: this.emailProvider.name,
            kind: 'booking_confirmed_professional_alert',
            appointmentId: input.appointmentId,
            professionalId: input.professionalId,
            recipientHint,
            messageId: result.messageId,
          },
          'E-mail de nova consulta confirmada enviado ao profissional.',
        );
      } else {
        this.logger?.warn?.(
          {
            provider: this.emailProvider.name,
            kind: 'booking_confirmed_professional_alert',
            appointmentId: input.appointmentId,
            professionalId: input.professionalId,
            recipientHint,
            skippedReason: result.skippedReason ?? 'provider_not_sent',
          },
          'E-mail de nova consulta confirmada ao profissional não enviado pelo provedor.',
        );
      }

      return result;
    } catch (error) {
      this.logger?.error(
        {
          err: error,
          provider: this.emailProvider.name,
          kind: 'booking_confirmed_professional_alert',
          appointmentId: input.appointmentId,
          professionalId: input.professionalId,
          recipientHint,
        },
        'Falha ao enviar e-mail de nova consulta confirmada ao profissional (consulta permanece confirmada).',
      );

      return {
        sent: false,
        skippedReason: 'send_error',
      };
    }
  }

  async sendBatchPixCharge(input: {
    professionalId: string;
    patientId: string;
    professionalName: string;
    professionalCrp?: string | null;
    professionalEmail?: string | null;
    recipientName: string;
    recipientEmail: string;
    beneficiaryName: string;
    amountCents: number;
    sessionDateLabels: string[];
    brCode: string;
    appBaseUrl?: string;
  }): Promise<SendEmailResult> {
    const recipient = input.recipientEmail.trim();
    const effectiveBaseUrl = input.appBaseUrl ?? this.appBaseUrl;
    const amountFormatted = formatBrlCents(input.amountCents);
    const profName = input.professionalName.trim() || 'Consultório';
    const datesText = input.sessionDateLabels.map((d) => `- ${d}`).join('\n');
    const subject = `Cobrança Pix (${amountFormatted}) — ${profName}`;
    const text = [
      `Olá, ${input.recipientName}.`,
      '',
      `Segue a cobrança consolidada via Pix referente aos atendimentos de ${input.beneficiaryName}:`,
      datesText,
      '',
      `Valor total: ${amountFormatted}`,
      '',
      'Pix Copia e Cola:',
      input.brCode,
      '',
      `Atenciosamente,`,
      profName,
    ].join('\n');

    const safeProf = profName
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const safeRec = input.recipientName
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const safeBen = input.beneficiaryName
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const safeBr = input.brCode
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const datesHtml = input.sessionDateLabels
      .map(
        (d) =>
          `<li>${d.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</li>`,
      )
      .join('');
    const html = [
      '<div style="font-family: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif; color: #18181b; line-height: 1.55; max-width: 560px;">',
      `<p>Olá, <strong>${safeRec}</strong>.</p>`,
      `<p>Segue a cobrança consolidada via Pix referente aos atendimentos de <strong>${safeBen}</strong>:</p>`,
      `<ul style="padding-left: 18px; margin: 8px 0 14px;">${datesHtml}</ul>`,
      `<p><strong>Valor total:</strong> ${amountFormatted}</p>`,
      '<p style="margin-bottom: 6px;"><strong>Pix Copia e Cola:</strong></p>',
      `<pre style="background: #f8f7f3; border: 1px solid #e4e4e7; border-radius: 6px; padding: 10px; font-size: 12px; white-space: pre-wrap; word-break: break-all;">${safeBr}</pre>`,
      `<p style="margin-top: 18px;">Atenciosamente,<br/><strong>${safeProf}</strong></p>`,
      '</div>',
    ].join('');

    try {
      return await this.deliverViaOutboxOrDirect({
        action: 'batch_pix_charge_email',
        professionalId: input.professionalId,
        appointmentId: null,
        dedupeKey: `email:batch_pix:${input.patientId}:${Math.floor(Date.now() / 1000)}`,
        email: {
          to: recipient,
          replyTo: this.resolvePatientReplyTo(input.professionalEmail, effectiveBaseUrl),
          fromName: profName,
          subject,
          text,
          html,
        },
      });
    } catch {
      return {
        sent: false,
        skippedReason: 'send_error',
      };
    }
  }

  async processInitialConfirmationOutboxJob(
    prisma: PrismaClient,
    job: OutboxJobRow,
  ): Promise<void> {
    const appointmentId = String(job.appointmentId ?? job.payload.appointmentId ?? '');
    if (!appointmentId) {
      throw new PermanentOutboxError('missing_appointment_id');
    }
    const appt = await prisma.appointment.findFirst({
      where: { id: appointmentId },
      include: { professional: true, patient: true },
    });
    if (!appt || !appt.patient?.email?.trim()) {
      return;
    }
    if (appt.status !== 'CONFIRMED') {
      return;
    }
    const effectiveBaseUrl = this.appBaseUrl ?? 'https://vernapsi.com.br';
    let manageUrl: string | null = null;
    const issued = await issueAppointmentActionToken(prisma, appt.id, appt.endsAt);
    if (issued) {
      manageUrl = buildPatientSelfServiceUrl(effectiveBaseUrl, issued.rawToken);
    }
    const { subject, text, html } = buildInitialConfirmationEmailContent({
      professionalId: appt.professionalId,
      appointmentId: appt.id,
      professionalName: appt.professional.displayName || appt.professional.name,
      professionalCrp: appt.professional.crp,
      professionalEmail: appt.professional.publicEmail ?? null,
      clinicAddress: appt.professional.clinicAddress ?? null,
      patientName: appt.patient.name ?? 'Paciente',
      patientEmail: appt.patient.email,
      startsAt: appt.startsAt,
      endsAt: appt.endsAt,
      timezone: appt.professional.timezone,
      modality: appt.modality,
      meetingUrl: appt.meetingUrl,
      manageUrl,
      appBaseUrl: effectiveBaseUrl,
    });
    const result = await this.emailProvider.sendEmail({
      to: appt.patient.email.trim(),
      replyTo: this.resolvePatientReplyTo(appt.professional.publicEmail, effectiveBaseUrl),
      fromName: (appt.professional.displayName || appt.professional.name)?.trim() || undefined,
      subject,
      text,
      html,
    });
    if (!result.sent && this.emailProvider.name !== 'disabled' && result.skippedReason !== 'disabled') {
      throw new Error(result.skippedReason || 'email_provider_not_sent');
    }
  }

  async sendPatientSelfCancelledAlertToProfessional(
    input: PatientSelfCancelledProfessionalEmailInput,
  ): Promise<SendEmailResult> {
    const recipient = input.professionalEmail?.trim();
    if (!recipient) {
      return { sent: false, skippedReason: 'professional_without_email' };
    }
    const effectiveBaseUrl = input.appBaseUrl ?? this.appBaseUrl;
    const { subject, text, html } = buildPatientSelfCancelledProfessionalEmailContent({
      ...input,
      appBaseUrl: effectiveBaseUrl,
    });
    try {
      return await this.deliverViaOutboxOrDirect({
        action: 'patient_self_cancelled_professional_alert',
        professionalId: input.professionalId,
        appointmentId: input.appointmentId,
        dedupeKey: `email:self_cancel:${input.appointmentId}:${Math.floor(Date.now() / 1000)}`,
        email: {
          to: recipient,
          replyTo: this.resolveSystemReplyTo(effectiveBaseUrl),
          subject,
          text,
          html,
        },
      });
    } catch {
      return { sent: false, skippedReason: 'send_error' };
    }
  }

  async sendPatientSelfRescheduledAlerts(
    input: PatientSelfRescheduledEmailInput,
  ): Promise<void> {
    const effectiveBaseUrl = input.appBaseUrl ?? this.appBaseUrl;
    const patientEmail = input.patientEmail?.trim();
    if (patientEmail) {
      const pContent = buildPatientSelfRescheduledPatientEmailContent({
        ...input,
        appBaseUrl: effectiveBaseUrl,
      });
      await this.deliverViaOutboxOrDirect({
        action: 'patient_self_rescheduled_patient',
        professionalId: input.professionalId,
        appointmentId: input.appointmentId,
        dedupeKey: `email:self_resched_pat:${input.appointmentId}:${Math.floor(Date.now() / 1000)}`,
        email: {
          to: patientEmail,
          replyTo: this.resolvePatientReplyTo(input.professionalEmail, effectiveBaseUrl),
          fromName: input.professionalName?.trim() || undefined,
          subject: pContent.subject,
          text: pContent.text,
          html: pContent.html,
        },
      }).catch(() => undefined);
    }

    const profEmail = input.professionalEmail?.trim();
    if (profEmail) {
      const prContent = buildPatientSelfRescheduledProfessionalEmailContent({
        ...input,
        appBaseUrl: effectiveBaseUrl,
      });
      await this.deliverViaOutboxOrDirect({
        action: 'patient_self_rescheduled_professional',
        professionalId: input.professionalId,
        appointmentId: input.appointmentId,
        dedupeKey: `email:self_resched_prof:${input.appointmentId}:${Math.floor(Date.now() / 1000)}`,
        email: {
          to: profEmail,
          replyTo: this.resolveSystemReplyTo(effectiveBaseUrl),
          subject: prContent.subject,
          text: prContent.text,
          html: prContent.html,
        },
      }).catch(() => undefined);
    }
  }
}
