import { CASES, JUDGE_GRADUATION_NOTE } from '../content/cases';
import { getClearedCount, isGraduated, loadState } from '../state';
import { navigate } from '../router';
import { renderCertificateCanvas, shareOrDownloadCertificate } from '../tools/certificate';
import { haptic, playAcquittedChime } from '../tools/sound';
import { escapeHtml, showToast } from './shell';

export function renderCertView(container: HTMLElement): () => void {
  const state = loadState();
  const clearedCount = getClearedCount(state);
  const graduated = isGraduated(state);
  let disposed = false;

  if (!graduated) {
    const remaining = CASES.filter((c) => !state.cases[c.id]?.cleared);
    const linksHtml = remaining
      .map(
        (c) => `
        <button type="button" id="cert-case-link-${c.id}" class="remaining-link" data-case-id="${c.id}">
          <span>
            <span class="remaining-link__code">${escapeHtml(c.caseCode)}${c.isSignatureCrime ? ' • SIGNATURE' : ''}</span>
            <br />
            <span class="remaining-link__title">${escapeHtml(c.title)}</span>
          </span>
          <span class="font-mono" style="font-size:12px;color:var(--amber-bright);white-space:nowrap;flex-shrink:0;">OPEN →</span>
        </button>
      `,
      )
      .join('');

    container.innerHTML = `
      <div class="back-row">
        <button type="button" id="btn-cert-back" class="btn btn--ghost btn--sm">← Case Board</button>
        <span class="font-mono text-muted" style="font-size:11px;">${clearedCount}/12 CLEARED</span>
      </div>

      <div>
        <div class="folder-tab folder-tab--crimson">RESTRICTED VAULT</div>
        <section class="manila-surface sealed-dossier">
          <span class="stamp stamp--crimson-ink stamp--slam-inline">
            SEALED
          </span>
          <h1 class="arraignment-title" style="font-size:22px;">
            ${remaining.length} Case${remaining.length === 1 ? '' : 's'} Remaining
          </h1>
          <p class="arraignment-charges">
            Judge ${escapeHtml(state.judgeName)} refuses to unseal ${escapeHtml(state.defendantName)}'s
            <strong>License to Shoot</strong> until all 12 dossiers carry an <strong>ACQUITTED</strong> stamp.
          </p>
        </section>
      </div>

      <section class="section-card" aria-label="Remaining uncleared cases">
        <div class="section-card__kicker">
          <span>Pending Indictments</span>
          <span>${remaining.length} LEFT</span>
        </div>
        <div class="remaining-list">
          ${linksHtml}
        </div>
      </section>
    `;

    container.querySelector<HTMLButtonElement>('#btn-cert-back')?.addEventListener('click', () => {
      haptic(15);
      navigate('#/board');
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

    return () => {
      disposed = true;
    };
  }

  // Graduated (12/12 cleared) — render high-res official parchment certificate!
  container.innerHTML = `
    <div class="back-row">
      <button type="button" id="btn-cert-back" class="btn btn--ghost btn--sm">← Case Board</button>
      <span class="font-mono" style="font-size:11px;color:#86efac;">12/12 ACQUITTED</span>
    </div>

    <div class="tape-banner" style="background:var(--green);color:#f0fdf4;border-color:#073317;">
      ORDER OF EXPUNGEMENT • LICENSE GRANTED
    </div>

    <section class="cert-canvas-wrap" aria-label="Official License to Shoot certificate">
      <div id="cert-canvas-host" style="min-height:220px;display:flex;align-items:center;justify-content:center;color:var(--ink-soft);font-family:var(--font-mono);font-size:12px;">
        Rendering official parchment certificate…
      </div>
    </section>

    <section class="manila-surface roast-box roast-box--pass">
      <div class="roast-box__label">From The Bench — Judge ${escapeHtml(state.judgeName)}</div>
      <blockquote class="roast-box__quote" style="font-size:15px;">“${escapeHtml(JUDGE_GRADUATION_NOTE)}”</blockquote>
    </section>

    <div class="verdict-actions">
      <button type="button" id="btn-share-cert" class="btn btn--green btn--block" disabled>
        Share License
      </button>
      <button type="button" id="btn-download-cert" class="btn btn--paper btn--block" disabled>
        Download PNG
      </button>
    </div>
  `;

  container.querySelector<HTMLButtonElement>('#btn-cert-back')?.addEventListener('click', () => {
    haptic(15);
    navigate('#/board');
  });

  const host = container.querySelector<HTMLElement>('#cert-canvas-host')!;
  const shareBtn = container.querySelector<HTMLButtonElement>('#btn-share-cert')!;
  const downloadBtn = container.querySelector<HTMLButtonElement>('#btn-download-cert')!;

  let renderedCanvas: HTMLCanvasElement | null = null;

  renderCertificateCanvas(state)
    .then((canvas) => {
      if (disposed) return;
      renderedCanvas = canvas;
      host.innerHTML = '';
      host.appendChild(canvas);
      shareBtn.disabled = false;
      downloadBtn.disabled = false;
      playAcquittedChime(loadState().soundEnabled);
    })
    .catch(() => {
      if (disposed) return;
      host.textContent = 'Could not render certificate preview. Try reloading.';
    });

  shareBtn.addEventListener('click', async () => {
    if (!renderedCanvas) return;
    haptic(20);
    const mode = await shareOrDownloadCertificate(renderedCanvas, 'ali-fagfri-licensed-to-shoot.png');
    showToast(mode === 'shared' ? 'License shared!' : 'License PNG downloaded!');
  });

  downloadBtn.addEventListener('click', () => {
    if (!renderedCanvas) return;
    haptic(20);
    try {
      const a = document.createElement('a');
      a.download = 'ali-fagfri-licensed-to-shoot.png';
      a.href = renderedCanvas.toDataURL('image/png');
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('Certificate PNG saved!');
    } catch {
      void shareOrDownloadCertificate(renderedCanvas, 'ali-fagfri-licensed-to-shoot.png');
    }
  });

  return () => {
    disposed = true;
  };
}
