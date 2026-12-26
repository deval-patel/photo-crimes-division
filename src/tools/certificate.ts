import { JUDGE_GRADUATION_NOTE } from '../content/cases';
import type { AppState } from '../types';

function loadOptionalImage(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => resolve(null), 3000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

async function waitForFonts(): Promise<void> {
  try {
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((r) => window.setTimeout(r, 800)),
      ]);
    }
  } catch {
    /* proceed with fallback fonts */
  }
}

function drawPaperTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Base aged legal parchment
  const baseGrad = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.12, w * 0.5, h * 0.5, h * 0.72);
  baseGrad.addColorStop(0, '#f5eedc');
  baseGrad.addColorStop(0.65, '#eae0c6');
  baseGrad.addColorStop(1, '#d3c29d');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle deterministic paper grain flecks
  let seed = 133742;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.save();
  for (let i = 0; i < 4200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.7 + rand() * 1.6;
    ctx.fillStyle =
      rand() > 0.5 ? `rgba(105, 84, 52, ${(0.02 + rand() * 0.035).toFixed(3)})` : `rgba(255, 250, 238, ${(0.03 + rand() * 0.05).toFixed(3)})`;
    ctx.fillRect(x, y, r, r);
  }
  ctx.restore();
}

function drawOrnateBorder(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  // Outer thick ink frame
  ctx.strokeStyle = '#231e18';
  ctx.lineWidth = 8;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // Gold accent border
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(56, 56, w - 112, h - 112);

  // Inner fine crimson rule
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(66, 66, w - 132, h - 132);

  // Corner ornaments
  const corners = [
    [66, 66, 1, 1],
    [w - 66, 66, -1, 1],
    [66, h - 66, 1, -1],
    [w - 66, h - 66, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.fillStyle = '#a16207';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(34, 0);
    ctx.lineTo(34, 8);
    ctx.lineTo(8, 8);
    ctx.lineTo(8, 34);
    ctx.lineTo(0, 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#231e18';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, 14, 14);
    ctx.restore();
  }
  ctx.restore();
}

function drawCourtSeal(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Gold embossed starburst ring
  const spikes = 36;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (i * Math.PI) / spikes;
    const r = i % 2 === 0 ? radius + 9 : radius - 3;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const goldGrad = ctx.createRadialGradient(-16, -20, 10, 0, 0, radius + 12);
  goldGrad.addColorStop(0, '#f3d06b');
  goldGrad.addColorStop(0.55, '#b8860b');
  goldGrad.addColorStop(1, '#78500a');
  ctx.fillStyle = goldGrad;
  ctx.fill();
  ctx.strokeStyle = '#5c3d06';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner crimson court wax disk
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  const crimsonGrad = ctx.createRadialGradient(-14, -16, 6, 0, 0, radius * 0.8);
  crimsonGrad.addColorStop(0, '#c82828');
  crimsonGrad.addColorStop(0.7, '#8f1717');
  crimsonGrad.addColorStop(1, '#5c0c0c');
  ctx.fillStyle = crimsonGrad;
  ctx.fill();

  ctx.strokeStyle = '#f3d06b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.71, 0, Math.PI * 2);
  ctx.stroke();

  // Stylized camera aperture blades center
  ctx.strokeStyle = '#f8e6a8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.14, Math.sin(a) * radius * 0.14);
    ctx.lineTo(Math.cos(a + 0.52) * radius * 0.38, Math.sin(a + 0.52) * radius * 0.38);
    ctx.stroke();
  }

  // Seal top & bottom lettering
  ctx.fillStyle = '#fdf2c9';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OFFICIAL SEAL', 0, -radius * 0.51);
  ctx.fillText('EXPUNGED', 0, radius * 0.52);

  // Two small stars flanking aperture
  ctx.font = '700 18px Georgia, serif';
  ctx.fillText('★', -radius * 0.5, 0);
  ctx.fillText('★', radius * 0.5, 0);

  ctx.restore();
}

function drawSignature(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Stylized "Baba Gemini" fountain-pen cursive flourishes
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.bezierCurveTo(6, -42, 46, -46, 36, -24);
  ctx.bezierCurveTo(28, -10, 6, -12, 34, -8);
  ctx.bezierCurveTo(54, -4, 48, 12, 18, 8);
  ctx.bezierCurveTo(38, 6, 56, -16, 66, -12);
  ctx.bezierCurveTo(72, -10, 62, 6, 78, -2);
  ctx.bezierCurveTo(88, -8, 84, -36, 94, -34);
  ctx.bezierCurveTo(100, -32, 86, 4, 108, -4);
  ctx.bezierCurveTo(118, -8, 122, 6, 134, -4);
  ctx.stroke();

  // "Gemini" sweep + underline
  ctx.beginPath();
  ctx.moveTo(154, -22);
  ctx.bezierCurveTo(136, -46, 126, -6, 152, 2);
  ctx.bezierCurveTo(170, 8, 168, -14, 156, -12);
  ctx.bezierCurveTo(172, -8, 182, 4, 198, -10);
  ctx.bezierCurveTo(206, -16, 208, 2, 224, -10);
  ctx.bezierCurveTo(234, -18, 236, 2, 250, -8);
  ctx.bezierCurveTo(260, -14, 266, 2, 282, -6);
  ctx.stroke();

  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(10, 14);
  ctx.quadraticCurveTo(150, 2, 294, 12);
  ctx.stroke();

  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split(/\n+/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

/**
 * Generates the official 1200x1600 parchment Order of Expungement & License to Shoot.
 */
export async function renderCertificateCanvas(state: AppState): Promise<HTMLCanvasElement> {
  await waitForFonts();
  const w = 1200;
  const h = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  drawPaperTexture(ctx, w, h);
  drawOrnateBorder(ctx, w, h);

  // Subtle top banner crest
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#78500a';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText('PHOTO CRIMES DIVISION  •  JURISDICTION: GOOGLE PIXEL 9 PRO XL', w / 2, 118);

  // Crimson rule
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(180, 142, w - 360, 3);

  ctx.fillStyle = '#1a1714';
  ctx.font = '700 46px "Special Elite", Georgia, serif';
  ctx.fillText('SUPERIOR COURT OF PHOTOGRAPHY', w / 2, 198);

  ctx.fillStyle = '#991b1b';
  ctx.font = '700 28px "Special Elite", Georgia, serif';
  ctx.fillText('ORDER OF EXPUNGEMENT & LICENSE TO SHOOT', w / 2, 248);

  ctx.fillStyle = '#231e18';
  ctx.fillRect(130, 278, w - 260, 2);

  // Defendant mugshot (left) & Official findings (right)
  const mugImg = await loadOptionalImage(state.mugshotDataUrl);
  const frameX = 118;
  const frameY = 324;
  const frameW = 290;
  const frameH = 356;

  ctx.save();
  ctx.translate(frameX + frameW / 2, frameY + frameH / 2);
  ctx.rotate(-0.032);
  // Polaroid shadow
  ctx.fillStyle = 'rgba(26, 23, 20, 0.25)';
  ctx.fillRect(-frameW / 2 + 10, -frameH / 2 + 12, frameW, frameH);
  // Polaroid white stock
  ctx.fillStyle = '#f8f5ec';
  ctx.fillRect(-frameW / 2, -frameH / 2, frameW, frameH);
  ctx.strokeStyle = '#c8baa0';
  ctx.lineWidth = 2;
  ctx.strokeRect(-frameW / 2, -frameH / 2, frameW, frameH);

  const imgX = -frameW / 2 + 18;
  const imgY = -frameH / 2 + 18;
  const imgW = frameW - 36;
  const imgH = frameH - 76;

  ctx.fillStyle = '#26231e';
  ctx.fillRect(imgX, imgY, imgW, imgH);
  if (mugImg) {
    const srcRatio = mugImg.naturalWidth / Math.max(1, mugImg.naturalHeight);
    const dstRatio = imgW / imgH;
    let sx = 0;
    let sy = 0;
    let sw = mugImg.naturalWidth;
    let sh = mugImg.naturalHeight;
    if (srcRatio > dstRatio) {
      sw = sh * dstRatio;
      sx = (mugImg.naturalWidth - sw) / 2;
    } else {
      sh = sw / dstRatio;
      sy = (mugImg.naturalHeight - sh) * 0.25;
    }
    ctx.drawImage(mugImg, sx, sy, sw, sh, imgX, imgY, imgW, imgH);
  } else {
    ctx.fillStyle = '#e7dcc2';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText('MUGSHOT', 0, -10);
    ctx.fillText('ON RECORD', 0, 18);
  }

  // Brass paperclip indicator line at top
  ctx.fillStyle = '#5c4d3c';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(state.bookingNumber, 0, frameH / 2 - 28);

  // Diagonal REHABILITATED stamp across mugshot bottom corner
  ctx.save();
  ctx.translate(14, imgY + imgH - 46);
  ctx.rotate(-0.16);
  ctx.fillStyle = 'rgba(248, 245, 236, 0.88)';
  ctx.fillRect(-118, -24, 236, 48);
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 4;
  ctx.strokeRect(-118, -24, 236, 48);
  ctx.strokeRect(-111, -17, 222, 34);
  ctx.fillStyle = '#15803d';
  ctx.font = '700 22px "Special Elite", Georgia, serif';
  ctx.fillText('REHABILITATED', 0, 1);
  ctx.restore();
  ctx.restore();

  // Stats block on the right
  const rightX = 468;
  const records = Object.values(state.cases);
  const clearedCount = records.filter((r) => r.cleared).length;
  const scoredRecords = records.filter((r) => r.bestScore > 0);
  const avgScore =
    scoredRecords.length > 0
      ? Math.round(scoredRecords.reduce((s, r) => s + r.bestScore, 0) / scoredRecords.length)
      : 100;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#5c4d3c';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText('THIS COURT HEREBY CERTIFIES THAT', rightX, 344);

  ctx.fillStyle = '#1a1714';
  let nameSize = 54;
  const defendantUpper = state.defendantName.toUpperCase();
  ctx.font = `700 ${nameSize}px "Special Elite", Georgia, serif`;
  while (ctx.measureText(defendantUpper).width > 610 && nameSize > 28) {
    nameSize -= 2;
    ctx.font = `700 ${nameSize}px "Special Elite", Georgia, serif`;
  }
  ctx.fillText(defendantUpper, rightX, 404);

  ctx.fillStyle = '#78500a';
  ctx.fillRect(rightX, 434, 614, 2.5);

  ctx.fillStyle = '#363028';
  ctx.font = '500 22px "IBM Plex Sans", sans-serif';
  const certIntro = wrapLines(
    ctx,
    'has completed full mandatory rehabilitation across every charge on the docket, demonstrated restraint around empty sky, captured human beings with open eyelids, and earned full privileges to operate a camera in public.',
    610,
  );
  certIntro.forEach((line, i) => {
    ctx.fillText(line, rightX, 470 + i * 31);
  });

  // Metric pills row
  const statBoxes = [
    { label: 'DOCKET CLEARED', value: `${clearedCount} / 12` },
    { label: 'AVG LAB SCORE', value: `${avgScore} / 100` },
    { label: 'FINAL RANK', value: clearedCount >= 12 ? 'LENS LEGEND' : 'LICENSED' },
  ];
  const boxW = 192;
  const boxGap = 18;
  statBoxes.forEach((box, idx) => {
    const bx = rightX + idx * (boxW + boxGap);
    const by = 594;
    ctx.fillStyle = 'rgba(26, 23, 20, 0.05)';
    ctx.fillRect(bx, by, boxW, 84);
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, boxW, 84);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#78500a';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(box.label, bx + boxW / 2, by + 26);
    ctx.fillStyle = '#1a1714';
    ctx.font = idx === 2 ? '700 22px "Special Elite", Georgia, serif' : '700 28px "JetBrains Mono", monospace';
    ctx.fillText(box.value, bx + boxW / 2, by + 58);
  });

  // 12-case mini docket clearance strip
  const docketY = 720;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5c4d3c';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText('EXPUNGED COUNTS — VERIFIED LAB RECORD', 112, docketY);

  const cols = 6;
  const cellW = 152;
  const cellH = 44;
  const cellGapX = 12;
  const cellGapY = 10;
  for (let i = 1; i <= 12; i++) {
    const col = (i - 1) % cols;
    const row = Math.floor((i - 1) / cols);
    const cx = 112 + col * (cellW + cellGapX);
    const cy = docketY + 18 + row * (cellH + cellGapY);
    const rec = state.cases[i];
    const ok = rec?.cleared ?? false;
    ctx.fillStyle = ok ? 'rgba(21, 128, 61, 0.10)' : 'rgba(185, 28, 28, 0.08)';
    ctx.fillRect(cx, cy, cellW, cellH);
    ctx.strokeStyle = ok ? '#15803d' : '#b91c1c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx, cy, cellW, cellH);

    ctx.fillStyle = ok ? '#14532d' : '#7f1d1d';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    const code = `PCD-${String(i).padStart(2, '0')}`;
    ctx.fillText(ok ? `✓ ${code}` : `• ${code}`, cx + 10, cy + 22);
    ctx.textAlign = 'right';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(rec?.bestScore ? `${rec.bestScore}` : '--', cx + cellW - 10, cy + 22);
  }

  // Judge's closing ruling box
  const noteTop = 874;
  const noteH = 330;
  const noteX = 112;
  const noteW = w - 224;
  ctx.fillStyle = 'rgba(255, 250, 238, 0.72)';
  ctx.fillRect(noteX, noteTop, noteW, noteH);
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 2;
  ctx.strokeRect(noteX, noteTop, noteW, noteH);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#991b1b';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText(`BENCH OPINION — THE HONOURABLE JUDGE ${state.judgeName.toUpperCase()}`, noteX + 28, noteTop + 34);

  ctx.fillStyle = '#a16207';
  ctx.fillRect(noteX + 28, noteTop + 50, noteW - 56, 1.5);

  // Auto-fit JUDGE_GRADUATION_NOTE inside box cleanly
  const quoteText = `“${JUDGE_GRADUATION_NOTE.trim()}”`;
  let noteFontSize = 21;
  let noteLines: string[] = [];
  const maxTextH = noteH - 90;
  while (noteFontSize >= 14) {
    ctx.font = `italic 500 ${noteFontSize}px Georgia, "IBM Plex Sans", serif`;
    noteLines = wrapLines(ctx, quoteText, noteW - 60);
    if (noteLines.length * (noteFontSize * 1.44) <= maxTextH) break;
    noteFontSize -= 1;
  }
  const lineH = noteFontSize * 1.44;
  ctx.fillStyle = '#241f1a';
  noteLines.forEach((line, idx) => {
    ctx.fillText(line, noteX + 30, noteTop + 78 + idx * lineH);
  });

  // Footer: Signature (left), Gold/Crimson Seal (right), Docket & Date
  const footerY = 1282;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#5c4d3c';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText('SO ORDERED AND DECREED:', 126, footerY - 22);

  drawSignature(ctx, 130, footerY + 62);

  ctx.strokeStyle = '#1a1714';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(126, footerY + 86);
  ctx.lineTo(540, footerY + 86);
  ctx.stroke();

  ctx.fillStyle = '#1a1714';
  ctx.font = '700 22px "Special Elite", Georgia, serif';
  ctx.fillText(`The Honourable Judge ${state.judgeName}`, 126, footerY + 116);
  ctx.fillStyle = '#5c4d3c';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('PRESIDING MAGISTRATE, PHOTO CRIMES DIVISION', 126, footerY + 144);

  // Date & quick roasts docket line
  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  ctx.fillStyle = '#3d352c';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(`ISSUED: ${dateStr.toUpperCase()}  •  DOCKET: ${state.bookingNumber}`, 130, 1474);
  ctx.fillText(
    `PARTY ROASTS ADMINISTERED: ${state.quickRoastCount}  •  EXHIBIT A: MICROFIBER CLOTH`,
    130,
    1498,
  );

  // Embossed Court Seal
  drawCourtSeal(ctx, 922, footerY + 72, 114);

  ctx.restore();
  return canvas;
}

/**
 * Shares the generated PNG via Web Share API when supported, else downloads it.
 */
export async function shareOrDownloadCertificate(
  canvas: HTMLCanvasElement,
  filename = 'ali-fagfri-licensed-to-shoot.png',
): Promise<'shared' | 'downloaded'> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Could not export certificate PNG'));
      },
      'image/png',
    );
  });

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], filename, { type: 'image/png' });
      const canShareFiles =
        typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] });
      if (canShareFiles) {
        await navigator.share({
          title: 'Order of Expungement — Licensed to Shoot',
          text: 'Officially rehabilitated by The Honourable Judge Baba Gemini (Photo Crimes Division).',
          files: [file],
        });
        return 'shared';
      }
    } catch {
      // Fallback smoothly to direct PNG download if share fails or isn't supported
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
