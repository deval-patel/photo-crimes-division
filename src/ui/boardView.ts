import { CASES } from '../content/cases';
import { getNextRank, getRankForCleared } from '../content/ranks';
import { getClearedCount, isGraduated, loadState, resetProgress } from '../state';
import { navigate } from '../router';
import { haptic } from '../tools/sound';
import { escapeHtml, showToast } from './shell';

export function renderBoardView(container: HTMLElement): () => void {
  const state = loadState();
  const clearedCount = getClearedCount(state);
  const rank = getRankForCleared(clearedCount);
  const nextRank = getNextRank(clearedCount);
  const graduated = isGraduated(state);
  const nextCase = CASES.find((c) => !state.cases[c.id]?.cleared) ?? null;
  const pct = Math.round((clearedCount / CASES.length) * 100);
  const baseUrl = import.meta.env.BASE_URL;

  const cardsHtml = CASES.map((c, idx) => {
    const rec = state.cases[c.id];
    const isCleared = Boolean(rec?.cleared);
    const isNext = !isCleared && nextCase?.id === c.id;
    const tiltClass = idx % 2 === 0 ? 'case-item--left' : 'case-item--right';
    const modClasses = [
      'case-item',
      tiltClass,
      isCleared ? 'case-item--cleared' : '',
      isNext ? 'case-item--next' : '',
      c.isSignatureCrime ? 'case-item--signature' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const tabClass = isCleared
      ? 'folder-tab folder-tab--green'
      : c.isSignatureCrime
        ? 'folder-tab folder-tab--crimson'
        : isNext
          ? 'folder-tab folder-tab--amber'
          : 'folder-tab';

    const tabLabel = isCleared
      ? `${c.caseCode} • OK`
      : isNext
        ? `${c.caseCode} • NEXT`
        : c.caseCode;

    const pinClass = isCleared ? 'pushpin pushpin--green' : c.isSignatureCrime ? 'pushpin' : 'pushpin pushpin--brass';
    const thumbSrc = rec?.thumbDataUrl || (isCleared ? `${baseUrl}${c.evidenceGoodImg}` : null);

    return `
      <button
        type="button"
        id="case-folder-${c.id}"
        class="${modClasses}"
        data-case-id="${c.id}"
        aria-label="Open ${escapeHtml(c.caseCode)}: ${escapeHtml(c.title)}${c.isSignatureCrime ? ', signature offense' : ''}${isCleared ? ', acquitted' : ''}"
      >
        <span class="${pinClass}" data-pin-for="${c.id}" style="top:25px;left:50%;transform:translateX(-50%);" aria-hidden="true"></span>
        <span class="${tabClass}">${escapeHtml(tabLabel)}</span>
        <span class="manila-surface case-card">
          ${c.isSignatureCrime ? `<span class="sig-tag">★ Signature Offense</span>` : ''}
          <span class="case-card__title">${escapeHtml(c.title)}</span>
          <span class="case-card__charge">${escapeHtml(c.charge)}</span>
          ${
            isCleared
              ? `<span class="stamp stamp--acquitted case-card__mini-stamp" aria-hidden="true">Acquitted</span>`
              : ''
          }
          <span class="case-card__thumb">
            ${
              thumbSrc
                ? `<img src="${escapeHtml(thumbSrc)}" alt="" loading="lazy" />`
                : ''
            }
            <span class="case-card__status ${isCleared ? 'case-card__status--cleared' : isNext ? 'case-card__status--next' : ''}">
              ${
                isCleared
                  ? `Best ${rec?.bestScore ?? 0}/100`
                  : isNext
                    ? 'Active File'
                    : rec?.attempts
                      ? `Tried ${rec.attempts}× (${rec.bestScore})`
                      : 'Open File'
              }
            </span>
          </span>
        </span>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <section class="manila-surface id-strip" aria-label="Defendant precinct ID">
      <button type="button" id="btn-retake-mugshot" class="id-strip__photo" aria-label="Retake booking mugshot">
        ${
          state.mugshotDataUrl
            ? `<img src="${escapeHtml(state.mugshotDataUrl)}" alt="${escapeHtml(state.defendantName)} booking mugshot" />`
            : `<span class="id-strip__placeholder">TAP TO<br/>BOOK</span>`
        }
      </button>
      <div class="id-strip__info">
        <div class="id-strip__code">${escapeHtml(state.bookingNumber)} • PIXEL 9 PRO XL</div>
        <div class="id-strip__name">${escapeHtml(state.defendantName)}</div>
        <div class="id-strip__rank">${escapeHtml(rank.title)}</div>
        <div class="progress-track" role="progressbar" aria-valuenow="${clearedCount}" aria-valuemin="0" aria-valuemax="12" aria-label="Cases cleared">
          <div class="progress-track__fill" style="width:${pct}%"></div>
        </div>
        <div class="id-strip__stats">
          <span>${clearedCount}/12 ACQUITTED</span>
          <span>${nextRank ? `Next: ${escapeHtml(nextRank.title)} (${nextRank.minCleared})` : 'CASE CLOSED'}</span>
        </div>
      </div>
    </section>

    <div class="board-cta-grid">
      <button type="button" id="btn-open-quick-lab" class="cta-card cta-card--quick">
        <span class="cta-card__eyebrow">Party Mode</span>
        <span class="cta-card__title">Quick Roast Lab</span>
        <span class="cta-card__meta">Instant roast • ${state.quickRoastCount} run${state.quickRoastCount === 1 ? '' : 's'}</span>
      </button>
      <button type="button" id="btn-open-cert" class="cta-card ${graduated ? 'cta-card--cert-open' : 'cta-card--cert'}">
        <span class="cta-card__eyebrow">${graduated ? 'Unlocked' : 'Sealed Vault'}</span>
        <span class="cta-card__title">License to Shoot</span>
        <span class="cta-card__meta">${graduated ? 'View certificate →' : `${12 - clearedCount} case${12 - clearedCount === 1 ? '' : 's'} left`}</span>
      </button>
    </div>

    <div class="tape-divider" aria-hidden="true"></div>

    <section class="case-board" aria-label="12 Case Files Board">
      <div class="board-section-head">
        <h2>EVIDENCE BOARD</h2>
        <span>${nextCase ? `Next: ${escapeHtml(nextCase.caseCode)}` : 'ALL CLEARED'}</span>
      </div>
      <div class="case-grid" id="case-grid">
        <svg class="board-strings" id="board-strings-svg" aria-hidden="true"></svg>
        ${cardsHtml}
      </div>
    </section>

    <div class="board-footer-actions">
      <span class="board-footer-note">Judge: ${escapeHtml(state.judgeName)}</span>
      <button type="button" id="btn-reset-progress" class="btn btn--danger-outline btn--sm">Reset Record</button>
    </div>
  `;

  // Wire navigation buttons
  container.querySelector<HTMLButtonElement>('#btn-retake-mugshot')?.addEventListener('click', () => {
    haptic(15);
    navigate('#/intake');
  });

  container.querySelector<HTMLButtonElement>('#btn-open-quick-lab')?.addEventListener('click', () => {
    haptic(15);
    navigate('#/quick-lab');
  });

  container.querySelector<HTMLButtonElement>('#btn-open-cert')?.addEventListener('click', () => {
    haptic(15);
    navigate('#/certificate');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-case-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.caseId;
      if (id) {
        haptic(15);
        navigate(`#/case/${id}`);
      }
    });
  });

  // Safe double-tap reset confirmation (no blocking window.confirm)
  const resetBtn = container.querySelector<HTMLButtonElement>('#btn-reset-progress');
  let armed = false;
  let disarmTimer: number | null = null;
  resetBtn?.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      resetBtn.textContent = 'Confirm Wipe?';
      disarmTimer = window.setTimeout(() => {
        armed = false;
        resetBtn.textContent = 'Reset Record';
      }, 4000);
      return;
    }
    if (disarmTimer !== null) window.clearTimeout(disarmTimer);
    resetProgress();
    showToast('Rap sheet wiped. Back to arraignment.');
    navigate('#/intake');
  });

  // Draw red detective string SVG linking pushpins sequentially across case cards
  const grid = container.querySelector<HTMLElement>('#case-grid');
  const svg = container.querySelector<SVGSVGElement>('#board-strings-svg');

  const drawStrings = (): void => {
    if (!grid || !svg) return;
    const gridRect = grid.getBoundingClientRect();
    if (gridRect.width === 0 || gridRect.height === 0) return;

    const pins = Array.from(grid.querySelectorAll<HTMLElement>('[data-pin-for]')).sort(
      (a, b) => Number(a.dataset.pinFor) - Number(b.dataset.pinFor),
    );

    const points = pins.map((pin) => {
      const r = pin.getBoundingClientRect();
      return {
        x: r.left - gridRect.left + r.width / 2,
        y: r.top - gridRect.top + r.height / 2,
      };
    });

    svg.setAttribute('viewBox', `0 0 ${gridRect.width} ${gridRect.height}`);
    const segments: string[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2 + (i % 2 === 0 ? 10 : 6);
      segments.push(
        `<path d="M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}" fill="none" stroke="#991b1b" stroke-width="2" stroke-opacity="0.78" />`,
      );
    }
    svg.innerHTML = segments.join('');
  };

  const rafId = window.requestAnimationFrame(drawStrings);
  const ro = typeof ResizeObserver !== 'undefined' && grid
    ? new ResizeObserver(() => drawStrings())
    : null;
  if (ro && grid) ro.observe(grid);

  return () => {
    window.cancelAnimationFrame(rafId);
    ro?.disconnect();
    if (disarmTimer !== null) window.clearTimeout(disarmTimer);
  };
}
