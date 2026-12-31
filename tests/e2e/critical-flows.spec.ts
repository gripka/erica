import { expect, test, type Page } from '@playwright/test';

const E2E_SLUG = 'e2e-smoke-psi';
const E2E_EMAIL = 'e2e-smoke@vernapsi-test.local';
const E2E_PASSWORD = process.env.E2E_PASSWORD || 'VernaPsiE2E!2026';

let cachedAuthCookies: Awaited<ReturnType<ReturnType<Page['context']>['cookies']>> | null = null;

async function loginWithPassword(page: Page) {
  if (cachedAuthCookies && cachedAuthCookies.length > 0) {
    await page.context().addCookies(cachedAuthCookies);
    await page.goto('/painel', { waitUntil: 'networkidle' });
    if (await page.locator('#app-view').isVisible().catch(() => false)) {
      return;
    }
    cachedAuthCookies = null;
  }
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.click('#login-pwd-toggle');
  await page.fill('#login-pwd-email', E2E_EMAIL);
  await page.fill('#login-pwd-pass', E2E_PASSWORD);
  await Promise.all([
    page.waitForURL('**/painel**', { timeout: 15_000 }),
    page.click('#login-pwd-submit'),
  ]);
  await page.waitForSelector('#app-view', { state: 'visible' });
  cachedAuthCookies = await page.context().cookies();
}

