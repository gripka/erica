import { AppointmentModality } from '@prisma/client';
import { DEFAULT_TIMEZONE } from '../../config/constants';
import { resolvePublicSiteConfig } from '../../config/public-url';
import { formatFullDatePtBr, formatTimePtBr } from '../../lib/date';
import { maskEmail } from '../../lib/phone';
import { formatBrlCents } from '../../modules/finance/pix';
import { EmailLogger, EmailProvider, SendEmailResult } from './email.provider';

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

  const site = resolvePublicSiteConfig(input.appBaseUrl);
  const subject = `Confirmação inicial da sua consulta — ${input.professionalName}`;
  const text = [
    `Olá, ${patientName}!`,
    '',
    'Sua consulta foi confirmada com os seguintes detalhes:',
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
    `<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#134a31;">Confirmação inicial da consulta</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word;">Olá, <strong>${escapeHtml(patientName)}</strong>! Sua consulta foi confirmada.</p>
    ${renderEmailDetailRows(detailRows)}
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

export class AppointmentConfirmationEmailService {
  constructor(
    private readonly emailProvider: EmailProvider,
    private readonly logger?: EmailLogger,
    private readonly appBaseUrl?: string,
  ) {}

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
    const { subject, text, html } = buildInitialConfirmationEmailContent({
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
      const result = await this.emailProvider.sendEmail({
        to: recipient,
        replyTo: this.resolveSystemReplyTo(effectiveBaseUrl),
        subject,
        text,
        html,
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
      const result = await this.emailProvider.sendEmail({
        to: recipient,
        replyTo: this.resolveSystemReplyTo(effectiveBaseUrl),
        subject,
        text,
        html,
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
}
