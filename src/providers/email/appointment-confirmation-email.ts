import { AppointmentModality } from '@prisma/client';
import { DEFAULT_TIMEZONE } from '../../config/constants';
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
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

  let locationHtml = '';
  if (input.modality === AppointmentModality.ONLINE && input.meetingUrl) {
    detailLines.push(`Link da videochamada (Google Meet): ${input.meetingUrl}`);
    locationHtml = `<tr>
      <td style="padding:8px 0;color:#52635d;vertical-align:top;width:140px;">Videochamada</td>
      <td style="padding:8px 0;font-weight:600;"><a href="${escapeHtml(input.meetingUrl)}" style="color:#1f6f5b;">Entrar no Google Meet</a><br><span style="font-weight:400;font-size:12px;color:#52635d;">${escapeHtml(input.meetingUrl)}</span></td>
    </tr>`;
  } else if (
    input.modality === AppointmentModality.IN_PERSON &&
    input.clinicAddress
  ) {
    detailLines.push(`Endereço do consultório: ${input.clinicAddress}`);
    locationHtml = `<tr>
      <td style="padding:8px 0;color:#52635d;vertical-align:top;width:140px;">Endereço</td>
      <td style="padding:8px 0;font-weight:600;">${escapeHtml(input.clinicAddress)}</td>
    </tr>`;
  }

  const noticeText =
    'Observação: esta é uma confirmação inicial enviada por e-mail enquanto o canal de atendimento pelo WhatsApp não está ativo no sistema.';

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
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<body style="margin:0;padding:24px;background:#f4f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,sans-serif;color:#16221e;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #dce5e0;border-radius:14px;padding:24px;">
    <h1 style="margin:0 0 12px;font-size:20px;color:#1f6f5b;">Confirmação inicial da consulta</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">Olá, <strong>${escapeHtml(patientName)}</strong>! Sua consulta foi confirmada.</p>
    <table style="width:100%;border-collapse:collapse;background:#f8faf9;border:1px solid #dce5e0;border-radius:10px;padding:12px 16px;font-size:14px;">
      <tr>
        <td style="padding:8px 0;color:#52635d;vertical-align:top;width:140px;">Profissional</td>
        <td style="padding:8px 0;font-weight:600;">${escapeHtml(profLine)}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#52635d;vertical-align:top;">Data e horário</td>
        <td style="padding:8px 0;font-weight:600;">${escapeHtml(fullDate)}, das ${escapeHtml(startTime)} às ${escapeHtml(endTime)} (${escapeHtml(tzLabel)})</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#52635d;vertical-align:top;">Modalidade</td>
        <td style="padding:8px 0;font-weight:600;">${escapeHtml(modalityLabel)}</td>
      </tr>
      ${locationHtml}
    </table>
    <p style="margin:16px 0 0;padding:12px 14px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:13px;line-height:1.5;color:#92400e;">
      ${escapeHtml(noticeText)}
    </p>
  </div>
</body>
</html>`;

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
    'Para pagar, copie o código acima e cole na área Pix (Pix Copia e Cola) do aplicativo do seu banco.',
    '',
    'Atenciosamente,',
    profLine,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<body style="margin:0;padding:24px;background:#f4f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,sans-serif;color:#16221e;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #dce5e0;border-radius:14px;padding:24px;">
    <h1 style="margin:0 0 12px;font-size:20px;color:#1f6f5b;">Cobrança via Pix</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">Olá, <strong>${escapeHtml(patientName)}</strong>! Seguem os dados para pagamento da sua sessão:</p>
    <table style="width:100%;border-collapse:collapse;background:#f8faf9;border:1px solid #dce5e0;border-radius:10px;padding:12px 16px;font-size:14px;">
      <tr>
        <td style="padding:8px 0;color:#52635d;vertical-align:top;width:140px;">Profissional</td>
        <td style="padding:8px 0;font-weight:600;">${escapeHtml(profLine)}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#52635d;vertical-align:top;">Sessão</td>
        <td style="padding:8px 0;font-weight:600;">${escapeHtml(fullDate)}, das ${escapeHtml(startTime)} às ${escapeHtml(endTime)} (${escapeHtml(tzLabel)})</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#52635d;vertical-align:top;">Valor</td>
        <td style="padding:8px 0;font-weight:700;color:#1f6f5b;font-size:16px;">${escapeHtml(amountLabel)}</td>
      </tr>
    </table>
    <div style="margin:16px 0 0;padding:14px;background:#f8faf9;border:1px dashed #1f6f5b;border-radius:10px;">
      <div style="font-size:12px;font-weight:700;color:#1f6f5b;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:8px;">Pix Copia e Cola</div>
      <div style="font-family:monospace;font-size:12px;word-break:break-all;color:#16221e;line-height:1.45;">${escapeHtml(input.brCode)}</div>
    </div>
    <p style="margin:14px 0 0;font-size:13px;color:#52635d;line-height:1.5;">Copie o código acima e cole na opção <strong>Pix Copia e Cola</strong> do aplicativo do seu banco.</p>
  </div>
</body>
</html>`;

  return { subject, text, html };
}

export class AppointmentConfirmationEmailService {
  constructor(
    private readonly emailProvider: EmailProvider,
    private readonly logger?: EmailLogger,
  ) {}

  async sendPixCharge(input: PixChargeEmailInput): Promise<SendEmailResult> {
    const recipient = input.patientEmail.trim();
    const { subject, text, html } = buildPixChargeEmailContent(input);
    return this.emailProvider.sendEmail({
      to: recipient,
      replyTo: input.professionalEmail?.trim() || undefined,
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

    const { subject, text, html } = buildInitialConfirmationEmailContent(input);

    try {
      const result = await this.emailProvider.sendEmail({
        to: recipient,
        replyTo: input.professionalEmail?.trim() || undefined,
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