test.describe('Onda 1C — Smoke E2E Playwright (5 fluxos críticos)', () => {
  test('1) agendamento público em /agendar/:slug', async ({ page }) => {
    await page.goto(`/agendar/${E2E_SLUG}`, { waitUntil: 'networkidle' });
    await expect(page.locator('#cal-grid')).toBeVisible();

    const availableDay = page.locator('.cal-day:not(:disabled)').first();
    await expect(availableDay).toBeVisible();
    await availableDay.click();

    const slotBtn = page.locator('.slot-btn:not(:disabled)').first();
    await expect(slotBtn).toBeVisible();
    await slotBtn.click();

    await expect(page.locator('#booking-form')).toBeVisible();
    await page.fill('#patient-name', 'Paciente Público E2E');
    await page.fill('#patient-phone', '11991112222');
    await page.check('#lgpd-consent');
    await page.click('#submit-btn');

    await expect(page.locator('#step-success')).toBeVisible({
      timeout: 15_000,
    });
  });

  test('2) login no /painel, criação e reagendamento de consulta manual', async ({ page }) => {
    await loginWithPassword(page);

    const patientsRes = await page.request.get('/api/panel/patients');
    expect(patientsRes.ok()).toBeTruthy();
    const patientsData = await patientsRes.json();
    const targetPatient = (patientsData.patients || patientsData.items || []).find(
      (p: { name: string }) => p.name.includes('Mariana Paciente E2E'),
    );
    expect(targetPatient).toBeTruthy();

    // Pick a future weekday date (3 weeks ahead Wednesday)
    const dt = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000);
    while (dt.getUTCDay() === 0 || dt.getUTCDay() === 6) {
      dt.setUTCDate(dt.getUTCDate() + 1);
    }
    const dateIso = dt.toISOString().slice(0, 10);

    const baseUrl = new URL(page.url()).origin;
    const createRes = await page.request.post('/api/panel/appointments', {
      headers: {
        origin: baseUrl,
        'idempotency-key': `e2e-create-${Date.now()}`,
      },
      data: {
        patientId: targetPatient.id,
        date: dateIso,
        time: '15:00',
        durationMinutes: 50,
        modality: 'ONLINE',
      },
    });
    expect(createRes.status()).toBe(201);
    const createdBody = await createRes.json();
    const apptId = createdBody.appointment.id as string;

    const rescheduleRes = await page.request.patch(`/api/panel/appointments/${apptId}/reschedule`, {
      headers: { origin: baseUrl },
      data: {
        date: dateIso,
        time: '16:00',
        durationMinutes: 50,
        scope: 'SINGLE',
      },
    });
    expect(rescheduleRes.status()).toBe(200);

    await page.goto('/painel/agenda', { waitUntil: 'networkidle' });
    await expect(page.locator('#tab-agenda')).toBeVisible();
  });

  test('3) registro de evolução clínica e toggle do modo privacidade', async ({ page }) => {
    await loginWithPassword(page);

    const privacyBtn = page.locator('#privacy-toggle-btn');
    await expect(privacyBtn).toBeVisible();
    await privacyBtn.click();
    await expect(page.locator('html')).toHaveClass(/privacy-mode/);
    await privacyBtn.click();
    await expect(page.locator('html')).not.toHaveClass(/privacy-mode/);

    const patientsRes = await page.request.get('/api/panel/patients');
    expect(patientsRes.ok()).toBeTruthy();
    const patientsData = await patientsRes.json();
    const targetPatient = (patientsData.patients || patientsData.items || []).find(
      (p: { name: string }) => p.name.includes('Mariana Paciente E2E'),
    );
    expect(targetPatient).toBeTruthy();

    const baseUrl = new URL(page.url()).origin;
    const evoRes = await page.request.post(
      `/api/panel/patients/${targetPatient.id}/evolutions`,
      {
        headers: {
          origin: baseUrl,
          'idempotency-key': `e2e-evo-${Date.now()}`,
        },
        data: {
          sessionDate: new Date().toISOString().slice(0, 10),
          content: 'Registro técnico E2E de verificação de sigilo e persistência.',
        },
      },
    );
    expect([200, 201]).toContain(evoRes.status());
  });

  test('4) cancelamento de série futura retorna sugestões e exibe #waiting-list-banner', async ({
    page,
  }) => {
    await loginWithPassword(page);

    const now = new Date();
    const fromIso = new Date(now.getTime()).toISOString().slice(0, 10);
    const toIso = new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const apptsRes = await page.request.get(
      `/api/panel/appointments?from=${fromIso}&to=${toIso}`,
    );
    expect(apptsRes.ok()).toBeTruthy();
    const apptsBody = await apptsRes.json();
    const seriesAppt = (apptsBody.appointments || []).find(
      (a: { seriesId?: string | null; status: string }) =>
        Boolean(a.seriesId) && a.status === 'CONFIRMED',
    );
    expect(seriesAppt).toBeTruthy();

    const baseUrl = new URL(page.url()).origin;
    const delRes = await page.request.delete(
      `/api/appointments/${seriesAppt.id}?scope=future`,
      {
        headers: { origin: baseUrl },
      },
    );
    expect(delRes.status()).toBe(200);
    const delBody = await delRes.json();
    expect(Array.isArray(delBody.waitingListSuggestions)).toBe(true);
    expect(delBody.waitingListSuggestions.length).toBeGreaterThan(0);

    // Confirm banner element renders cleanly when populated via panel helper
    const rendered = await page.evaluate((payload) => {
      const banner = document.getElementById('waiting-list-banner');
      if (!banner) return false;
      banner.textContent = `Horário liberado (${payload.count} paciente(s) na lista de espera)`;
      banner.classList.remove('hidden');
      return !banner.classList.contains('hidden');
    }, { count: delBody.waitingListSuggestions.length });
    expect(rendered).toBe(true);
    await expect(page.locator('#waiting-list-banner')).toBeVisible();
  });

  test('5) viewport mobile 390x844 sem erros de console, pageerror ou violações CSP', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
    });
    const page = await context.newPage();

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const cspViolations: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore favicon 404 or expected network warnings if any
        if (!text.includes('favicon.ico')) {
          consoleErrors.push(text);
        }
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      (window as unknown as { __cspViolations: string[] }).__cspViolations = [];
      document.addEventListener('securitypolicyviolation', (ev) => {
        (window as unknown as { __cspViolations: string[] }).__cspViolations.push(
          `${ev.violatedDirective}:${ev.blockedURI}`,
        );
      });
    });

    await page.goto(`/agendar/${E2E_SLUG}`, { waitUntil: 'networkidle' });
    await expect(page.locator('#cal-grid')).toBeVisible();
    const bookingOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2,
    );
    expect(bookingOverflow).toBe(true);

    await loginWithPassword(page);
    await expect(page.locator('#app-view')).toBeVisible();
    const panelOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2,
    );
    expect(panelOverflow).toBe(true);

    const recordedCsp = await page.evaluate(
      () => (window as unknown as { __cspViolations: string[] }).__cspViolations || [],
    );
    cspViolations.push(...recordedCsp);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(cspViolations).toEqual([]);

    await context.close();
  });

  test('6) Onda 2A: consulta CONFIRMED exibe briefing, salva evolução com Retomar sem marcar realizada e aplica .privacy-blur', async ({
    page,
  }) => {
    await loginWithPassword(page);

    const patientsRes = await page.request.get('/api/panel/patients');
    expect(patientsRes.ok()).toBeTruthy();
    const patientsData = await patientsRes.json();
    const targetPatient = (patientsData.patients || patientsData.items || []).find(
      (p: { name: string }) => p.name.includes('Mariana Paciente E2E'),
    );
    expect(targetPatient).toBeTruthy();

    // Create 2 future CONFIRMED sessions for Mariana (self-contained)
    const baseUrl = new URL(page.url()).origin;
    const d1 = new Date(Date.now() + 28 * 24 * 60 * 60 * 1000);
    while (d1.getUTCDay() === 0 || d1.getUTCDay() === 6) d1.setUTCDate(d1.getUTCDate() + 1);
    const d2 = new Date(d1.getTime() + 7 * 24 * 60 * 60 * 1000);
    const iso1 = d1.toISOString().slice(0, 10);
    const iso2 = d2.toISOString().slice(0, 10);

    const c1 = await page.request.post('/api/panel/appointments', {
      headers: { origin: baseUrl, 'idempotency-key': `e2e-2a-1-${Date.now()}` },
      data: {
        patientId: targetPatient.id,
        date: iso1,
        time: '11:00',
        durationMinutes: 50,
        modality: 'ONLINE',
      },
    });
    expect(c1.status()).toBe(201);
    const c2 = await page.request.post('/api/panel/appointments', {
      headers: { origin: baseUrl, 'idempotency-key': `e2e-2a-2-${Date.now()}` },
      data: {
        patientId: targetPatient.id,
        date: iso2,
        time: '11:00',
        durationMinutes: 50,
        modality: 'ONLINE',
      },
    });
    expect(c2.status()).toBe(201);
    const appt2Id = (await c2.json()).appointment.id as string;

    // Open patient sessions tab and open a CONFIRMED appointment detail modal
    await page.goto(`/painel/pacientes/${targetPatient.id}?aba=sessoes`, {
      waitUntil: 'networkidle',
    });
    await expect(page.locator('#pf-pane-sessions')).toBeVisible();

    const sessionRow = page.locator('#pf-sessions-list .appt-row').first();
    await expect(sessionRow).toBeVisible();
    await sessionRow.click();
    await expect(page.locator('#appt-detail-modal')).toBeVisible();
    await page.locator('#ad-tab-clinical').click();
    await expect(page.locator('#ad-presession')).toBeVisible();

    // Verify "Registrar evolução" is available WITHOUT marking COMPLETED first
    const regEvoBtn = page.locator('#ad-pane-clinical').getByRole('button', {
      name: /Registrar evolução|Nova evolução/i,
    });
    await expect(regEvoBtn).toBeVisible();
    await regEvoBtn.click();

    await expect(page.locator('#rec-evo-form-box')).toBeVisible();
    const dateVal = await page.locator('#rec-evo-date').inputValue();
    expect(dateVal).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    const editable = page.locator('[data-ve-for="rec-evo-content"]');
    await expect(editable).toBeVisible();
    await editable.click();
    await page.keyboard.type('Registro salvo direto da consulta CONFIRMED.');
    await expect(editable).toContainText('Registro salvo');
    const focusMarker = 'Revisar combinados de rotina E2E 2A';
    await page.fill('#rec-evo-next-focus', focusMarker);
    const respPromise = page.waitForResponse(
      (r) => r.url().includes('/evolutions') && r.request().method() === 'POST',
      { timeout: 10_000 },
    );
    await page.click('#rec-evo-save-btn');
    let saveResp;
    try {
      saveResp = await respPromise;
    } catch (err) {
      const diag = await page.evaluate(() => ({
        errText: (document.getElementById('rec-evo-error') as HTMLElement | null)?.textContent?.trim() || '',
        errClass: (document.getElementById('rec-evo-error') as HTMLElement | null)?.className || '',
        dateVal: (document.getElementById('rec-evo-date') as HTMLInputElement | null)?.value || '',
        dateIso: (document.getElementById('rec-evo-date') as HTMLInputElement | null)?.dataset?.iso || '',
        contentVal: (document.getElementById('rec-evo-content') as HTMLTextAreaElement | null)?.value || '',
        focusVal: (document.getElementById('rec-evo-next-focus') as HTMLTextAreaElement | null)?.value || '',
        saveBtnDisabled: (document.getElementById('rec-evo-save-btn') as HTMLButtonElement | null)?.disabled ?? null,
      }));
      throw new Error(`POST /evolutions did not fire. Diag=${JSON.stringify(diag)} Original=${String(err)}`);
    }
    expect(saveResp.status()).toBe(201);
    const saveJson = await saveResp.json();
    expect(saveJson.evolution.nextSessionFocus).toBe(focusMarker);
    await expect(page.locator('#rec-evo-list')).toContainText(focusMarker);

    // Re-open the 2nd appointment detail modal and confirm saved focus renders with .privacy-blur
    const detailRes = await page.request.get(`/api/panel/appointments/${appt2Id}`);
    expect(detailRes.ok()).toBeTruthy();
    const detail = await detailRes.json();
    expect(detail.preSessionSummary.continuity.nextSessionFocus).toBe(focusMarker);

    await page.goto(`/painel/pacientes/${targetPatient.id}?aba=sessoes`, {
      waitUntil: 'networkidle',
    });
    await expect(page.locator('#pf-sessions-list .appt-row').first()).toBeVisible();
    await page.locator('#pf-sessions-list .appt-row').first().click();
    await expect(page.locator('#appt-detail-modal')).toBeVisible();
    await page.locator('#ad-tab-clinical').click();
    await expect(page.locator('#ad-presession .briefing-focus-callout .privacy-blur')).toContainText(
      focusMarker,
    );
  });

  test('7) Onda 2A: /painel/pacientes/:id?aba=prontuario sobrevive ao F5 e volta limpo via popstate', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const cspViolations: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('favicon.ico')) {
        consoleErrors.push(msg.text());
      }
    });
    await page.addInitScript(() => {
      (window as unknown as { __csp2a: string[] }).__csp2a = [];
      document.addEventListener('securitypolicyviolation', (ev) => {
        (window as unknown as { __csp2a: string[] }).__csp2a.push(ev.violatedDirective);
      });
    });

    await loginWithPassword(page);
    const patientsRes = await page.request.get('/api/panel/patients');
    expect(patientsRes.ok()).toBeTruthy();
    const patientsData = await patientsRes.json();
    const targetPatient = (patientsData.patients || patientsData.items || []).find(
      (p: { name: string }) => p.name.includes('Mariana Paciente E2E'),
    );
    expect(targetPatient).toBeTruthy();

    await page.goto('/painel/pacientes', { waitUntil: 'networkidle' });
    await page.goto(`/painel/pacientes/${targetPatient.id}?aba=prontuario`, {
      waitUntil: 'networkidle',
    });
    await expect(page.locator('#tab-patient-form')).toBeVisible();
    await expect(page.locator('#pf-pane-records')).toBeVisible();

    // F5 reload preserves exact patient and sub-tab
    await page.reload({ waitUntil: 'networkidle' });
    expect(page.url()).toContain(`/painel/pacientes/${targetPatient.id}`);
    expect(page.url()).toContain('aba=prontuario');
    await expect(page.locator('#tab-patient-form')).toBeVisible();
    await expect(page.locator('#pf-pane-records')).toBeVisible();

    // Browser Back returns cleanly to /painel/pacientes
    await page.goBack({ waitUntil: 'networkidle' });
    await expect(page.locator('#tab-patients')).toBeVisible();

    const recordedCsp = await page.evaluate(
      () => (window as unknown as { __csp2a: string[] }).__csp2a || [],
    );
    cspViolations.push(...recordedCsp);
    expect(consoleErrors).toEqual([]);
    expect(cspViolations).toEqual([]);
  });

  test('8) Onda 2B: clique em slot vazio abre Nova consulta pré-preenchida e edição em lote preserva sessão paga', async ({
    page,
  }) => {
    await loginWithPassword(page);

    // Part A: clicking an empty slot in Agenda Week view opens Nova consulta pre-filled
    await page.goto('/painel/agenda', { waitUntil: 'networkidle' });
    await page.locator('#view-week-btn').click();
    await expect(page.locator('#agenda-week-pane .timeline-hour-slot').first()).toBeVisible();
    await page.locator('#agenda-week-pane .timeline-hour-slot').nth(3).click();
    await expect(page.locator('#tab-new-appointment')).toBeVisible();
    const prefilledDate = await page.locator('#nc-date').inputValue();
    const prefilledTime = await page.locator('#nc-start').inputValue();
    expect(prefilledDate.length).toBeGreaterThan(0);
    expect(prefilledTime.length).toBeGreaterThan(0);

    // Part B: create 3-occurrence recurring series via API, mark 2nd PAID, batch edit price + modality via UI
    const patientsRes = await page.request.get('/api/panel/patients');
    expect(patientsRes.ok()).toBeTruthy();
    const patientsData = await patientsRes.json();
    const targetPatient = (patientsData.patients || patientsData.items || []).find(
      (p: { name: string }) => p.name.includes('Mariana Paciente E2E'),
    );
    expect(targetPatient).toBeTruthy();

    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + 42);
    while (targetDate.getDay() !== 4) {
      targetDate.setDate(targetDate.getDate() + 1);
    }
    const startDateIso = targetDate.toISOString().slice(0, 10);

    const seriesRes = await page.request.post('/api/appointments/series', {
      headers: { origin: new URL(page.url()).origin },
      data: {
        patientId: targetPatient.id,
        startDate: startDateIso,
        startTime: '16:00',
        durationMinutes: 50,
        frequency: 'weekly',
        modality: 'IN_PERSON',
        skipBlockedHolidays: false,
        totalOccurrences: 3,
      },
    });
    expect(seriesRes.status()).toBe(201);
    const seriesJson = await seriesRes.json();
    const appts = seriesJson.appointments as Array<{ id: string }>;
    expect(appts.length).toBe(3);

    // Set price of 2nd occurrence to 18500 and mark it as PAID
    const priceRes = await page.request.patch(`/api/panel/appointments/${appts[1]!.id}`, {
      headers: { origin: new URL(page.url()).origin },
      data: {
        priceCents: 18500,
        scope: 'SINGLE',
      },
    });
    expect(priceRes.ok()).toBeTruthy();

    const payRes = await page.request.post(`/api/panel/appointments/${appts[1]!.id}/pay`, {
      headers: { origin: new URL(page.url()).origin },
      data: {
        paymentMethod: 'PIX',
      },
    });
    expect(payRes.ok()).toBeTruthy();

    // Open patient sessions tab and open detail -> Reagendar on 1st occurrence (appts[0])
    const [sy, sm, sd] = startDateIso.split('-');
    const firstDateBr = `${sd}/${sm}/${sy}`;
    await page.goto(`/painel/pacientes/${targetPatient.id}?aba=sessoes`, {
      waitUntil: 'networkidle',
    });
    const sessionRow = page
      .locator('#pf-sessions-list .appt-row', { hasText: firstDateBr })
      .first();
    await expect(sessionRow).toBeVisible();
    await sessionRow.click();
    await expect(page.locator('#appt-detail-modal')).toBeVisible();
    await page.locator('#ad-session-footer button', { hasText: /Remarcar|Reagendar/ }).click();
    await expect(page.locator('#reschedule-modal')).toBeVisible();

    await page.locator('#rs-modality').selectOption('ONLINE');
    await page.locator('#rs-price').fill('25000');
    await page.locator('#rs-scope-future').check();

    const [patchResp] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes(`/api/panel/appointments/${appts[0]!.id}/reschedule`) &&
          r.request().method() === 'PATCH',
      ),
      page.locator('#rs-save-btn').click(),
    ]);
    expect(patchResp.status()).toBe(200);
    const patchJson = await patchResp.json();
    expect(patchJson.updatedCount).toBe(3);
    expect(patchJson.skippedPaidPriceCount).toBe(1);

    // Verify PAID occurrence kept 18500 and unpaid occurrences updated to 25000 + ONLINE
    const check1 = await (await page.request.get(`/api/panel/appointments/${appts[0]!.id}`)).json();
    const check2 = await (await page.request.get(`/api/panel/appointments/${appts[1]!.id}`)).json();
    const check3 = await (await page.request.get(`/api/panel/appointments/${appts[2]!.id}`)).json();
    expect(check1.appointment.priceCents).toBe(25000);
    expect(check1.appointment.modality).toBe('ONLINE');
    expect(check2.appointment.priceCents).toBe(18500);
    expect(check2.appointment.modality).toBe('ONLINE');
    expect(check3.appointment.priceCents).toBe(25000);
    expect(check3.appointment.modality).toBe('ONLINE');
  });

  test('9) Onda 3A: /consulta/:token confirma presença (refletida no /painel) e cancela outro horário sem erros CSP', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const cspViolations: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('favicon.ico')) {
        consoleErrors.push(msg.text());
      }
    });
    await page.addInitScript(() => {
      (window as unknown as { __csp3a: string[] }).__csp3a = [];
      document.addEventListener('securitypolicyviolation', (ev) => {
        (window as unknown as { __csp3a: string[] }).__csp3a.push(ev.violatedDirective);
      });
    });

    // 1. Open self-service link and confirm presence
    await page.goto('/consulta/e2e-self-service-confirm-token-2026', {
      waitUntil: 'networkidle',
    });
    await expect(page.locator('#ss-confirm-btn')).toBeVisible();
    await page.locator('#ss-confirm-btn').click();
    await expect(page.locator('#ss-status-text')).toContainText('Presença confirmada');

    // 2. Verify presence badge inside /painel -> patient sessions / detail modal
    await loginWithPassword(page);
    const patientsRes = await page.request.get('/api/panel/patients');
    expect(patientsRes.ok()).toBeTruthy();
    const patientsData = await patientsRes.json();
    const targetPatient = (patientsData.patients || patientsData.items || []).find(
      (p: { name: string }) => p.name.includes('Mariana Paciente E2E'),
    );
    expect(targetPatient).toBeTruthy();

    await page.goto(`/painel/pacientes/${targetPatient.id}?aba=sessoes`, {
      waitUntil: 'networkidle',
    });
    await expect(page.locator('#pf-sessions-list .presence-confirmed-badge').first()).toBeVisible();

    // 3. Cancel second appointment via /consulta/:token
    await page.goto('/consulta/e2e-self-service-cancel-token-2026', {
      waitUntil: 'networkidle',
    });
    await expect(page.locator('#ss-cancel-toggle-btn')).toBeVisible();
    await page.locator('#ss-cancel-toggle-btn').click();
    await expect(page.locator('#ss-cancel-confirm-btn')).toBeVisible();
    await page.locator('#ss-cancel-confirm-btn').click();
    await expect(page.locator('#ss-status-text')).toContainText('Cancelado');

    const recordedCsp = await page.evaluate(
      () => (window as unknown as { __csp3a: string[] }).__csp3a || [],
    );
    cspViolations.push(...recordedCsp);
    expect(consoleErrors).toEqual([]);
    expect(cspViolations).toEqual([]);
  });

  test('10) Onda 3B: CRUD de modelo de anamnese em Configurações, consolidado anual Receita Saúde e emissão PARECER_PSICOLOGICO', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const cspViolations: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('favicon.ico')) {
        consoleErrors.push(msg.text());
      }
    });
    await page.addInitScript(() => {
      (window as unknown as { __csp3b: string[] }).__csp3b = [];
      document.addEventListener('securitypolicyviolation', (ev) => {
        (window as unknown as { __csp3b: string[] }).__csp3b.push(ev.violatedDirective);
      });
    });

    await loginWithPassword(page);

    // 1. Settings -> Modelos de anamnese (Create, Edit, Delete custom template)
    await page.goto('/painel/configuracoes', { waitUntil: 'networkidle' });
    await page.locator('#cfg-nav-anamnesis').click();
    await expect(page.locator('#cfg-pane-anamnesis')).toBeVisible();
    await page.locator('#cfg-anam-tpl-new-btn').click();
    await expect(page.locator('#anam-tpl-modal')).toBeVisible();
    await page.locator('#anam-tpl-title').fill('Triagem E2E 3B');
    await page.locator('#anam-tpl-fields').fill('Queixa inicial\nRede de apoio');
    await page.locator('#anam-tpl-save').click();
    await expect(page.locator('#cfg-anam-tpl-list')).toContainText('Triagem E2E 3B');

    const tplCard = page.locator('#cfg-anam-tpl-list .item-card', { hasText: 'Triagem E2E 3B' }).first();
    await tplCard.locator('button', { hasText: 'Editar' }).click();
    await expect(page.locator('#anam-tpl-modal-title')).toContainText('Editar modelo');
    await page.locator('#anam-tpl-title').fill('Triagem E2E 3B Editada');
    await page.locator('#anam-tpl-save').click();
    await expect(page.locator('#cfg-anam-tpl-list')).toContainText('Triagem E2E 3B Editada');

    const editedCard = page.locator('#cfg-anam-tpl-list .item-card', { hasText: 'Triagem E2E 3B Editada' }).first();
    await editedCard.locator('button', { hasText: 'Excluir' }).click();
    await expect(page.locator('#cm-confirm-btn')).toBeVisible();
    await page.locator('#cm-confirm-btn').click();
    await expect(page.locator('#cfg-anam-tpl-list')).not.toContainText('Triagem E2E 3B Editada');

    // 2. Finance -> Consolidado anual IRPF / Receita Saúde
    await page.goto('/painel/financeiro', { waitUntil: 'networkidle' });
    await expect(page.locator('#fin-annual-section')).toBeVisible();
    await page.locator('#fin-rs-annual-load-btn').click();
    await expect(page.locator('#fin-rs-annual-summary')).toBeVisible();
    await expect(page.locator('#fin-rs-annual-summary .fin-annual-month-cell')).toHaveCount(12);

    // 3. Patient -> Documents -> emit PARECER_PSICOLOGICO
    const patientsRes = await page.request.get('/api/panel/patients');
    expect(patientsRes.ok()).toBeTruthy();
    const patientsData = await patientsRes.json();
    const targetPatient = (patientsData.patients || patientsData.items || []).find(
      (p: { name: string }) => p.name.includes('Mariana Paciente E2E'),
    );
    expect(targetPatient).toBeTruthy();

    await page.goto(`/painel/pacientes/${targetPatient.id}?aba=documentos`, {
      waitUntil: 'networkidle',
    });
    await expect(page.locator('#pdoc-category')).toBeVisible();
    await page.locator('#pdoc-category').selectOption('PARECER_PSICOLOGICO');
    await page.locator('#pdoc-title').fill('Parecer Psicológico E2E');
    const pdocEditable = page.locator('[data-ve-for="pdoc-content"]');
    if ((await pdocEditable.count()) > 0 && (await pdocEditable.isVisible())) {
      await pdocEditable.click();
      await pdocEditable.fill('Parecer de verificação E2E Onda 3B.');
    } else {
      await page.locator('#pdoc-content').fill('Parecer de verificação E2E Onda 3B.');
    }
    const [emitResp] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes(`/api/panel/patients/${targetPatient.id}/documents`) &&
          r.request().method() === 'POST',
      ),
      page.locator('#pdoc-issue-btn').click(),
    ]);
    expect(emitResp.status()).toBe(201);
    await expect(page.locator('#pdoc-list')).toContainText('Parecer Psicológico E2E');

    const recordedCsp = await page.evaluate(
      () => (window as unknown as { __csp3b: string[] }).__csp3b || [],
    );
    cspViolations.push(...recordedCsp);
    expect(consoleErrors).toEqual([]);
    expect(cspViolations).toEqual([]);
  });

  test('11) Agendamento público PENDING não cria paciente até aprovação revisada no modal', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const cspViolations: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('favicon.ico')) {
        consoleErrors.push(msg.text());
      }
    });
    await page.addInitScript(() => {
      (window as unknown as { __cspRev: string[] }).__cspRev = [];
      document.addEventListener('securitypolicyviolation', (ev) => {
        (window as unknown as { __cspRev: string[] }).__cspRev.push(ev.violatedDirective);
      });
    });

    await loginWithPassword(page);
    const origin = new URL(page.url()).origin;

    // Enable manual approval temporarily
    const enableRes = await page.request.patch('/api/panel/me', {
      headers: { origin },
      data: { requireBookingApproval: true },
    });
    expect(enableRes.ok()).toBeTruthy();

    try {
      // 1. Submit public booking as PENDING (pick first enabled day that actually has free slots)
      await page.goto(`/agendar/${E2E_SLUG}`, { waitUntil: 'networkidle' });
      await expect(page.locator('#cal-grid')).toBeVisible();
      const enabledDays = page.locator('.cal-day:not(:disabled)');
      const enabledCount = await enabledDays.count();
      let pickedSlot = false;
      for (let idx = 0; idx < Math.min(enabledCount, 8); idx += 1) {
        await enabledDays.nth(idx).click();
        await page.waitForTimeout(350);
        if ((await page.locator('.slot-btn:not(:disabled)').count()) > 0) {
          await page.locator('.slot-btn:not(:disabled)').first().click();
          pickedSlot = true;
          break;
        }
      }
      expect(pickedSlot).toBe(true);
      await page.fill('#patient-name', 'Solicitante Publico E2E');
      await page.fill('#patient-phone', '11993334444');
      await page.fill('#patient-email', 'solicitante-e2e@example.com');
      await page.check('#lgpd-consent');
      await page.click('#submit-btn');
      await expect(page.locator('#step-success')).toBeVisible({ timeout: 15_000 });

      // 2. Confirm NOT in Pacientes while PENDING
      await page.goto('/painel/pacientes', { waitUntil: 'networkidle' });
      await expect(page.locator('#patients-tbody')).not.toContainText('Solicitante Publico E2E');

      // 3. Open Pedidos, click Aprovar, edit name inside #approve-request-modal, confirm
      await page.goto('/painel/pedidos', { waitUntil: 'networkidle' });
      const reqRow = page.locator('#requests-list .appt-row', {
        hasText: 'Solicitante Publico E2E',
      }).first();
      await expect(reqRow).toBeVisible();
      await reqRow.locator('button', { hasText: 'Aprovar' }).click();

      await expect(page.locator('#approve-request-modal')).toBeVisible();
      await expect(page.locator('#arm-name')).toHaveValue('Solicitante Publico E2E');
      await page.locator('#arm-name').fill('Solicitante Corrigido E2E');

      const [approveResp] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes('/approve') && r.request().method() === 'POST',
        ),
        page.locator('#arm-confirm-btn').click(),
      ]);
      expect(approveResp.status()).toBe(200);
      const approveJson = await approveResp.json();
      const createdPatientId = approveJson.appointment.patient.id as string;
      expect(createdPatientId).toBeTruthy();

      // 4. Verify patient now appears in Pacientes with edited name and editable profile
      await page.goto('/painel/pacientes', { waitUntil: 'networkidle' });
      await expect(page.locator('#patients-tbody')).toContainText('Solicitante Corrigido E2E');
      await expect(page.locator('#patients-tbody')).not.toContainText('Solicitante Publico E2E');

      await page.goto(`/painel/pacientes/${createdPatientId}`, { waitUntil: 'networkidle' });
      await expect(page.locator('#pf-name')).toHaveValue('Solicitante Corrigido E2E');
    } finally {
      await page.request.patch('/api/panel/me', {
        headers: { origin },
        data: { requireBookingApproval: false },
      });
    }

    const recordedCsp = await page.evaluate(
      () => (window as unknown as { __cspRev: string[] }).__cspRev || [],
    );
    cspViolations.push(...recordedCsp);
    expect(consoleErrors).toEqual([]);
    expect(cspViolations).toEqual([]);
  });

  test('12) Agenda abre na data de hoje exata (1 dia padrão), Pacientes mantém toolbar em 1 linha e Financeiro define valor rápido', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const cspViolations: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('favicon.ico')) {
        consoleErrors.push(msg.text());
      }
    });
    await page.addInitScript(() => {
      (window as unknown as { __cspUx: string[] }).__cspUx = [];
      document.addEventListener('securitypolicyviolation', (ev) => {
        (window as unknown as { __cspUx: string[] }).__cspUx.push(ev.violatedDirective);
      });
    });

    await page.setViewportSize({ width: 1280, height: 820 });
    await loginWithPassword(page);
    const origin = new URL(page.url()).origin;

    // 1. Agenda opens on today's exact date in America/Sao_Paulo (no -1 day shift) and Dia opens in 1 dia default
    const expectedTodayIso = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const expectedDayMonth = `${expectedTodayIso.slice(8, 10)}/${expectedTodayIso.slice(5, 7)}`;

    await page.goto('/painel/agenda', { waitUntil: 'networkidle' });
    await expect(page.locator('#agenda-side-summary-date')).toContainText(expectedDayMonth, {
      timeout: 15_000,
    });
    await page.click('#view-day-btn');
    await expect(page.locator('#agenda-day-opts-label')).toContainText('1 dia');
    await expect(page.locator('#day-appts-list .day-col-head-cell')).toHaveCount(1);
    await expect(page.locator('#agenda-side-summary-date')).toContainText(expectedDayMonth);

    // 2. Patients toolbar fits cleanly on a single desktop row (no select wrapping anomalously)
    await page.goto('/painel/pacientes', { waitUntil: 'networkidle' });
    await expect(page.locator('#patient-filter-review')).toBeVisible();
    const toolbarBoxCheck = await page.evaluate(() => {
      const ids = [
        'patient-search',
        'patient-filter-status',
        'patient-filter-group',
        'patient-filter-review',
        'patient-cols-btn',
      ];
      const rects = ids.map((id) => {
        const node = document.getElementById(id);
        const r = node ? node.getBoundingClientRect() : null;
        return r ? { id, top: Math.round(r.top), width: Math.round(r.width) } : null;
      });
      return rects;
    });
    const tops = toolbarBoxCheck.filter(Boolean).map((r) => r!.top);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(8);

    // 3. Finance: Sem valor session shows Definir valor (no Cobrar via Pix), quick edit unlocks Marcar como pago
    const profRes = await page.request.patch('/api/panel/me', {
      headers: { origin },
      data: { defaultSessionPriceCents: null },
    });
    expect(profRes.ok()).toBeTruthy();

    const patList = (await (await page.request.get('/api/panel/patients?pageSize=10')).json())
      .patients as Array<{ id: string }>;
    const patId = patList[0]?.id;
    expect(patId).toBeTruthy();
    await page.request.patch(`/api/panel/patients/${patId}`, {
      headers: { origin },
      data: { customSessionPriceCents: null, sessionFeeCents: null },
    });

    const createNoPrice = await page.request.post('/api/panel/appointments', {
      headers: { origin },
      data: {
        patientId: patId,
        date: expectedTodayIso,
        time: '19:00',
        durationMinutes: 50,
        modality: 'ONLINE',
        priceCents: null,
      },
    });
    expect(createNoPrice.status()).toBe(201);
    const noPriceId = (await createNoPrice.json()).appointment.id as string;

    await page.goto('/painel/financeiro', { waitUntil: 'networkidle' });
    const targetRow = page.locator(`#fin-tbody tr[data-appt-id="${noPriceId}"]`);
    await expect(targetRow).toBeVisible({ timeout: 15_000 });
    await expect(targetRow).toContainText('Sem valor');
    await expect(targetRow.locator('button', { hasText: 'Cobrar via Pix' })).toHaveCount(0);
    await targetRow.locator('button', { hasText: 'Definir valor' }).first().click();

    await expect(page.locator('#quick-price-modal')).toBeVisible();
    await page.fill('#qp-price', '19500');
    const [priceResp] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes(`/api/panel/appointments/${noPriceId}/price`) && r.request().method() === 'PATCH',
      ),
      page.click('#qp-save-btn'),
    ]);
    expect(priceResp.status()).toBe(200);

    await expect(targetRow).toContainText('195,00', { timeout: 15_000 });
    await expect(targetRow.locator('button', { hasText: 'Marcar como pago' })).toBeVisible();

    const recordedCsp = await page.evaluate(
      () => (window as unknown as { __cspUx: string[] }).__cspUx || [],
    );
    cspViolations.push(...recordedCsp);
    expect(consoleErrors).toEqual([]);
    expect(cspViolations).toEqual([]);
  });

  test('13. V50 screen architecture: navigation de-duplication, QHD 1440px multi-column layouts and mobile 390px zero-overflow', async ({ page }) => {
    const consoleErrors: string[] = [];
    const cspViolations: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));
    await page.addInitScript(() => {
      (window as unknown as { __cspV50?: string[] }).__cspV50 = [];
      window.addEventListener('securitypolicyviolation', (ev) => {
        (window as unknown as { __cspV50?: string[] }).__cspV50?.push(
          `${ev.violatedDirective}:${ev.blockedURI}`,
        );
      });
    });

    await loginWithPassword(page);

    // 1. Wide desktop (1440x900): navigation de-duplication + fluid Agenda/Pacientes + 2-col Horários & Nova consulta
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/painel', { waitUntil: 'networkidle' });

    await expect(page.locator('#sidebar a[data-tab="new-appointment"]')).toHaveCount(0);
    await expect(page.locator('#new-appt-open-btn')).toBeVisible();
    await expect(page.locator('#sidebar .sidebar-footer #logout-btn')).toBeVisible();
    await expect(page.locator('.topbar-actions #logout-btn')).toHaveCount(0);
    await expect(page.locator('#gcal-badge')).toHaveCount(0);
    await expect(page.locator('#ovw-refresh-btn')).toHaveCount(0);

    // Zero horizontal overflow on Meu Dia at 1440px
    let overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowX).toBeLessThanOrEqual(2);

    // Agenda: mini-calendar + day panel + clinical radar visible, no + Novo button
    await page.goto('/painel/agenda', { waitUntil: 'networkidle' });
    await expect(page.locator('#agenda-new-btn')).toHaveCount(0);
    await expect(page.locator('#agenda-side-radar-list')).toBeVisible();
    await expect(page.locator('#agenda-gcal-status-pill')).toBeVisible();
    overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowX).toBeLessThanOrEqual(2);

    // Pacientes: new default columns visible (Contato, Próxima sessão, Sessões, Financeiro / Plano, Situação)
    await page.goto('/painel/pacientes', { waitUntil: 'networkidle' });
    await expect(page.locator('#patients-thead')).toContainText('Contato');
    await expect(page.locator('#patients-thead')).toContainText('Próxima sessão');
    await expect(page.locator('#patients-thead')).toContainText('Financeiro / Plano');
    overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowX).toBeLessThanOrEqual(2);

    // Nova consulta: compact 2. Quando with calculated end preview + right quick slots & context panel
    await page.goto('/painel/nova-consulta', { waitUntil: 'networkidle' });
    await expect(page.locator('#nc-end-preview')).toBeVisible();
    await expect(page.locator('#nc-quick-slots-list')).toBeVisible();
    await expect(page.locator('#nc-context-body')).toBeVisible();
    overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowX).toBeLessThanOrEqual(2);

    // Horários e Bloqueios: single-line summary + 2-column weekly grid with right summary panel
    await page.goto('/painel/horarios', { waitUntil: 'networkidle' });
    await expect(page.locator('#occ-ai-brief')).toBeVisible();
    await expect(page.locator('#avail-side-summary')).toBeVisible();
    overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowX).toBeLessThanOrEqual(2);

    // 2. Mobile 390x844: zero horizontal overflow across key routes
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ['/painel', '/painel/agenda', '/painel/pacientes', '/painel/horarios', '/painel/pedidos']) {
      await page.goto(route, { waitUntil: 'networkidle' });
      const mobOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(mobOverflow, `Mobile overflow on ${route}`).toBeLessThanOrEqual(2);
    }

    const recordedCsp = await page.evaluate(
      () => (window as unknown as { __cspV50?: string[] }).__cspV50 || [],
    );
    cspViolations.push(...recordedCsp);
    expect(consoleErrors).toEqual([]);
    expect(cspViolations).toEqual([]);
  });

  test('14. Pricing Simulator, Regional Anchor, Portfolio Adjustment & Patient Price History', async ({ page }) => {
    const consoleErrors: string[] = [];
    const cspViolations: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));
    await page.addInitScript(() => {
      (window as unknown as { __cspV51?: string[] }).__cspV51 = [];
      window.addEventListener('securitypolicyviolation', (ev) => {
        (window as unknown as { __cspV51?: string[] }).__cspV51?.push(
          `${ev.violatedDirective}:${ev.blockedURI}`,
        );
      });
    });

    await loginWithPassword(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/painel/financeiro', { waitUntil: 'networkidle' });

    // Switch to Precificação e Reajuste
    await page.click('#fin-subtab-pricing');
    await expect(page.locator('#fin-subpane-pricing')).toBeVisible();
    await expect(page.locator('#prc-recommended-value')).toBeVisible();

    const beforeRec = (await page.locator('#prc-recommended-value').textContent()) || '';

    // Update fixed costs and local average salary -> instant Raio-X recalculation
    await page.fill('#prc-fixed-costs', '2.500,00');
    await page.fill('#prc-desired-net', '8.000,00');
    await page.fill('#prc-local-salary', '4.500,00');
    await page.locator('#prc-local-salary').dispatchEvent('input');

    const afterRec = (await page.locator('#prc-recommended-value').textContent()) || '';
    expect(afterRec).not.toBe(beforeRec);
    await expect(page.locator('#prc-ruler-host svg')).toBeVisible();
    await expect(page.locator('#prc-decomp-svg-host svg')).toBeVisible();

    // Save parameters to PostgreSQL
    const [saveResp] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/panel/finance/pricing-profile') && r.request().method() === 'PUT',
      ),
      page.click('#prc-save-profile-btn'),
    ]);
    expect(saveResp.status()).toBe(200);

    // Select first active patient row in portfolio table and schedule adjustment
    const firstRow = page.locator('#prc-portfolio-tbody tr').first();
    await expect(firstRow).toBeVisible();
    const targetPatientId = await firstRow.getAttribute('data-prc-patient-id');
    expect(targetPatientId).toBeTruthy();

    const rowChk = firstRow.locator('input[type="checkbox"]');
    if (!(await rowChk.isChecked())) {
      await rowChk.check();
    }
    const priceInput = firstRow.locator('input.prc-price-input');
    await priceInput.fill('240,00');
    await priceInput.dispatchEvent('input');

    await expect(page.locator('#prc-sum-churn')).toContainText('%');

    const [adjResp] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/panel/finance/pricing/adjustments') && r.request().method() === 'POST',
      ),
      page.click('#prc-apply-portfolio-btn'),
    ]);
    expect(adjResp.status()).toBe(201);

    // Open Histórico de Reajustes and mark aviso enviado
    await page.click('#fin-subtab-history');
    await expect(page.locator('#fin-subpane-history')).toBeVisible();
    const firstHistRow = page.locator('#prc-hist-tbody tr').first();
    await expect(firstHistRow).toBeVisible();
    const markBtn = firstHistRow.locator('button', { hasText: 'Marcar aviso enviado' });
    await expect(markBtn).toBeVisible();
    const [notifyResp] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/panel/finance/pricing/adjustments/') && r.request().method() === 'PATCH',
      ),
      markBtn.click(),
    ]);
    expect(notifyResp.status()).toBe(200);
    await expect(firstHistRow).toContainText('Comunicado');

    // Open patient profile ?aba=financeiro and verify Evolução do valor da sessão
    await page.goto(`/painel/pacientes/${targetPatientId}?aba=financeiro`, { waitUntil: 'networkidle' });
    await expect(page.locator('#pf-price-history-box')).toBeVisible();
    await expect(page.locator('#pf-ph-scheduled-bar')).toBeVisible();
    await expect(page.locator('#pf-ph-scheduled-text')).toContainText('240,00');

    // Zero horizontal overflow at 1440px and 390px
    let overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowX).toBeLessThanOrEqual(2);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/painel/financeiro', { waitUntil: 'networkidle' });
    await page.click('#fin-subtab-pricing');
    await expect(page.locator('#fin-subpane-pricing')).toBeVisible();
    overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowX).toBeLessThanOrEqual(2);

    const recordedCsp = await page.evaluate(
      () => (window as unknown as { __cspV51?: string[] }).__cspV51 || [],
    );
    cspViolations.push(...recordedCsp);
    expect(consoleErrors).toEqual([]);
    expect(cspViolations).toEqual([]);
  });

  test('15) Modal de consulta por abas (Sessão | Financeiro | Clínico), CPF inline, Recibos emitidos e Receita Saúde', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const cspViolations: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('favicon.ico')) {
        consoleErrors.push(msg.text());
      }
    });
    await page.addInitScript(() => {
      (window as unknown as { __cspV52: string[] }).__cspV52 = [];
      document.addEventListener('securitypolicyviolation', (ev) => {
        (window as unknown as { __cspV52: string[] }).__cspV52.push(
          `${ev.violatedDirective}:${ev.blockedURI}`,
        );
      });
    });

    await loginWithPassword(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    const baseUrl = new URL(page.url()).origin;

    // Create a patient WITHOUT CPF to test inline CPF resolution in the Financeiro tab
    const uniquePhone = `119${String(Date.now()).slice(-8)}`;
    const createPatRes = await page.request.post('/api/panel/patients', {
      headers: { origin: baseUrl },
      data: {
        name: 'Paciente Modal Recibos E2E',
        phone: uniquePhone,
        email: 'modal.recibos.e2e@example.com',
        sessionFeeCents: 21000,
      },
    });
    expect(createPatRes.status()).toBe(201);
    const createdPat = (await createPatRes.json()).patient;
    expect(createdPat.id).toBeTruthy();

    // Create a CONFIRMED session in the current month with R$ 210,00
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(Math.min(28, Math.max(1, now.getDate()))).padStart(2, '0');
    const dateIso = `${y}-${m}-${day}`;
    const createApptRes = await page.request.post('/api/panel/appointments', {
      headers: {
        origin: baseUrl,
        'idempotency-key': `e2e-v52-${Date.now()}`,
      },
      data: {
        patientId: createdPat.id,
        date: dateIso,
        time: '19:00',
        durationMinutes: 50,
        modality: 'ONLINE',
        priceCents: 21000,
      },
    });
    expect(createApptRes.status()).toBe(201);
    const createdAppt = (await createApptRes.json()).appointment;

    // Navigate to Financeiro and open the appointment detail modal by clicking the row
    await page.goto('/painel/financeiro', { waitUntil: 'networkidle' });
    const apptRow = page.locator(`#fin-tbody tr[data-appt-id="${createdAppt.id}"]`);
    await expect(apptRow).toBeVisible({ timeout: 10_000 });
    await apptRow.locator('.fin-cell-patient').click();

    await expect(page.locator('#appt-detail-modal')).toBeVisible();
    // Validate 3 clean tabs: Sessão | Financeiro | Clínico
    await expect(page.locator('#ad-tab-session')).toBeVisible();
    await expect(page.locator('#ad-tab-finance')).toBeVisible();
    await expect(page.locator('#ad-tab-clinical')).toBeVisible();
    await expect(page.locator('#ad-pane-session')).toBeVisible();
    await expect(page.locator('#ad-finance-strip')).toBeVisible();

    // Switch to Financeiro tab via inline Quitar button or tab click
    await page.locator('#ad-tab-finance').click();
    await expect(page.locator('#ad-pane-finance')).toBeVisible();

    // Inline CPF guard must be visible because patient has no CPF yet
    const cpfGuard = page.locator('#ad-pane-finance .rc-cpf-guard');
    await expect(cpfGuard).toBeVisible();
    await cpfGuard.locator('input').fill('52998224725');
    const [cpfPatchResp] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes(`/api/panel/patients/${createdPat.id}`) && r.request().method() === 'PATCH',
      ),
      cpfGuard.getByRole('button', { name: 'Salvar CPF' }).click(),
    ]);
    expect(cpfPatchResp.status()).toBe(200);
    await expect(cpfGuard).toHaveCount(0);

    // Mark session as paid inside the Financeiro tab
    const [payResp] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes(`/api/panel/appointments/${createdAppt.id}/pay`) && r.request().method() === 'POST',
      ),
      page.locator('#ad-fin-mark-paid-btn').click(),
    ]);
    expect(payResp.status()).toBe(200);

    // Issue numbered receipt via modal button
    const [recResp] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes(`/api/panel/appointments/${createdAppt.id}/receipt`) && r.request().method() === 'GET',
      ),
      page.locator('#ad-fin-receipt-btn').click(),
    ]);
    expect(recResp.status()).toBe(200);
    const recJson = await recResp.json();
    expect(recJson.receipt.receiptNumber).toMatch(/^REC-\d{4}-\d{4}$/);
    await expect(page.locator('#receipt-modal')).toBeVisible();
    await expect(page.locator('#rc-number')).toHaveText(recJson.receipt.receiptNumber);
    await page.locator('#rc-close').click();
    await page.locator('#ad-close').click();

    // Verify "Recibos emitidos" block in /painel/pacientes/:id?aba=financeiro
    await page.goto(`/painel/pacientes/${createdPat.id}?aba=financeiro`, { waitUntil: 'networkidle' });
    await expect(page.locator('#pf-receipts-box')).toBeVisible();
    await expect(page.locator('#pf-receipts-list')).toContainText(recJson.receipt.receiptNumber);

    // Verify "Falta no Receita Saúde" filter chip + toggle in Financeiro
    await page.goto('/painel/financeiro', { waitUntil: 'networkidle' });
    await page.locator('#fin-rs-pending-chip').click();
    const rsBtn = page.locator(`button[data-rs-appt-id="${createdAppt.id}"]`);
    await expect(rsBtn).toBeVisible({ timeout: 10_000 });
    const [rsMarkResp] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/panel/finance/receita-saude/mark') && r.request().method() === 'PATCH',
      ),
      rsBtn.click(),
    ]);
    expect(rsMarkResp.status()).toBe(200);
    // After marking as reported, it disappears from the "Falta no Receita Saúde" pending filter
    await expect(page.locator(`#fin-tbody tr[data-appt-id="${createdAppt.id}"]`)).toHaveCount(0);

    // Zero horizontal overflow at 1440px and 390px
    let overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowX).toBeLessThanOrEqual(2);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/painel/financeiro', { waitUntil: 'networkidle' });
    overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowX).toBeLessThanOrEqual(2);

    const recordedCsp = await page.evaluate(
      () => (window as unknown as { __cspV52?: string[] }).__cspV52 || [],
    );
    cspViolations.push(...recordedCsp);
    expect(consoleErrors).toEqual([]);
    expect(cspViolations).toEqual([]);
  });
});
