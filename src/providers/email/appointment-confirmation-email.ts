import { AppointmentModality } from '@prisma/client';
import { DEFAULT_TIMEZONE } from '../../config/constants';
import { resolvePublicSiteConfig } from '../../config/public-url';
import { formatFullDatePtBr, formatTimePtBr } from '../../lib/date';
import { formatBrlCents } from '../../modules/finance/pix';
import { EmailLogger, EmailProvider, SendEmailResult } from './email.provider';

export interface InitialConfirmationEmailInput {
  professionalId: string;
  appointmentId: string;
  professionalName: string;
  professionalCrp?: string | null;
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface EmailDetailRow {
  label: string;
  valueHtml: string;
}

function renderEmailDetailRows(rows: EmailDetailRow[]): string {
  const rowsHtml = rows
    .map((row, index) => {
      const borderStyle =
        index < rows.length - 1 ? 'border-bottom:1px solid #e7eeea;' : '';
      return `<tr>
        <td style="padding:10px 0;vertical-align:top;box-sizing:border-box;${borderStyle}overflow-wrap:anywhere;word-break:break-word;">
          <div style="font-size:12px;font-weight:600;color:#52635d;margin:0 0 4px;line-height:1.35;">${escapeHtml(row.label)}</div>
          <div style="font-size:14px;font-weight:600;color:#16221e;line-height:1.45;overflow-wrap:anywhere;word-break:break-word;">${row.valueHtml}</div>
        </td>
      </tr>`;
    })
    .join('\n      ');

  return `<div style="width:100%;max-width:100%;box-sizing:border-box;background:#f8faf9;border:1px solid #dce5e0;border-radius:10px;padding:4px 14px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:100%;border-collapse:collapse;table-layout:fixed;">
      ${rowsHtml}
    </table>
  </div>`;
}

function renderEmailShell(
  title: string,
  innerHtml: string,
  siteHost: string,
): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,sans-serif;color:#16221e;-webkit-text-size-adjust:100%;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:100%;border-collapse:collapse;table-layout:fixed;background:#f4f7f5;">
    <tr>
      <td align="center" style="padding:16px 12px;box-sizing:border-box;">
        <div style="max-width:560px;width:100%;margin:0 auto;background:#ffffff;border:1px solid #dce5e0;border-radius:14px;padding:20px;box-sizing:border-box;text-align:left;overflow-wrap:anywhere;word-break:break-word;">
          ${innerHtml}
          <div style="margin:18px 0 0;padding:12px 0 0;border-top:1px solid #e7eeea;font-size:11px;line-height:1.4;color:#6c7d76;">Enviado via <strong style="color:#134a31;">VernaPsi</strong> &middot; ${escapeHtml(siteHost)}</div>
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
      valueHtml: `<a href="${escapeHtml(input.meetingUrl)}" style="display:inline-block;padding:8px 14px;background:#1f6f5b;color:#ffffff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;line-height:1.3;">Entrar no Google Meet</a><div style="margin-top:8px;font-weight:400;font-size:12px;color:#52635d;line-height:1.45;word-break:break-all;overflow-wrap:anywhere;">${escapeHtml(input.meetingUrl)}</div>`,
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
    `Atenciosamente,`,
    profLine,
    '',
    `VernaPsi — ${site.host}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#1f6f5b;">Confirmação inicial da consulta</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word;">Olá, <strong>${escapeHtml(patientName)}</strong>! Sua consulta foi confirmada.</p>
    ${renderEmailDetailRows(detailRows)}
    <p style="margin:16px 0 0;padding:12px 14px;width:100%;max-width:100%;box-sizing:border-box;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:13px;line-height:1.5;color:#92400e;overflow-wrap:anywhere;word-break:break-word;">
      ${escapeHtml(noticeText)}
    </p>
    <p style="margin:18px 0 4px;padding:0;font-size:13px;line-height:1.5;color:#52635d;box-sizing:border-box;overflow-wrap:anywhere;word-break:break-word;">
      Atenciosamente,<br>
      <strong style="color:#16221e;">${escapeHtml(profLine)}</strong>
    </p>`,
    site.host,
  );

  return { subject, text, html };
}

export interface PixChargeEmailInput {
  professionalId: string;
  appointmentId: string;
  professionalName: string;
  professionalCrp?: string | null;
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
    `VernaPsi — ${site.host}`,
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#1f6f5b;">Cobrança via Pix</h1>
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
        valueHtml: `<span style="font-weight:700;color:#1f6f5b;font-size:16px;">${escapeHtml(amountLabel)}</span>`,
      },
    ])}
    <div style="margin:16px 0 0;padding:14px;width:100%;max-width:100%;box-sizing:border-box;background:#f8faf9;border:1px dashed #1f6f5b;border-radius:10px;overflow-wrap:anywhere;word-break:break-word;">
      <div style="font-size:12px;font-weight:700;color:#1f6f5b;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:8px;">Pix Copia e Cola</div>
      <div style="font-family:monospace;font-size:12px;word-break:break-all;overflow-wrap:anywhere;color:#16221e;line-height:1.45;">${escapeHtml(input.brCode)}</div>
    </div>
    <p style="margin:14px 0 0;font-size:13px;color:#52635d;line-height:1.5;box-sizing:border-box;overflow-wrap:anywhere;word-break:break-word;">Copie o código acima e cole na opção <strong>Pix Copia e Cola</strong> do aplicativo do seu banco.</p>
    <p style="margin:18px 0 4px;padding:0;font-size:13px;line-height:1.5;color:#52635d;box-sizing:border-box;overflow-wrap:anywhere;word-break:break-word;">
      Atenciosamente,<br>
      <strong style="color:#16221e;">${escapeHtml(profLine)}</strong>
    </p>`,
    site.host,
  );

  return { subject, text, html };
}

export class AppointmentConfirmationEmailService {
  constructor(
    private readonly emailProvider: EmailProvider,
    private readonly logger?: EmailLogger,
    private readonly appBaseUrl?: string,
  ) {}

  async sendPixCharge(input: PixChargeEmailInput): Promise<SendEmailResult> {
    const recipient = input.patientEmail.trim();
    const { subject, text, html } = buildPixChargeEmailContent({
      ...input,
      appBaseUrl: input.appBaseUrl ?? this.appBaseUrl,
    });
    return this.emailProvider.sendEmail({
      to: recipient,
      replyTo: input.professionalEmail?.trim() || undefined,
      fromName: input.professionalName?.trim() || undefined,
      subject,
      text,
      html,
    });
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

    const { subject, text, html } = buildInitialConfirmationEmailContent({
      ...input,
      appBaseUrl: input.appBaseUrl ?? this.appBaseUrl,
    });

    try {
      const result = await this.emailProvider.sendEmail({
        to: recipient,
        replyTo: input.professionalEmail?.trim() || undefined,
        fromName: input.professionalName?.trim() || undefined,
        subject,
        text,
        html,
      });

      if (result.sent) {
        this.logger?.info?.(
          {
            provider: this.emailProvider.name,
            appointmentId: input.appointmentId,
            professionalId: input.professionalId,
            messageId: result.messageId,
          },
          'E-mail de confirmação inicial enviado com sucesso.',
        );
      }

      return result;
    } catch (error) {
      this.logger?.error(
        {
          err: error,
          provider: this.emailProvider.name,
          appointmentId: input.appointmentId,
          professionalId: input.professionalId,
        },
        'Falha ao enviar e-mail de confirmação inicial (consulta permanece confirmada).',
      );

      return {
        sent: false,
        skippedReason: 'send_error',
      };
    }
  }
}
