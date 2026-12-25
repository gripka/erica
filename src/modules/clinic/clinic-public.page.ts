import { PublicSiteConfig } from '../../config/public-url';
import {
  VERNAPSI_APP_HEAD_ASSETS,
  VERNAPSI_APP_TOKENS,
  renderSocialMetaTags,
} from '../legal/brand-theme';
import { formatBrPhone } from '../letterhead/letterhead.service';
import { renderProfessionalAvatarMarkup } from '../profile/professional-identity';
import { buildClinicBookingDescription } from '../public-booking/booking-og-image';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSafeUrl(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      return null;
    }
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
    try {
      const parsed = new URL(`https://${trimmed}`);
      return parsed.toString();
    } catch {
      return null;
    }
  }
  return null;
}

export interface PublicClinicSlotPreview {
  date: string;
  dateShort: string;
  time: string;
  modalityHint: 'IN_PERSON' | 'ONLINE' | 'BOTH';
}

export interface PublicClinicProfessionalCard {
  slug: string;
  displayName: string;
  crp: string | null;
  headline: string | null;
  bio: string | null;
  avatarUrl: string | null;
  initials: string;
  sessionDurationMinutes: number;
  offersOnline: boolean;
  offersInPerson: boolean;
  nextSlots: PublicClinicSlotPreview[];
}

export interface PublicClinicPageData {
  slug: string;
  name: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  logoUrl: string | null;
  ogVersion?: string;
  professionals: PublicClinicProfessionalCard[];
}

