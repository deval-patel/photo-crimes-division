import { CASES, getCaseById } from '../content/cases';
import { getTransientVerdict, isGraduated, loadState } from '../state';
import { navigate } from '../router';
import { haptic, playAcquittedChime, playGuiltyBuzzer, playStampThud } from '../tools/sound';
import type { CaseId, VerdictResult } from '../types';
import { escapeHtml, showToast } from './shell';

function buildForensicOverlaySvg(verdict: VerdictResult): string {
  const { metrics } = verdict;
  const w = Math.max(100, metrics.width || 400);
  const h = Math.max(100, metrics.height || 300);
  const strokeW = Math.max(2, Math.round(Math.min(w, h) * 0.008));
  const fontSize = Math.max(12, Math.round(Math.min(w, h) * 0.048));
  const items: string[] = [];

  if (metrics.skyRatio > 0.42) {
    const y = Math.min(h - strokeW, Math.max(strokeW, metrics.skyRatio * h));
    const skyPct = Math.round(metrics.skyRatio * 100);
    const labelY = y > fontSize + 10 ? y - 6 : y + fontSize + 6;
    const tagW = fontSize * 6.4;
    items.push(
      `<rect x="0" y="0" width="${w}" height="${y.toFixed(1)}" fill="rgba(202, 138, 4, 0.14)" />`,
      `<line x1="0" y1="${y.toFixed(1)}" x2="${w}" y2="${y.toFixed(1)}" stroke="#eab308" stroke-width="${strokeW}" stroke-dasharray="${strokeW * 4} ${strokeW * 2.5}" />`,
      `<rect x="6" y="${(labelY - fontSize + 2).toFixed(1)}" width="${tagW.toFixed(1)}" height="${(fontSize + 6).toFixed(1)}" rx="3" fill="rgba(19, 18, 16, 0.88)" stroke="#eab308" stroke-width="1.5" />`,
      `<text x="12" y="${labelY.toFixed(1)}" fill="#fde047" font-family="JetBrains Mono, monospace" font-size="${(fontSize * 0.8).toFixed(1)}" font-weight="700">SKY ${skyPct}%</text>`,
    );
  }

  for (const face of metrics.faces) {
    const bx = Math.max(0, face.box.x * w);
    const by = Math.max(0, face.box.y * h);
    const bw = Math.max(8, face.box.width * w);
    const bh = Math.max(8, face.box.height * h);

    if (face.eyesClosed) {
      const tagW = fontSize * 3.8;
      const tagY = by > fontSize + 10 ? by - fontSize - 6 : by + 4;
      items.push(
        `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="rgba(185, 28, 28, 0.16)" stroke="#dc2626" stroke-width="${Math.max(2.5, strokeW * 1.15)}" rx="3" />`,
        `<rect x="${bx.toFixed(1)}" y="${tagY.toFixed(1)}" width="${tagW.toFixed(1)}" height="${(fontSize + 5).toFixed(1)}" rx="2" fill="#b91c1c" />`,
        `<text x="${(bx + 6).toFixed(1)}" y="${(tagY + fontSize - 1).toFixed(1)}" fill="#fff6f2" font-family="JetBrains Mono, monospace" font-size="${(fontSize * 0.78).toFixed(1)}" font-weight="700">BLINK</text>`,
      );
    } else {
      items.push(
        `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="none" stroke="#22c55e" stroke-width="${Math.max(1.5, strokeW * 0.75)}" stroke-dasharray="${strokeW * 2} ${strokeW * 1.5}" rx="3" opacity="0.85" />`,
      );
    }
  }

  if (items.length === 0) return '';
  return `<svg class="verdict-overlay-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${items.join('')}</svg>`;
}

