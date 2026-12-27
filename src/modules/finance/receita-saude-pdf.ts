export const RECEITA_SAUDE_DISCLAIMER =
  'Relatório auxiliar para conferência e lançamento. Não substitui a emissão oficial do recibo no aplicativo Receita Saúde ou Carnê-Leão Web (e-CAC).';

export const RECEITA_SAUDE_DISCLAIMER_LINE_1 =
  'Relatório auxiliar para conferência e lançamento. Não substitui a emissão oficial';
export const RECEITA_SAUDE_DISCLAIMER_LINE_2 =
  'do recibo no aplicativo Receita Saúde ou Carnê-Leão Web (e-CAC).';

export interface ReceitaSaudeEntry {
  paymentDateIso: string;
  paymentDateLabel: string;
  patientName: string;
  patientCpfFormatted: string | null;
  payerCpfFormatted: string | null;
  payerLabel: string;
  payerRelationship?: string | null;
  hasFinancialGuardian?: boolean;
  paymentMethodLabel: string;
  description: string;
  amountCents: number;
  amountFormatted: string;
}

export interface ReceitaSaudeReportPdfInput {
  month: string;
  monthLabel: string;
  professionalName: string;
  professionalCrp: string | null;
  generatedAtLabel: string;
  totalCents: number;
  totalFormatted: string;
  entries: ReceitaSaudeEntry[];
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
      bytes.push(0x2d); // '-'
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

export function buildReceitaSaudePdf(input: ReceitaSaudeReportPdfInput): Buffer {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginLeft = 36;
  const marginRight = 559;
  const maxRowsPerPage = 28;

  const chunks: ReceitaSaudeEntry[][] = [];
  if (input.entries.length === 0) {
    chunks.push([]);
  } else {
    for (let i = 0; i < input.entries.length; i += maxRowsPerPage) {
      chunks.push(input.entries.slice(i, i + maxRowsPerPage));
    }
  }

  const pageStreams: string[] = [];

  for (let p = 0; p < chunks.length; p += 1) {
    const rows = chunks[p]!;
    const ops: string[] = [];

    const drawText = (
      x: number,
      y: number,
      text: string,
      size = 9,
      bold = false,
      gray = 0.1,
    ) => {
      ops.push(
        `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${gray.toFixed(2)} g 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm ${toWinAnsiHex(text)} Tj ET`,
      );
    };

    const drawLine = (x1: number, y1: number, x2: number, y2: number, gray = 0.82, width = 0.6) => {
      ops.push(`${gray.toFixed(2)} G ${width.toFixed(2)} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`);
    };

    // Header
    drawText(marginLeft, 800, 'VernaPsi - Relatorio Receita Saude / Carne-Leao', 13, true, 0.07);
    drawText(
      marginLeft,
      782,
      `Profissional: ${truncateText(input.professionalName, 54)}${input.professionalCrp ? `  |  CRP: ${input.professionalCrp}` : ''}`,
      9.5,
      false,
      0.2,
    );
    drawText(
      marginLeft,
      768,
      `Competencia: ${input.monthLabel} (${input.month})  |  Emitido em: ${input.generatedAtLabel}  |  Pagina ${p + 1}/${chunks.length}`,
      8.5,
      false,
      0.35,
    );
    drawLine(marginLeft, 758, marginRight, 758, 0.72, 0.9);

    // Table column headers
    const headerY = 740;
    drawText(marginLeft, headerY, 'Data Pgto', 8.5, true, 0.15);
    drawText(92, headerY, 'Beneficiario / Paciente', 8.5, true, 0.15);
    drawText(238, headerY, 'CPF Benef.', 8.5, true, 0.15);
    drawText(318, headerY, 'Pagador (Resp.)', 8.5, true, 0.15);
    drawText(414, headerY, 'CPF Pagador', 8.5, true, 0.15);
    drawText(496, headerY, 'Valor', 8.5, true, 0.15);
    drawLine(marginLeft, 733, marginRight, 733, 0.78, 0.7);

    let y = 716;
    if (rows.length === 0) {
      drawText(
        marginLeft,
        y,
        'Nenhum recebimento pago registrado na competencia selecionada.',
        9.5,
        false,
        0.35,
      );
      y -= 24;
    } else {
      for (const row of rows) {
        const payerDisplay = row.hasFinancialGuardian
          ? truncateText(row.payerLabel, 17)
          : 'Proprio';
        drawText(marginLeft, y, row.paymentDateLabel, 8.2, false, 0.12);
        drawText(92, y, truncateText(row.patientName, 25), 8.2, false, 0.12);
        drawText(238, y, row.patientCpfFormatted || '-', 7.8, false, 0.2);
        drawText(318, y, payerDisplay, 8.0, false, 0.2);
        drawText(414, y, row.payerCpfFormatted || '-', 7.8, false, 0.2);
        drawText(496, y, row.amountFormatted, 8.2, true, 0.1);
        drawLine(marginLeft, y - 6, marginRight, y - 6, 0.9, 0.4);
        y -= 21;
      }
    }

    if (p === chunks.length - 1) {
      const summaryY = Math.max(82, y - 10);
      drawLine(marginLeft, summaryY + 18, marginRight, summaryY + 18, 0.65, 0.9);
      drawText(
        marginLeft,
        summaryY,
        `Total de lancamentos pagos: ${input.entries.length}`,
        10,
        true,
        0.1,
      );
      drawText(
        395,
        summaryY,
        `Total recebido: ${input.totalFormatted}`,
        10,
        true,
        0.07,
      );
    }

    // Discreet footer disclaimer on every page
    drawLine(marginLeft, 58, marginRight, 58, 0.85, 0.5);
    drawText(marginLeft, 45, RECEITA_SAUDE_DISCLAIMER_LINE_1, 7.5, false, 0.42);
    drawText(marginLeft, 34, RECEITA_SAUDE_DISCLAIMER_LINE_2, 7.5, false, 0.42);

    pageStreams.push(ops.join('\n'));
  }

  // Assemble PDF objects
  // Object 1: Catalog, Object 2: Pages, Object 3: Font F1, Object 4: Font F2
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  for (let i = 0; i < pageStreams.length; i += 1) {
    const contentObjNum = 5 + i * 2;
    const pageObjNum = 6 + i * 2;
    pageObjNums.push(pageObjNum);
    const stream = pageStreams[i]!;
    const byteLen = Buffer.byteLength(stream, 'latin1');

    objects[contentObjNum] = `${contentObjNum} 0 obj\n<< /Length ${byteLen} >>\nstream\n${stream}\nendstream\nendobj\n`;
    objects[pageObjNum] = `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`;
  }

  objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj\n`;
  objects[3] = `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;
  objects[4] = `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  const totalObjects = objects.length - 1;
  const header = '%PDF-1.4\n';
  let body = '';
  const offsets: number[] = [0];
  let cursor = Buffer.byteLength(header, 'latin1');

  for (let i = 1; i <= totalObjects; i += 1) {
    const objStr = objects[i]!;
    offsets[i] = cursor;
    body += objStr;
    cursor += Buffer.byteLength(objStr, 'latin1');
  }

  const xrefStart = cursor;
  let xref = `xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= totalObjects; i += 1) {
    xref += `${String(offsets[i]!).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(header + body + xref + trailer, 'latin1');
}

export interface AnnualIrpfMonthlySubtotal {
  month: number;
  monthLabel: string;
  count: number;
  totalCents: number;
  totalFormatted: string;
}

export interface AnnualIrpfStatementPdfInput {
  year: number;
  professionalName: string;
  professionalCrp: string | null;
  professionalAddress: string | null;
  generatedAtLabel: string;
  patientName: string;
  patientCpfFormatted: string | null;
  payerName: string;
  payerCpfFormatted: string | null;
  hasFinancialGuardian: boolean;
  payerRelationship: string | null;
  totalCount: number;
  totalCents: number;
  totalFormatted: string;
  monthlySubtotals: AnnualIrpfMonthlySubtotal[];
  entries: ReceitaSaudeEntry[];
}

export function buildAnnualIrpfStatementPdf(input: AnnualIrpfStatementPdfInput): Buffer {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginLeft = 36;
  const marginRight = 559;
  const maxRowsPerPage = 24;

  const entryChunks: ReceitaSaudeEntry[][] = [];
  if (input.entries.length === 0) {
    entryChunks.push([]);
  } else {
    for (let i = 0; i < input.entries.length; i += maxRowsPerPage) {
      entryChunks.push(input.entries.slice(i, i + maxRowsPerPage));
    }
  }

  const pageStreams: string[] = [];

  for (let p = 0; p < entryChunks.length; p += 1) {
    const ops: string[] = [];
    const drawText = (x: number, y: number, text: string, size = 9, bold = false, gray = 0.1) => {
      ops.push(
        `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${gray.toFixed(2)} g 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm ${toWinAnsiHex(text)} Tj ET`,
      );
    };
    const drawLine = (x1: number, y1: number, x2: number, y2: number, gray = 0.82, width = 0.6) => {
      ops.push(`${gray.toFixed(2)} G ${width.toFixed(2)} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`);
    };

    drawText(marginLeft, 800, `Declaracao Anual de Pagamentos (IRPF) - Ano-calendario ${input.year}`, 12.5, true, 0.07);
    drawText(
      marginLeft,
      783,
      `Profissional: ${truncateText(input.professionalName, 54)}${input.professionalCrp ? ` | CRP: ${input.professionalCrp}` : ''}`,
      9,
      false,
      0.2,
    );
    if (input.professionalAddress) {
      drawText(marginLeft, 770, `Endereco: ${truncateText(input.professionalAddress, 85)}`, 8, false, 0.32);
    }
    drawText(
      marginLeft,
      757,
      `Emitido em: ${input.generatedAtLabel} | Pagina ${p + 1}/${entryChunks.length}`,
      8,
      false,
      0.38,
    );
    drawLine(marginLeft, 748, marginRight, 748, 0.72, 0.9);

    let y = 730;
    if (p === 0) {
      drawText(
        marginLeft,
        y,
        `Beneficiario (Paciente): ${truncateText(input.patientName, 45)} | CPF: ${input.patientCpfFormatted || 'Nao informado'}`,
        9,
        true,
        0.12,
      );
      y -= 14;
      const payerLine = input.hasFinancialGuardian
        ? `Pagador (Resp. financeiro): ${truncateText(input.payerName, 38)} | CPF: ${input.payerCpfFormatted || 'Nao informado'}${input.payerRelationship ? ` (${input.payerRelationship})` : ''}`
        : `Pagador: Proprio paciente | CPF: ${input.payerCpfFormatted || 'Nao informado'}`;
      drawText(marginLeft, y, payerLine, 8.8, false, 0.22);
      y -= 18;

      drawText(marginLeft, y, 'Resumo mensal (Jan-Dez)', 9, true, 0.12);
      y -= 13;
      const activeMonths = input.monthlySubtotals.filter((m) => m.count > 0);
      if (activeMonths.length === 0) {
        drawText(marginLeft, y, 'Nenhum pagamento registrado neste ano-calendario.', 8.5, false, 0.35);
        y -= 16;
      } else {
        for (let i = 0; i < activeMonths.length; i += 2) {
          const leftM = activeMonths[i]!;
          drawText(
            marginLeft,
            y,
            `${leftM.monthLabel}: ${leftM.totalFormatted} (${leftM.count})`,
            8.1,
            false,
            0.2,
          );
          const rightM = activeMonths[i + 1];
          if (rightM) {
            drawText(
              300,
              y,
              `${rightM.monthLabel}: ${rightM.totalFormatted} (${rightM.count})`,
              8.1,
              false,
              0.2,
            );
          }
          y -= 13;
        }
      }
      y -= 8;
      drawLine(marginLeft, y + 6, marginRight, y + 6, 0.8, 0.6);
    }

    drawText(marginLeft, y, 'Data Pgto', 8.3, true, 0.15);
    drawText(100, y, 'Descricao', 8.3, true, 0.15);
    drawText(365, y, 'Forma Pgto', 8.3, true, 0.15);
    drawText(482, y, 'Valor', 8.3, true, 0.15);
    drawLine(marginLeft, y - 6, marginRight, y - 6, 0.78, 0.7);
    y -= 20;

    const rows = entryChunks[p]!;
    if (rows.length === 0) {
      drawText(marginLeft, y, 'Sem recebimentos pagos no periodo.', 9, false, 0.35);
      y -= 18;
    } else {
      for (const row of rows) {
        drawText(marginLeft, y, row.paymentDateLabel, 8.1, false, 0.12);
        drawText(100, y, truncateText(row.description, 48), 8.1, false, 0.14);
        drawText(365, y, truncateText(row.paymentMethodLabel, 18), 8.1, false, 0.2);
        drawText(482, y, row.amountFormatted, 8.1, true, 0.1);
        drawLine(marginLeft, y - 5, marginRight, y - 5, 0.9, 0.4);
        y -= 18;
      }
    }

    if (p === entryChunks.length - 1) {
      const summaryY = Math.max(82, y - 10);
      drawLine(marginLeft, summaryY + 18, marginRight, summaryY + 18, 0.65, 0.9);
      drawText(marginLeft, summaryY, `Total de lancamentos pagos em ${input.year}: ${input.totalCount}`, 9.5, true, 0.1);
      drawText(405, summaryY, `Total anual: ${input.totalFormatted}`, 9.8, true, 0.07);
    }

    drawLine(marginLeft, 58, marginRight, 58, 0.85, 0.5);
    drawText(marginLeft, 45, RECEITA_SAUDE_DISCLAIMER_LINE_1, 7.5, false, 0.42);
    drawText(marginLeft, 34, RECEITA_SAUDE_DISCLAIMER_LINE_2, 7.5, false, 0.42);

    pageStreams.push(ops.join('\n'));
  }

  const objects: string[] = [];
  const pageObjNums: number[] = [];
  for (let i = 0; i < pageStreams.length; i += 1) {
    const contentObjNum = 5 + i * 2;
    const pageObjNum = 6 + i * 2;
    pageObjNums.push(pageObjNum);
    const stream = pageStreams[i]!;
    const byteLen = Buffer.byteLength(stream, 'latin1');
    objects[contentObjNum] = `${contentObjNum} 0 obj\n<< /Length ${byteLen} >>\nstream\n${stream}\nendstream\nendobj\n`;
    objects[pageObjNum] = `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`;
  }
  objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj\n`;
  objects[3] = `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;
  objects[4] = `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  const totalObjects = objects.length - 1;
  const header = '%PDF-1.4\n';
  let body = '';
  const offsets: number[] = [0];
  let cursor = Buffer.byteLength(header, 'latin1');
  for (let i = 1; i <= totalObjects; i += 1) {
    const objStr = objects[i]!;
    offsets[i] = cursor;
    body += objStr;
    cursor += Buffer.byteLength(objStr, 'latin1');
  }
  const xrefStart = cursor;
  let xref = `xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= totalObjects; i += 1) {
    xref += `${String(offsets[i]!).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(header + body + xref + trailer, 'latin1');
}

export interface AnnualReceitaSaudePayerSummary {
  payerName: string;
  payerCpfFormatted: string | null;
  count: number;
  totalCents: number;
  totalFormatted: string;
}

export interface AnnualReceitaSaudePdfInput {
  year: number;
  professionalName: string;
  professionalCrp: string | null;
  generatedAtLabel: string;
  totalCount: number;
  totalCents: number;
  totalFormatted: string;
  monthlySubtotals: AnnualIrpfMonthlySubtotal[];
  payerTotals: AnnualReceitaSaudePayerSummary[];
  missingCpfCount: number;
}

export function buildAnnualReceitaSaudePdf(input: AnnualReceitaSaudePdfInput): Buffer {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginLeft = 36;
  const marginRight = 559;
  const maxPayersPerPage = 24;

  const chunks: AnnualReceitaSaudePayerSummary[][] = [];
  if (input.payerTotals.length === 0) {
    chunks.push([]);
  } else {
    for (let i = 0; i < input.payerTotals.length; i += maxPayersPerPage) {
      chunks.push(input.payerTotals.slice(i, i + maxPayersPerPage));
    }
  }

  const pageStreams: string[] = [];
  for (let p = 0; p < chunks.length; p += 1) {
    const ops: string[] = [];
    const drawText = (x: number, y: number, text: string, size = 9, bold = false, gray = 0.1) => {
      ops.push(
        `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${gray.toFixed(2)} g 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm ${toWinAnsiHex(text)} Tj ET`,
      );
    };
    const drawLine = (x1: number, y1: number, x2: number, y2: number, gray = 0.82, width = 0.6) => {
      ops.push(`${gray.toFixed(2)} G ${width.toFixed(2)} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`);
    };

    drawText(marginLeft, 800, `VernaPsi - Consolidado Anual Receita Saude / IRPF (${input.year})`, 12.5, true, 0.07);
    drawText(
      marginLeft,
      783,
      `Profissional: ${truncateText(input.professionalName, 54)}${input.professionalCrp ? ` | CRP: ${input.professionalCrp}` : ''}`,
      9,
      false,
      0.2,
    );
    drawText(
      marginLeft,
      769,
      `Emitido em: ${input.generatedAtLabel} | Pagina ${p + 1}/${chunks.length}${input.missingCpfCount > 0 ? ` | Pendencias CPF: ${input.missingCpfCount}` : ''}`,
      8.2,
      false,
      0.35,
    );
    drawLine(marginLeft, 759, marginRight, 759, 0.72, 0.9);

    let y = 740;
    if (p === 0) {
      drawText(marginLeft, y, 'Totais por mes (Jan-Dez)', 9, true, 0.12);
      y -= 14;
      for (let i = 0; i < input.monthlySubtotals.length; i += 2) {
        const leftM = input.monthlySubtotals[i]!;
        drawText(marginLeft, y, `${leftM.monthLabel}: ${leftM.totalFormatted} (${leftM.count})`, 8.2, false, 0.18);
        const rightM = input.monthlySubtotals[i + 1];
        if (rightM) {
          drawText(300, y, `${rightM.monthLabel}: ${rightM.totalFormatted} (${rightM.count})`, 8.2, false, 0.18);
        }
        y -= 13;
      }
      y -= 10;
      drawLine(marginLeft, y + 6, marginRight, y + 6, 0.8, 0.6);
    }

    drawText(marginLeft, y, 'Pagador (Beneficiario / Responsavel)', 8.4, true, 0.15);
    drawText(310, y, 'CPF Pagador', 8.4, true, 0.15);
    drawText(415, y, 'Qtd', 8.4, true, 0.15);
    drawText(482, y, 'Total Ano', 8.4, true, 0.15);
    drawLine(marginLeft, y - 6, marginRight, y - 6, 0.78, 0.7);
    y -= 20;

    const rows = chunks[p]!;
    if (rows.length === 0) {
      drawText(marginLeft, y, 'Nenhum recebimento pago registrado no ano selecionado.', 9, false, 0.35);
      y -= 18;
    } else {
      for (const row of rows) {
        drawText(marginLeft, y, truncateText(row.payerName, 44), 8.2, false, 0.14);
        drawText(310, y, row.payerCpfFormatted || 'Sem CPF', 8, false, row.payerCpfFormatted ? 0.2 : 0.45);
        drawText(415, y, String(row.count), 8.2, false, 0.2);
        drawText(482, y, row.totalFormatted, 8.2, true, 0.1);
        drawLine(marginLeft, y - 5, marginRight, y - 5, 0.9, 0.4);
        y -= 18;
      }
    }

    if (p === chunks.length - 1) {
      const summaryY = Math.max(82, y - 10);
      drawLine(marginLeft, summaryY + 18, marginRight, summaryY + 18, 0.65, 0.9);
      drawText(marginLeft, summaryY, `Total de recebimentos em ${input.year}: ${input.totalCount}`, 9.5, true, 0.1);
      drawText(405, summaryY, `Total anual: ${input.totalFormatted}`, 9.8, true, 0.07);
    }

    drawLine(marginLeft, 58, marginRight, 58, 0.85, 0.5);
    drawText(marginLeft, 45, RECEITA_SAUDE_DISCLAIMER_LINE_1, 7.5, false, 0.42);
    drawText(marginLeft, 34, RECEITA_SAUDE_DISCLAIMER_LINE_2, 7.5, false, 0.42);

    pageStreams.push(ops.join('\n'));
  }

  const objects: string[] = [];
  const pageObjNums: number[] = [];
  for (let i = 0; i < pageStreams.length; i += 1) {
    const contentObjNum = 5 + i * 2;
    const pageObjNum = 6 + i * 2;
    pageObjNums.push(pageObjNum);
    const stream = pageStreams[i]!;
    const byteLen = Buffer.byteLength(stream, 'latin1');
    objects[contentObjNum] = `${contentObjNum} 0 obj\n<< /Length ${byteLen} >>\nstream\n${stream}\nendstream\nendobj\n`;
    objects[pageObjNum] = `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`;
  }
  objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj\n`;
  objects[3] = `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;
  objects[4] = `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  const totalObjects = objects.length - 1;
  const header = '%PDF-1.4\n';
  let body = '';
  const offsets: number[] = [0];
  let cursor = Buffer.byteLength(header, 'latin1');
  for (let i = 1; i <= totalObjects; i += 1) {
    const objStr = objects[i]!;
    offsets[i] = cursor;
    body += objStr;
    cursor += Buffer.byteLength(objStr, 'latin1');
  }
  const xrefStart = cursor;
  let xref = `xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= totalObjects; i += 1) {
    xref += `${String(offsets[i]!).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(header + body + xref + trailer, 'latin1');
}