export function renderClinicPublicPage(options: {
  clinic: PublicClinicPageData;
  site?: PublicSiteConfig;
}): string {
  const { clinic } = options;
  const safeName = escapeHtml(clinic.name);
  const formattedPhone = clinic.phone ? formatBrPhone(clinic.phone) : '';
  const safeWebsite = sanitizeSafeUrl(clinic.website);
  const hasAnyOnline = clinic.professionals.some((p) => p.offersOnline);
  const hasAnyInPerson = clinic.professionals.some((p) => p.offersInPerson);
  const showModalityFilter = hasAnyOnline && hasAnyInPerson;

  const encodedClinicSlug = encodeURIComponent(clinic.slug);
  const clinicOgImagePath = clinic.ogVersion
    ? `/agendar/clinica/${encodedClinicSlug}/og-image.png?v=${encodeURIComponent(clinic.ogVersion)}`
    : `/agendar/clinica/${encodedClinicSlug}/og-image.png`;
  const metaTags = renderSocialMetaTags({
    title: `${clinic.name} — Agendamento`,
    description: buildClinicBookingDescription({
      name: clinic.name,
      description: clinic.description,
    }),
    siteName: clinic.name,
    path: `/agendar/clinica/${encodedClinicSlug}`,
    imagePath: clinicOgImagePath,
    imageAlt: `Agendamento em ${clinic.name}`,
    site: options.site,
    robots: 'noindex',
  });

  const infoParts: string[] = [];
  if (clinic.address) {
    infoParts.push(
      `<span class="cp-meta-item"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg><span>${escapeHtml(clinic.address)}</span></span>`,
    );
  }
  if (formattedPhone) {
    infoParts.push(
      `<span class="cp-meta-item"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg><span>${escapeHtml(formattedPhone)}</span></span>`,
    );
  }
  if (safeWebsite) {
    const cleanHost = safeWebsite.replace(/^https?:\/\//i, '').replace(/\/$/, '');
    infoParts.push(
      `<a class="cp-meta-item cp-meta-link" href="${escapeHtml(safeWebsite)}" target="_blank" rel="noopener noreferrer"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg><span>${escapeHtml(cleanHost)}</span></a>`,
    );
  }

  const cardsHtml =
    clinic.professionals.length === 0
      ? `<div class="cp-empty"><p>Nenhum profissional com agenda aberta no momento.</p></div>`
      : clinic.professionals
          .map((prof) => {
            const avatarMarkup = renderProfessionalAvatarMarkup({
              displayName: prof.displayName,
              avatarUrl: prof.avatarUrl,
              initials: prof.initials,
              sizePx: 60,
              imgClass: 'cp-avatar-img',
              initialsClass: 'cp-avatar-initials',
            });
            const badges: string[] = [];
            if (prof.offersInPerson) {
              badges.push('<span class="cp-pill">Presencial</span>');
            }
            if (prof.offersOnline) {
              badges.push('<span class="cp-pill">Online</span>');
            }
            if (prof.sessionDurationMinutes > 0) {
              badges.push(
                `<span class="cp-pill cp-pill-muted">${prof.sessionDurationMinutes} min</span>`,
              );
            }
            const slotsHtml =
              prof.nextSlots.length > 0
                ? `<div class="cp-slots" aria-label="Próximos horários disponíveis">
                    <span class="cp-slots-label">Próximos horários</span>
                    <div class="cp-slots-row">
                      ${prof.nextSlots
                        .slice(0, 4)
                        .map((s) => {
                          const dataMod =
                            s.modalityHint === 'BOTH'
                              ? 'both'
                              : s.modalityHint === 'IN_PERSON'
                                ? 'in_person'
                                : 'online';
                          const href = `/agendar/${encodeURIComponent(prof.slug)}?date=${encodeURIComponent(s.date)}`;
                          return `<a class="cp-slot-chip" data-slot-modality="${dataMod}" href="${escapeHtml(href)}"><span>${escapeHtml(s.dateShort)}</span><strong>${escapeHtml(s.time)}</strong></a>`;
                        })
                        .join('')}
                    </div>
                  </div>`
                : `<p class="cp-no-slots">Consulte a agenda para ver próximas datas disponíveis.</p>`;

            const bookHref = `/agendar/${encodeURIComponent(prof.slug)}`;
            return `<article class="cp-card" data-online="${prof.offersOnline ? '1' : '0'}" data-in-person="${prof.offersInPerson ? '1' : '0'}">
              <div class="cp-card-head">
                <div class="cp-avatar">${avatarMarkup}</div>
                <div class="cp-card-ident">
                  <h2>${escapeHtml(prof.displayName)}</h2>
                  ${prof.crp ? `<p class="cp-crp">${escapeHtml(prof.crp)}</p>` : ''}
                  ${prof.headline ? `<p class="cp-headline">${escapeHtml(prof.headline)}</p>` : ''}
                </div>
              </div>
              ${prof.bio ? `<p class="cp-bio">${escapeHtml(prof.bio)}</p>` : ''}
              <div class="cp-badges">${badges.join('')}</div>
              ${slotsHtml}
              <div class="cp-card-foot">
                <a class="cp-cta" href="${escapeHtml(bookHref)}" data-base-href="${escapeHtml(bookHref)}">Ver agenda e agendar</a>
              </div>
            </article>`;
          })
          .join('\n');

  const filterHtml = showModalityFilter
    ? `<div class="cp-filter-bar" role="group" aria-label="Filtrar por modalidade">
        <button type="button" class="cp-filter-btn active" data-filter="all" aria-pressed="true">Todos</button>
        <button type="button" class="cp-filter-btn" data-filter="in_person" aria-pressed="false">Presencial</button>
        <button type="button" class="cp-filter-btn" data-filter="online" aria-pressed="false">Online</button>
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${safeName} · Agendamento</title>${metaTags}
  ${VERNAPSI_APP_HEAD_ASSETS}
  <style>
    :root {
${VERNAPSI_APP_TOKENS}
      --hairline: rgba(19, 74, 49, 0.12);
      --hairline-soft: rgba(19, 74, 49, 0.08);
    }
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100svh;
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-sans);
      font-variant-numeric: tabular-nums;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    .cp-shell {
      width: 100%;
      max-width: 1040px;
      margin: 0 auto;
      padding: clamp(24px, 4vw, 48px) clamp(16px, 3vw, 28px) 64px;
    }
    .cp-header {
      background: #ffffff;
      border: 1px solid var(--hairline);
      border-radius: 18px;
      padding: clamp(22px, 3.5vw, 34px);
      display: flex;
      gap: 20px;
      align-items: flex-start;
      box-shadow: 0 2px 6px rgba(19, 74, 49, 0.03), 0 18px 36px -24px rgba(19, 74, 49, 0.12);
    }
    .cp-logo-box {
      flex-shrink: 0;
      max-width: 160px;
      max-height: 76px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 6px 10px;
      border-radius: 12px;
      background: #f8f7f3;
      border: 1px solid var(--hairline-soft);
    }
    .cp-logo-img {
      display: block;
      max-width: 140px;
      max-height: 62px;
      width: auto;
      height: auto;
      object-fit: contain;
    }
    .cp-header-body {
      min-width: 0;
      flex: 1;
    }
    .cp-eyebrow {
      display: inline-block;
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.02em;
      color: var(--primary);
      background: rgba(19, 74, 49, 0.075);
      padding: 3px 10px;
      border-radius: 999px;
      margin-bottom: 10px;
    }
    h1 {
      margin: 0;
      font-size: clamp(1.5rem, 3vw, 2rem);
      line-height: 1.18;
      letter-spacing: -0.025em;
      color: #112a1f;
    }
    .cp-desc {
      margin: 10px 0 0;
      color: var(--muted);
      font-size: 0.96rem;
      max-width: 68ch;
      white-space: pre-line;
    }
    .cp-meta-row {
      margin-top: 14px;
      display: flex;
      flex-wrap: wrap;
      gap: 10px 18px;
    }
    .cp-meta-item {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.85rem;
      color: #365044;
      text-decoration: none;
    }
    .cp-meta-link:hover {
      color: var(--primary);
      text-decoration: underline;
    }
    .cp-toolbar {
      margin: 28px 0 18px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .cp-section-title {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 650;
      color: #112a1f;
      letter-spacing: -0.015em;
    }
    .cp-filter-bar {
      display: inline-flex;
      padding: 3px;
      border-radius: 10px;
      background: rgba(19, 74, 49, 0.06);
      border: 1px solid var(--hairline-soft);
      gap: 2px;
    }
    .cp-filter-btn {
      min-height: 36px;
      padding: 6px 14px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: #365044;
      font-family: inherit;
      font-size: 0.86rem;
      font-weight: 550;
      cursor: pointer;
      transition: background-color 140ms ease, color 140ms ease;
    }
    .cp-filter-btn.active {
      background: #134a31;
      color: #ffffff;
      font-weight: 600;
    }
    .cp-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 310px), 1fr));
      gap: 18px;
    }
    .cp-card {
      background: #ffffff;
      border: 1px solid var(--hairline);
      border-radius: 16px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
      transition: border-color 160ms ease, box-shadow 160ms ease;
    }
    @media (hover: hover) and (pointer: fine) {
      .cp-card:hover {
        border-color: rgba(19, 74, 49, 0.28);
        box-shadow: 0 10px 26px -18px rgba(19, 74, 49, 0.22);
      }
    }
    .cp-card-head {
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
    }
    .cp-avatar {
      width: 60px;
      height: 60px;
      border-radius: 999px;
      flex-shrink: 0;
      overflow: hidden;
      border: 1px solid var(--hairline);
      background: #e6efe9;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .cp-avatar-img {
      width: 60px;
      height: 60px;
      object-fit: cover;
      display: block;
    }
    .cp-avatar-initials {
      font-size: 1.05rem;
      font-weight: 700;
      color: #134a31;
      letter-spacing: 0.02em;
    }
    .cp-card-ident {
      min-width: 0;
      flex: 1;
    }
    .cp-card-ident h2 {
      margin: 0;
      font-size: 1.06rem;
      line-height: 1.25;
      color: #112a1f;
      overflow-wrap: anywhere;
    }
    .cp-crp {
      margin: 2px 0 0;
      font-size: 0.8rem;
      color: var(--primary);
      font-weight: 600;
    }
    .cp-headline {
      margin: 3px 0 0;
      font-size: 0.84rem;
      color: var(--muted);
    }
    .cp-bio {
      margin: 0;
      font-size: 0.88rem;
      color: #365044;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .cp-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .cp-pill {
      display: inline-flex;
      align-items: center;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(19, 74, 49, 0.07);
      color: #134a31;
      font-size: 0.76rem;
      font-weight: 600;
    }
    .cp-pill-muted {
      background: rgba(75, 99, 87, 0.09);
      color: #4b6357;
    }
    .cp-slots {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-top: 4px;
    }
    .cp-slots-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--muted);
    }
    .cp-slots-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .cp-slot-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-height: 32px;
      padding: 4px 10px;
      border-radius: 8px;
      background: #f3f8f5;
      border: 1px solid rgba(19, 74, 49, 0.14);
      color: #134a31;
      text-decoration: none;
      font-size: 0.78rem;
      transition: background-color 140ms ease, border-color 140ms ease;
    }
    .cp-slot-chip span {
      color: #4b6357;
    }
    .cp-slot-chip:hover {
      background: #e6efe9;
      border-color: rgba(19, 74, 49, 0.32);
    }
    .cp-no-slots {
      margin: 2px 0 0;
      font-size: 0.82rem;
      color: var(--muted);
    }
    .cp-card-foot {
      margin-top: auto;
      padding-top: 6px;
    }
    .cp-cta {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 44px;
      padding: 10px 16px;
      border-radius: 10px;
      background: #134a31;
      color: #ffffff;
      font-weight: 600;
      font-size: 0.92rem;
      text-decoration: none;
      transition: background-color 140ms ease, transform 120ms ease;
    }
    .cp-cta:hover { background: var(--primary-hover); }
    .cp-cta:active { transform: scale(0.985); }
    .cp-empty {
      background: #ffffff;
      border: 1px solid var(--hairline);
      border-radius: 14px;
      padding: 28px;
      text-align: center;
      color: var(--muted);
    }
    .cp-footer {
      margin-top: 44px;
      text-align: center;
      font-size: 0.8rem;
      color: var(--muted);
    }
    .cp-footer a {
      color: var(--primary);
      text-decoration: none;
      font-weight: 600;
    }
    .hidden { display: none !important; }
    @media (max-width: 640px) {
      .cp-header { flex-direction: column; gap: 14px; }
      .cp-toolbar { align-items: stretch; flex-direction: column; }
      .cp-filter-bar { width: 100%; }
      .cp-filter-btn { flex: 1; }
    }
    @media (prefers-reduced-motion: reduce) {
      .cp-card, .cp-cta, .cp-slot-chip, .cp-filter-btn { transition: none; }
    }
  </style>
</head>
<body>
  <main class="cp-shell">
    <header class="cp-header">
      ${clinic.logoUrl ? `<div class="cp-logo-box"><img class="cp-logo-img" src="${escapeHtml(clinic.logoUrl)}" alt="Logo ${safeName}" decoding="async" /></div>` : ''}
      <div class="cp-header-body">
        <span class="cp-eyebrow">Agendamento online</span>
        <h1>${safeName}</h1>
        ${clinic.description ? `<p class="cp-desc">${escapeHtml(clinic.description)}</p>` : ''}
        ${infoParts.length > 0 ? `<div class="cp-meta-row">${infoParts.join('')}</div>` : ''}
      </div>
    </header>

    <section aria-labelledby="cp-team-title">
      <div class="cp-toolbar">
        <h2 id="cp-team-title" class="cp-section-title">Profissionais disponíveis</h2>
        ${filterHtml}
      </div>
      <div id="cp-grid" class="cp-grid">
        ${cardsHtml}
      </div>
      <div id="cp-filter-empty" class="cp-empty hidden">
        <p>Nenhum profissional atende na modalidade selecionada.</p>
      </div>
    </section>

    <footer class="cp-footer">
      Agendamento reservado e seguro via <a href="/">VernaPsi</a>
    </footer>
  </main>
  <script>
    (function () {
      var buttons = Array.prototype.slice.call(document.querySelectorAll('.cp-filter-btn'));
      var cards = Array.prototype.slice.call(document.querySelectorAll('.cp-card'));
      var emptyEl = document.getElementById('cp-filter-empty');
      if (!buttons.length || !cards.length) return;

      buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var filter = btn.getAttribute('data-filter') || 'all';
          buttons.forEach(function (b) {
            var active = b === btn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          var visibleCount = 0;
          cards.forEach(function (card) {
            var hasOnline = card.getAttribute('data-online') === '1';
            var hasInPerson = card.getAttribute('data-in-person') === '1';
            var show =
              filter === 'all' ||
              (filter === 'online' && hasOnline) ||
              (filter === 'in_person' && hasInPerson);
            card.classList.toggle('hidden', !show);
            if (show) visibleCount += 1;

            var cta = card.querySelector('.cp-cta');
            if (cta) {
              var base = cta.getAttribute('data-base-href') || cta.getAttribute('href') || '';
              if (filter === 'online') {
                cta.setAttribute('href', base + '?modality=ONLINE');
              } else if (filter === 'in_person') {
                cta.setAttribute('href', base + '?modality=IN_PERSON');
              } else {
                cta.setAttribute('href', base);
              }
            }

            var chips = card.querySelectorAll('.cp-slot-chip');
            chips.forEach(function (chip) {
              var sm = chip.getAttribute('data-slot-modality') || 'both';
              var showChip =
                filter === 'all' ||
                sm === 'both' ||
                sm === filter;
              chip.classList.toggle('hidden', !showChip);
            });
          });
          if (emptyEl) {
            emptyEl.classList.toggle('hidden', visibleCount > 0);
          }
        });
      });
    })();
  </script>
</body>
</html>`;
}