export function renderVerdictView(container: HTMLElement, id: CaseId | 'quick'): () => void {
  const state = loadState();
  const isQuick = id === 'quick';
  const caseDef = isQuick ? undefined : getCaseById(id);
  const entry = getTransientVerdict(id);

  if (!entry) {
    if (isQuick || !caseDef) {
      navigate('#/quick-lab');
      return () => {};
    }
    const rec = state.cases[caseDef.id];
    container.innerHTML = `
      <div class="back-row">
        <button type="button" id="btn-view-board" class="btn btn--ghost btn--sm">← Case Board</button>
        <span class="font-mono text-muted" style="font-size:11px;">${escapeHtml(caseDef.caseCode)}</span>
      </div>
      <section class="manila-surface arraignment-card">
        <div class="arraignment-kicker">
          <span>Archived Verdict</span>
          <span>${escapeHtml(caseDef.caseCode)}</span>
        </div>
        <h1 class="arraignment-title">${escapeHtml(caseDef.title)}</h1>
        ${
          rec?.lastVerdict
            ? `<div style="padding:8px 0;">
                 <span class="stamp ${rec.lastVerdict === 'ACQUITTED' ? 'stamp--acquitted' : 'stamp--guilty'} stamp--slam-inline">
                   ${rec.lastVerdict}
                 </span>
               </div>
               <p class="arraignment-charges">Best Score: <strong>${rec.bestScore}/100</strong> • Attempts: ${rec.attempts}</p>
               ${rec.lastRoast ? `<p class="roast-box__quote">"${escapeHtml(rec.lastRoast)}"</p>` : ''}`
            : `<p class="arraignment-charges">No active lab report in memory. Run the Field Mission to get Judge Baba Gemini's verdict.</p>`
        }
      </section>
      <div class="verdict-actions">
        <button type="button" id="btn-retry-mission" class="btn btn--primary btn--block">Run Mission</button>
        <button type="button" id="btn-board-secondary" class="btn btn--ghost btn--block">Case Board</button>
      </div>
    `;
    container.querySelector('#btn-view-board')?.addEventListener('click', () => navigate('#/board'));
    container.querySelector('#btn-board-secondary')?.addEventListener('click', () => navigate('#/board'));
    container.querySelector('#btn-retry-mission')?.addEventListener('click', () => navigate(`#/mission/${caseDef.id}`));
    return () => {};
  }

  const { verdict, previewDataUrl } = entry;
  const passed = verdict.passed;
  const dialColor = verdict.score >= 72 ? '#16a34a' : verdict.score >= 52 ? '#eab308' : '#dc2626';
  const blinkCount = verdict.metrics.faces.filter((f) => f.eyesClosed).length;
  const showSkyLegend = verdict.metrics.skyRatio > 0.42;
  const showBlinkLegend = blinkCount > 0;
  const graduated = isGraduated(state);
  const nextUncleared = !isQuick
    ? CASES.find((c) => c.id > (id as CaseId) && !state.cases[c.id]?.cleared) ??
      CASES.find((c) => c.id !== (id as CaseId) && !state.cases[c.id]?.cleared) ??
      null
    : null;

  const findingsRows = verdict.findings
    .map(
      (f) => `
      <tr>
        <td>${escapeHtml(f.label)}</td>
        <td>${escapeHtml(f.value)}</td>
        <td><span class="status-chip status-chip--${f.status}">${f.status.toUpperCase()}</span></td>
      </tr>
    `,
    )
    .join('');

  container.innerHTML = `
    <div class="back-row">
      <button type="button" id="btn-view-board" class="btn btn--ghost btn--sm">← Case Board</button>
      <span class="font-mono text-muted" style="font-size:11px;">
        ${isQuick ? 'QUICK ROAST LAB' : escapeHtml(caseDef?.caseCode ?? '')}
      </span>
    </div>

    ${
      previewDataUrl
        ? `
      <figure class="polaroid polaroid--flat">
        <div class="verdict-photo-wrap">
          <img
            src="${escapeHtml(previewDataUrl)}"
            alt="Analyzed evidence photo"
            style="width:100%;height:auto;display:block;"
          />
          ${buildForensicOverlaySvg(verdict)}
          <span
            id="verdict-stamp"
            class="stamp ${passed ? 'stamp--acquitted' : 'stamp--guilty'} stamp--slam-center"
            role="status"
          >
            ${verdict.verdictStamp}
          </span>
        </div>
        <figcaption class="polaroid__caption">
          ${
            isQuick
              ? `Party Roast Verdict • Primary Crime: ${escapeHtml(verdict.primaryCrime)}`
              : `${escapeHtml(caseDef?.caseCode ?? '')} — ${escapeHtml(caseDef?.title ?? '')}`
          }
        </figcaption>
      </figure>
    `
        : `
      <div style="text-align:center;padding:18px 0;">
        <span id="verdict-stamp" class="stamp ${passed ? 'stamp--acquitted' : 'stamp--guilty'} stamp--slam-inline">
          ${verdict.verdictStamp}
        </span>
      </div>
    `
    }

    ${
      showSkyLegend || showBlinkLegend
        ? `
      <div class="legend-strip" aria-label="Forensic overlay legend">
        ${showSkyLegend ? `<span class="legend-dot"><span class="legend-swatch" style="background:#eab308;"></span>Sky Line (${Math.round(verdict.metrics.skyRatio * 100)}%)</span>` : ''}
        ${showBlinkLegend ? `<span class="legend-dot"><span class="legend-swatch" style="background:#dc2626;"></span>Blink Box (${blinkCount} closed)</span>` : ''}
      </div>
    `
        : ''
    }

    <section class="verdict-score-row" aria-label="Forensic score summary">
      <div
        class="score-dial"
        style="background:conic-gradient(${dialColor} ${Math.max(0, Math.min(100, verdict.score)) * 3.6}deg, #2e2922 0deg);"
        role="img"
        aria-label="Forensic score ${verdict.score} out of 100"
      >
        <div class="score-dial__inner">
          <span class="score-dial__num">${verdict.score}</span>
          <span class="score-dial__den">/ 100</span>
        </div>
      </div>
      <div class="verdict-summary">
        <div class="verdict-summary__code">PRIMARY: ${escapeHtml(verdict.primaryCrime.replace(/_/g, ' '))}</div>
        <div class="verdict-summary__stamp-row">
          <span class="font-type" style="font-size:20px;color:${passed ? '#86efac' : '#fca5a5'};">
            ${passed ? 'CASE DISMISSED' : 'SENTENCED TO RETRY'}
          </span>
        </div>
        <div class="font-mono text-muted" style="font-size:11px;">
          ${verdict.metrics.faces.length} face${verdict.metrics.faces.length === 1 ? '' : 's'} scanned • Sky ${Math.round(verdict.metrics.skyRatio * 100)}%
        </div>
      </div>
    </section>

    <section class="manila-surface roast-box ${passed ? 'roast-box--pass' : ''}" aria-labelledby="roast-heading">
      <div id="roast-heading" class="roast-box__label">Judge ${escapeHtml(state.judgeName)}'s Ruling</div>
      <blockquote class="roast-box__quote">“${escapeHtml(verdict.roast)}”</blockquote>
    </section>

    <section class="fix-box" aria-labelledby="fix-heading">
      <div id="fix-heading" class="fix-box__label">1 Real Pixel 9 Pro XL Fix</div>
      <p class="fix-box__text">${escapeHtml(verdict.realFix)}</p>
    </section>

    <section class="section-card" aria-labelledby="findings-heading">
      <div class="section-card__kicker">
        <span id="findings-heading">Forensics Lab Findings</span>
        <span>${verdict.findings.length} CHECKS</span>
      </div>
      <table class="findings-table">
        <thead>
          <tr>
            <th>Metric</th>
            <th>Reading</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${findingsRows}
        </tbody>
      </table>
    </section>

    <div class="verdict-actions">
      <button type="button" id="btn-retry-mission" class="btn btn--paper btn--block">
        ${isQuick ? 'Roast Another' : 'Retry Mission'}
      </button>
      <button type="button" id="btn-share-verdict" class="btn btn--amber btn--block">
        Share Verdict
      </button>
    </div>

    ${
      !isQuick
        ? graduated
          ? `<button type="button" id="btn-next-case" class="btn btn--green btn--block">Open License to Shoot →</button>`
          : nextUncleared
            ? `<button type="button" id="btn-next-case" class="btn btn--primary btn--block">Next Case: ${escapeHtml(nextUncleared.caseCode)} →</button>`
            : `<button type="button" id="btn-next-case" class="btn btn--ghost btn--block">Back to Evidence Board</button>`
        : `<button type="button" id="btn-quick-to-board" class="btn btn--ghost btn--block">Open 12-Case Board</button>`
    }
  `;

  // Play stamp thud + outcome SFX/haptic on entry
  const soundTimer = window.setTimeout(() => {
    const sfx = loadState().soundEnabled;
    playStampThud(sfx);
    if (passed) {
      playAcquittedChime(sfx);
      haptic([30, 40, 20]);
    } else {
      playGuiltyBuzzer(sfx);
      haptic([80, 40, 80]);
    }
  }, 140);

  container.querySelector<HTMLButtonElement>('#btn-view-board')?.addEventListener('click', () => {
    haptic(15);
    navigate('#/board');
  });

  container.querySelector<HTMLButtonElement>('#btn-quick-to-board')?.addEventListener('click', () => {
    haptic(15);
    navigate('#/board');
  });

  container.querySelector<HTMLButtonElement>('#btn-retry-mission')?.addEventListener('click', () => {
    haptic(15);
    navigate(isQuick ? '#/quick-lab' : `#/mission/${id}`);
  });

  container.querySelector<HTMLButtonElement>('#btn-next-case')?.addEventListener('click', () => {
    haptic(18);
    if (graduated) {
      navigate('#/certificate');
    } else if (nextUncleared) {
      navigate(`#/case/${nextUncleared.id}`);
    } else {
      navigate('#/board');
    }
  });

  container.querySelector<HTMLButtonElement>('#btn-share-verdict')?.addEventListener('click', async () => {
    const label = isQuick ? 'Quick Roast Lab' : `${caseDef?.caseCode ?? ''} ${caseDef?.title ?? ''}`.trim();
    const crimeLine = passed
      ? 'Verdict: CASE DISMISSED'
      : `Crime: ${verdict.primaryCrime.replace(/_/g, ' ')}`;
    const cleanFix = verdict.realFix.replace(/^Pixel 9 Pro XL fix:\s*/i, '');
    const text = [
      `PHOTO CRIMES DIV. — ${verdict.verdictStamp} (${verdict.score}/100)`,
      `Case: ${label}`,
      crimeLine,
      `“${verdict.roast}” — The Honourable Judge ${state.judgeName}`,
      `Pixel 9 Pro XL Fix: ${cleanFix}`,
    ].join('\n');

    if (navigator.share) {
      try {
        await navigator.share({ title: `Photo Crimes Verdict: ${verdict.verdictStamp}`, text });
        return;
      } catch {
        // User cancelled or share failed — fall through to clipboard.
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      showToast('Verdict copied to clipboard!');
    } catch {
      showToast('Could not copy automatically — take a screenshot!');
    }
  });

  return () => {
    window.clearTimeout(soundTimer);
  };
}
