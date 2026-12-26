#!/usr/bin/env node
/**
 * Builds the printable single-page US Letter noir Court Summons HTML & PDF
 * for Defendant Ali Fagfri (Case No: PCD-2026-AF-009).
 *
 * Usage:
 *   node scripts/build-summons.mjs [--url https://example.github.io/photo-crimes-division/]
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PRINT_DIR = path.join(ROOT, 'print');
const HTML_PATH = path.join(PRINT_DIR, 'summons.html');
const PDF_PATH = path.join(PRINT_DIR, 'summons.pdf');
const ICON_PATH = path.join(ROOT, 'public', 'icons', 'icon-192.png');

const DEFAULT_URL = 'https://example.github.io/photo-crimes-division/';

function parseUrlArg(argv) {
  const idx = argv.indexOf('--url');
  if (idx !== -1 && argv[idx + 1]) {
    return argv[idx + 1].trim();
  }
  const eq = argv.find((a) => a.startsWith('--url='));
  if (eq) {
    return eq.slice('--url='.length).trim();
  }
  return DEFAULT_URL;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function main() {
  const targetUrl = parseUrlArg(process.argv.slice(2));
  fs.mkdirSync(PRINT_DIR, { recursive: true });

  const qrSvg = await QRCode.toString(targetUrl, {
    type: 'svg',
    errorCorrectionLevel: 'H',
    margin: 1,
    color: {
      dark: '#131210',
      light: '#f7f1e3',
    },
  });

  let sealDataUri = '';
  if (fs.existsSync(ICON_PATH)) {
    const iconB64 = fs.readFileSync(ICON_PATH).toString('base64');
    sealDataUri = `data:image/png;base64,${iconB64}`;
  }

  const safeUrl = escapeHtml(targetUrl);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Court Summons — PCD-2026-AF-009</title>
  <style>
    @page {
      size: letter portrait;
      margin: 0.36in;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #f7f1e3;
      color: #161412;
      font-family: "Georgia", "Times New Roman", serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .sheet {
      width: 7.78in;
      height: 10.28in;
      margin: 0 auto;
      padding: 0.24in 0.28in 0.20in;
      background:
        radial-gradient(circle at 18% 12%, rgba(212, 168, 67, 0.08), transparent 46%),
        radial-gradient(circle at 84% 88%, rgba(168, 28, 28, 0.06), transparent 42%),
        #f7f1e3;
      border: 3px double #1a1714;
      outline: 1.5px solid #1a1714;
      outline-offset: -7px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
      overflow: hidden;
    }

    /* Faint docket watermark */
    .watermark {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      z-index: 0;
    }
    .watermark span {
      font-family: "Courier New", monospace;
      font-size: 68pt;
      font-weight: 900;
      letter-spacing: 0.14em;
      color: rgba(168, 28, 28, 0.045);
      transform: rotate(-32deg);
      white-space: nowrap;
      user-select: none;
    }

    .layer {
      position: relative;
      z-index: 1;
    }

    /* Header */
    .header {
      display: flex;
      align-items: center;
      gap: 14px;
      border-bottom: 2.5px solid #161412;
      padding-bottom: 10px;
    }

    .seal {
      width: 64px;
      height: 64px;
      border-radius: 10px;
      background: #131210;
      border: 2px solid #9f7922;
      object-fit: cover;
      flex-shrink: 0;
    }

    .header-copy {
      flex: 1;
      text-align: center;
    }

    .court-kicker {
      font-family: "Courier New", monospace;
      font-size: 7.5pt;
      font-weight: 700;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #6b5320;
      margin: 0 0 2px;
    }

    .court-title {
      font-size: 18pt;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      margin: 0;
      line-height: 1.08;
      color: #131210;
    }

    .court-sub {
      font-family: "Courier New", monospace;
      font-size: 9.2pt;
      font-weight: 700;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #9e1b1b;
      margin: 3px 0 0;
    }

    .stamp-wrap {
      width: 112px;
      flex-shrink: 0;
      display: flex;
      justify-content: flex-end;
    }

    .official-stamp {
      display: inline-block;
      border: 3px solid #a81c1c;
      color: #a81c1c;
      font-family: "Courier New", monospace;
      font-size: 9.5pt;
      font-weight: 900;
      line-height: 1.05;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      text-align: center;
      padding: 6px 8px;
      transform: rotate(9deg);
      box-shadow: inset 0 0 0 1px #a81c1c;
      background: rgba(247, 241, 227, 0.85);
    }

    /* Docket metadata strip */
    .docket-grid {
      display: grid;
      grid-template-columns: 1.1fr 1.15fr 1.15fr;
      border: 1.5px solid #161412;
      background: #efe6d0;
      margin-top: 10px;
    }

    .docket-cell {
      padding: 6px 10px;
      border-right: 1px solid #161412;
    }

    .docket-cell:last-child {
      border-right: none;
    }

    .meta-label {
      font-family: "Courier New", monospace;
      font-size: 6.7pt;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #5c5346;
      display: block;
      margin-bottom: 2px;
    }

    .meta-value {
      font-family: "Courier New", monospace;
      font-size: 10pt;
      font-weight: 700;
      color: #131210;
    }

    .preamble {
      margin: 10px 0 8px;
      font-size: 9.4pt;
      line-height: 1.38;
      text-align: justify;
      color: #24201b;
    }

    /* Charges section */
    .section-bar {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      background: #131210;
      color: #f4e6c2;
      padding: 5px 10px;
      font-family: "Courier New", monospace;
      font-size: 8.2pt;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }

    .section-bar .sub {
      color: #d4a843;
      font-size: 7.2pt;
      letter-spacing: 0.08em;
    }

    .charges {
      border: 1.5px solid #161412;
      border-top: none;
      background: #fbf7ed;
      margin-bottom: 10px;
    }

    .charge-row {
      display: grid;
      grid-template-columns: 74px 1fr 78px;
      gap: 10px;
      padding: 7.5px 10px;
      border-bottom: 1px dashed #b9ae98;
      align-items: start;
    }

    .charge-row:last-child {
      border-bottom: none;
    }

    .count-tag {
      font-family: "Courier New", monospace;
      font-size: 7.8pt;
      font-weight: 900;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #a81c1c;
      border: 1.2px solid #a81c1c;
      padding: 2px 5px;
      text-align: center;
      margin-top: 1px;
      background: rgba(168, 28, 28, 0.05);
    }

    .charge-title {
      font-size: 10.2pt;
      font-weight: 700;
      color: #131210;
      margin: 0 0 2px;
    }

    .charge-desc {
      font-size: 8.4pt;
      line-height: 1.32;
      color: #363029;
      margin: 0;
    }

    .severity {
      font-family: "Courier New", monospace;
      font-size: 6.9pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      text-align: right;
      color: #5c5346;
      padding-top: 2px;
    }

    .severity strong {
      display: block;
      color: #a81c1c;
      font-size: 7.4pt;
    }

    /* Exhibit A Box */
    .exhibit-box {
      border: 2.2px solid #161412;
      background: #efe2be;
      padding: 10px 14px;
      margin-bottom: 10px;
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 12px;
      align-items: center;
    }

    .exhibit-kicker {
      font-family: "Courier New", monospace;
      font-size: 7.4pt;
      font-weight: 900;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #7d5b10;
      margin: 0 0 2px;
    }

    .exhibit-title {
      font-size: 12.2pt;
      font-weight: 700;
      color: #131210;
      margin: 0 0 3px;
      letter-spacing: 0.01em;
    }

    .exhibit-copy {
      font-size: 8.8pt;
      line-height: 1.32;
      color: #26211a;
      margin: 0;
    }

    .exhibit-badge {
      border: 1.8px dashed #7d5b10;
      padding: 6px 10px;
      text-align: center;
      font-family: "Courier New", monospace;
      font-size: 7pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #5c4209;
      background: rgba(255, 250, 236, 0.72);
      white-space: nowrap;
    }

    /* QR & Appearance instructions */
    .qr-panel {
      display: grid;
      grid-template-columns: 178px 1fr;
      gap: 16px;
      border: 2px solid #161412;
      background: #fbf7ed;
      padding: 12px 14px;
      align-items: center;
      margin-bottom: 10px;
    }

    .qr-box {
      width: 174px;
      height: 174px;
      padding: 6px;
      border: 2px solid #131210;
      background: #f7f1e3;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .qr-box svg {
      width: 100%;
      height: 100%;
      display: block;
    }

    .qr-kicker {
      font-family: "Courier New", monospace;
      font-size: 7.4pt;
      font-weight: 900;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #a81c1c;
      margin: 0 0 3px;
    }

    .qr-title {
      font-size: 13pt;
      font-weight: 700;
      color: #131210;
      margin: 0 0 8px;
      line-height: 1.15;
    }

    .steps {
      list-style: none;
      margin: 0 0 8px;
      padding: 0;
    }

    .steps li {
      display: flex;
      gap: 8px;
      align-items: baseline;
      font-size: 9.2pt;
      line-height: 1.35;
      color: #1c1814;
      margin-bottom: 5px;
    }

    .step-num {
      font-family: "Courier New", monospace;
      font-weight: 900;
      font-size: 8.2pt;
      background: #131210;
      color: #d4a843;
      border-radius: 3px;
      padding: 1px 5px;
      flex-shrink: 0;
    }

    .url-line {
      font-family: "Courier New", monospace;
      font-size: 7.1pt;
      color: #4f463a;
      background: #efe6d0;
      border: 1px solid #c9bea7;
      padding: 4px 7px;
      word-break: break-all;
      margin: 0;
    }

    /* Probation / Order strip */
    .order-note {
      font-family: "Courier New", monospace;
      font-size: 7.4pt;
      line-height: 1.35;
      color: #2e2923;
      border-left: 3.5px solid #a81c1c;
      padding: 4px 10px;
      background: rgba(168, 28, 28, 0.045);
      margin-bottom: 8px;
    }

    /* Footer / Signature */
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-top: 1.8px solid #161412;
      padding-top: 8px;
      gap: 16px;
    }

    .sig-block {
      min-width: 270px;
    }

    .sig-script {
      font-family: "Georgia", serif;
      font-style: italic;
      font-size: 16.5pt;
      color: #1f2a44;
      line-height: 1;
      margin: 0 0 3px 4px;
      letter-spacing: 0.01em;
    }

    .sig-line {
      border-top: 1.4px solid #161412;
      padding-top: 3px;
    }

    .judge-name {
      font-size: 9.8pt;
      font-weight: 700;
      color: #131210;
      margin: 0;
    }

    .judge-role {
      font-family: "Courier New", monospace;
      font-size: 7pt;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: #5c5346;
      margin: 1px 0 0;
    }

    .filing-info {
      text-align: right;
      font-family: "Courier New", monospace;
      font-size: 6.9pt;
      line-height: 1.45;
      color: #5c5346;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .filing-info strong {
      color: #131210;
    }
  </style>
