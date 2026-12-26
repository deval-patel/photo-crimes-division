import { getCaseById } from '../content/cases';
import { loadState, markGameComplete } from '../state';
import { navigate } from '../router';
import { mountBlinkerGame } from '../tools/games/blinkerGame';
import { mountCropGame } from '../tools/games/cropGame';
import { mountLineupGame } from '../tools/games/lineupGame';
import { mountThirdsGame } from '../tools/games/thirdsGame';
import { haptic } from '../tools/sound';
import type { CaseId } from '../types';
import { escapeHtml, paperclipSvg, showToast } from './shell';

export function renderCaseView(container: HTMLElement, caseId: CaseId): () => void {
  const c = getCaseById(caseId);
  if (!c) {
    navigate('#/board');
    return () => {};
  }

  const state = loadState();
  const rec = state.cases[c.id];
  const baseUrl = import.meta.env.BASE_URL;
  const badImgUrl = `${baseUrl}${c.evidenceBadImg}`;
  const goodImgUrl = `${baseUrl}${c.evidenceGoodImg}`;
  const hasDrill = c.interactive !== 'none' && c.interactive !== 'live-coach';
  let drillDone = Boolean(state.gamesCompleted[c.id]);

  container.classList.add('view-root--has-sticky');

  const stepsHtml = c.pixelSteps
    .map(
      (step, idx) => `
      <li class="pixel-step">
        <span class="pixel-step__num">${idx + 1}</span>
        <div>
          <div class="pixel-step__label">${escapeHtml(step.label)}</div>
          <div class="pixel-step__path">${escapeHtml(step.path)}</div>
          ${step.tip ? `<div class="pixel-step__tip">${escapeHtml(step.tip)}</div>` : ''}
        </div>
      </li>
    `,
    )
    .join('');

  container.innerHTML = `
    <div class="back-row">
      <button type="button" id="btn-case-back" class="btn btn--ghost btn--sm">← Case Board</button>
      <span class="font-mono" style="font-size:11px;color:${rec?.cleared ? '#86efac' : 'var(--chalk-muted)'};">
        ${rec?.cleared ? `ACQUITTED • ${rec.bestScore}/100` : rec?.attempts ? `ATTEMPTS: ${rec.attempts}` : 'OPEN DOCKET'}
      </span>
    </div>

    <div>
      <div class="folder-tab ${rec?.cleared ? 'folder-tab--green' : c.isSignatureCrime ? 'folder-tab--crimson' : 'folder-tab--amber'}">
        ${escapeHtml(c.caseCode)} • ${escapeHtml(c.slug.toUpperCase())}
      </div>
      <section class="manila-surface dossier-head">
        <div class="dossier-head__clip">${paperclipSvg()}</div>
        <div class="dossier-head__badges">
          ${c.isSignatureCrime ? `<span class="sig-tag">★ Signature Offense</span>` : ''}
          ${rec?.cleared ? `<span class="stamp stamp--acquitted" style="font-size:11px;padding:3px 7px;border-width:2px;">Acquitted</span>` : ''}
        </div>
        <h1 class="dossier-head__title">${escapeHtml(c.title)}</h1>
        <div class="dossier-head__charge">CHARGE: ${escapeHtml(c.charge)}</div>
        <p class="dossier-head__summary">${escapeHtml(c.crimeSummary)}</p>
      </section>
    </div>

    <section aria-label="Before and after photographic evidence">
      <div class="evidence-toggle" role="tablist" aria-label="Evidence comparison">
        <button type="button" id="btn-evidence-bad" class="toggle-tab is-active-bad" role="tab" aria-selected="true">
          Exhibit A: Crime
        </button>
        <button type="button" id="btn-evidence-good" class="toggle-tab" role="tab" aria-selected="false">
          Exhibit B: Fixed
        </button>
      </div>
      <figure id="evidence-polaroid" class="polaroid polaroid--tilt-l">
        <div class="polaroid__frame">
          <img id="evidence-img" class="polaroid__img" src="${escapeHtml(badImgUrl)}" alt="${escapeHtml(c.evidenceBadCaption)}" />
        </div>
        <figcaption id="evidence-caption" class="polaroid__caption">
          ${escapeHtml(c.evidenceBadCaption)}
        </figcaption>
      </figure>
    </section>

    <section class="section-card" aria-labelledby="lesson-heading">
      <div class="section-card__kicker">
        <span id="lesson-heading">Real Photography Lesson</span>
        <span>COURT EXHIBIT</span>
      </div>
      <p class="section-card__body">${escapeHtml(c.realLesson)}</p>
    </section>

    <section class="section-card" aria-labelledby="pixel-steps-heading">
      <div class="section-card__kicker">
        <span id="pixel-steps-heading">Pixel 9 Pro XL Procedure</span>
        <span>SETTINGS</span>
      </div>
      <ol class="pixel-steps">
        ${stepsHtml}
      </ol>
    </section>

    ${
      hasDrill
        ? `
      <section class="drill-panel" aria-labelledby="drill-heading">
        <div class="section-card__kicker">
          <span id="drill-heading">Rehabilitation Drill</span>
          <span id="drill-status-badge" class="${drillDone ? 'drill-panel__done' : 'font-mono text-muted'}">
            ${drillDone ? '✓ DRILL CLEARED' : 'INTERACTIVE'}
          </span>
        </div>
        <div id="case-drill-mount"></div>
      </section>
    `
        : ''
    }

    <div class="sticky-action-bar">
      <button type="button" id="btn-start-mission" class="btn btn--primary btn--block">
        ${rec?.cleared ? 'Re-Run Field Mission →' : 'Start Field Mission →'}
      </button>
    </div>
  `;

  // Back + mission buttons
  container.querySelector<HTMLButtonElement>('#btn-case-back')?.addEventListener('click', () => {
    haptic(15);
    navigate('#/board');
  });

  container.querySelector<HTMLButtonElement>('#btn-start-mission')?.addEventListener('click', () => {
    haptic(20);
    navigate(`#/mission/${c.id}`);
  });

  // Before/After Polaroid toggle
  const badBtn = container.querySelector<HTMLButtonElement>('#btn-evidence-bad')!;
  const goodBtn = container.querySelector<HTMLButtonElement>('#btn-evidence-good')!;
  const img = container.querySelector<HTMLImageElement>('#evidence-img')!;
  const cap = container.querySelector<HTMLElement>('#evidence-caption')!;
  const polaroid = container.querySelector<HTMLElement>('#evidence-polaroid')!;

  const showEvidence = (mode: 'bad' | 'good'): void => {
    const isBad = mode === 'bad';
    badBtn.classList.toggle('is-active-bad', isBad);
    badBtn.setAttribute('aria-selected', String(isBad));
    goodBtn.classList.toggle('is-active-good', !isBad);
    goodBtn.setAttribute('aria-selected', String(!isBad));
    polaroid.classList.toggle('polaroid--tilt-l', isBad);
    polaroid.classList.toggle('polaroid--tilt-r', !isBad);
    img.src = isBad ? badImgUrl : goodImgUrl;
    img.alt = isBad ? c.evidenceBadCaption : c.evidenceGoodCaption;
    cap.textContent = isBad ? c.evidenceBadCaption : c.evidenceGoodCaption;
  };

  badBtn.addEventListener('click', () => showEvidence('bad'));
  goodBtn.addEventListener('click', () => showEvidence('good'));

  // Optional Interactive Mini-Game / Drill
  let cleanupDrill: (() => void) | null = null;
  if (hasDrill) {
    const mountEl = container.querySelector<HTMLElement>('#case-drill-mount')!;
    const badge = container.querySelector<HTMLElement>('#drill-status-badge')!;
    const onComplete = (): void => {
      markGameComplete(c.id);
      drillDone = true;
      badge.className = 'drill-panel__done';
      badge.textContent = '✓ DRILL CLEARED';
      showToast('Drill cleared! Now prove it in the Field Mission.');
    };

    const soundEnabled = state.soundEnabled;
    if (c.interactive === 'crop-game') {
      cleanupDrill = mountCropGame(mountEl, {
        imageSrc: badImgUrl,
        onComplete,
        soundEnabled,
      });
    } else if (c.interactive === 'thirds-game') {
      cleanupDrill = mountThirdsGame(mountEl, {
        imageSrc: goodImgUrl,
        onComplete,
        soundEnabled,
      });
    } else if (c.interactive === 'blinker-game') {
      cleanupDrill = mountBlinkerGame(mountEl, {
        onComplete,
        soundEnabled,
      });
    } else if (
      c.interactive === 'lineup-zoom' ||
      c.interactive === 'lineup-portrait' ||
      c.interactive === 'lineup-crop'
    ) {
      cleanupDrill = mountLineupGame(mountEl, {
        kind: c.interactive,
        onComplete,
        soundEnabled,
      });
    }
  }

  return () => {
    cleanupDrill?.();
  };
}