</head>
<body>
  <main class="sheet">
    <div class="watermark" aria-hidden="true"><span>SUMMONS</span></div>

    <div class="layer">
      <header class="header">
        ${sealDataUri ? `<img class="seal" src="${sealDataUri}" alt="Photo Crimes Division Emblem" />` : ''}
        <div class="header-copy">
          <p class="court-kicker">Municipal Bench &bull; Department of Visual Decency</p>
          <h1 class="court-title">Superior Court of Photography</h1>
          <p class="court-sub">Photo Crimes Division</p>
        </div>
        <div class="stamp-wrap">
          <div class="official-stamp">Official<br />Summons</div>
        </div>
      </header>

      <section class="docket-grid" aria-label="Case Metadata">
        <div class="docket-cell">
          <span class="meta-label">Case Number</span>
          <span class="meta-value">PCD-2026-AF-009</span>
        </div>
        <div class="docket-cell">
          <span class="meta-label">Defendant</span>
          <span class="meta-value">ALI FAGFRI</span>
        </div>
        <div class="docket-cell">
          <span class="meta-label">Confiscated Device</span>
          <span class="meta-value">Google Pixel 9 Pro XL</span>
        </div>
      </section>

      <p class="preamble">
        <strong>YOU ARE HEREBY SUMMONED</strong> to appear before the Photo Crimes Division to answer for repeated,
        premeditated misuse of flagship computational camera optics. Probable cause establishes that the Defendant
        possesses a triple-lens Google Pixel 9 Pro XL yet routinely operates it with the tactical precision of a
        greased potato. Failure to complete all <strong>12 Rehabilitation Case Files</strong> shall result in
        mandatory reversion to a flip phone.
      </p>

      <div class="section-bar">
        <span>Formal Bill of Indictment &mdash; Primary Counts</span>
        <span class="sub">12 Total Dossiers on File</span>
      </div>
      <section class="charges" aria-label="Charges">
        <div class="charge-row">
          <div class="count-tag">Count 1</div>
          <div>
            <h2 class="charge-title">Aggravated Sky Hogging (78% Empty Sky)</h2>
            <p class="charge-desc">
              Willfully devoting nearly four-fifths of the vertical frame to vacant atmosphere while banishing human
              friends to the bottom 18% strip like stranded park ants.
            </p>
          </div>
          <div class="severity">Class A<strong>Signature</strong></div>
        </div>

        <div class="charge-row">
          <div class="count-tag">Count 2</div>
          <div>
            <h2 class="charge-title">Closed-Eyes Conspiracy (Group Blink Violations)</h2>
            <p class="charge-desc">
              Demonstrating uncanny shutter timing by capturing entire friend groups mid-blink while refusing to
              enable Top Shot or inspect frames in Google Photos Best Take.
            </p>
          </div>
          <div class="severity">Class A<strong>Signature</strong></div>
        </div>

        <div class="charge-row">
          <div class="count-tag">Count 3</div>
          <div>
            <h2 class="charge-title">Felony Digital Zoom &amp; Drunk Horizons</h2>
            <p class="charge-desc">
              Recklessly pinch-zooming past the 5&times; optical telephoto lens into crunchy watercolor mush while
              tilting ocean horizons up to 13&deg; without consulting the level indicator.
            </p>
          </div>
          <div class="severity">Class B<strong>Felony</strong></div>
        </div>

        <div class="charge-row">
          <div class="count-tag">Count 4</div>
          <div>
            <h2 class="charge-title">Greasy Lens Negligence</h2>
            <p class="charge-desc">
              Operating all three rear lenses under a thick atmospheric coat of pocket lint and lunch fingerprints,
              transforming innocent café lamps into blinding diagonal flares.
            </p>
          </div>
          <div class="severity">Class B<strong>Misdemeanor</strong></div>
        </div>
      </section>

      <section class="exhibit-box" aria-label="Exhibit A">
        <div>
          <p class="exhibit-kicker">Attached Physical Evidence &bull; Handle With Shame</p>
          <h2 class="exhibit-title">EXHIBIT A &mdash; ONE (1) MICROFIBER LENS CLOTH</h2>
          <p class="exhibit-copy">
            &ldquo;Confiscate the grease. Wipe all three lenses on the Pixel visor before touching the shutter.&rdquo;
            Keep this cloth out of the wash and away from fries. Your first case will be scored on the difference.
          </p>
        </div>
        <div class="exhibit-badge">Staple Cloth<br />Here &bull; Ex. A</div>
      </section>

      <section class="qr-panel" aria-label="Mandatory Online Check-In">
        <div class="qr-box">${qrSvg}</div>
        <div>
          <p class="qr-kicker">Mandatory Digital Arraignment</p>
          <h2 class="qr-title">Scan to Enter the Photo Crimes Lab &amp; Begin Rehabilitation</h2>
          <ol class="steps">
            <li><span class="step-num">1</span><span>Scan with <strong>Pixel Camera</strong></span></li>
            <li><span class="step-num">2</span><span>Tap <strong>&#8942; &rarr; Add to Home screen</strong></span></li>
            <li><span class="step-num">3</span><span>Submit your mugshot &amp; <strong>clear your record</strong></span></li>
          </ol>
          <p class="url-line">${safeUrl}</p>
        </div>
      </section>

      <div class="order-note">
        <strong>BENCH ORDER:</strong> All image forensics execute privately on-device inside your browser. Zero photos
        leave your Pixel. Earn the rank of <em>Lens Legend</em> (12/12 cleared) to unlock full probation discharge.
      </div>
    </div>

    <footer class="layer footer">
      <div class="sig-block">
        <p class="sig-script">Baba Gemini, J.</p>
        <div class="sig-line">
          <p class="judge-name">The Honourable Judge Baba Gemini</p>
          <p class="judge-role">Presiding Magistrate &bull; Photo Crimes Division</p>
        </div>
      </div>
      <div class="filing-info">
        <div><strong>Issued:</strong> December 2026</div>
        <div><strong>Jurisdiction:</strong> 0.5&times; / 1&times; / 2&times; / 5&times; Optics</div>
        <div><strong>Sentence:</strong> 12 Case Files &bull; No Plea Deal</div>
      </div>
    </footer>
  </main>
</body>
</html>
`;

  fs.writeFileSync(HTML_PATH, html, 'utf8');
  console.log(`Wrote ${HTML_PATH} (URL: ${targetUrl})`);

  execFileSync(
    '/usr/bin/google-chrome',
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--no-pdf-header-footer',
      `--print-to-pdf=${PDF_PATH}`,
      `file://${HTML_PATH}`,
    ],
    { stdio: 'inherit' }
  );

  const stats = fs.statSync(PDF_PATH);
  const pdfBuf = fs.readFileSync(PDF_PATH);
  const pdfText = pdfBuf.toString('latin1');
  const pageMatches = pdfText.match(/\/Type\s*\/Page\b/g) || [];
  console.log(`Wrote ${PDF_PATH} (${stats.size} bytes, detected /Type /Page count: ${pageMatches.length})`);
  if (pageMatches.length !== 1) {
    console.error(`ERROR: Expected strictly 1 page PDF, found ${pageMatches.length}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
