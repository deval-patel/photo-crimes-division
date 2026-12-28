/**
 * Pure blink rule, separated from MediaPipe so it can be unit-tested and calibrated.
 *
 * A big grin pushes the cheeks up and squints the eyes, which inflates the
 * eyeBlink blendshapes and shrinks the eye aspect ratio (EAR). When the subject
 * is smiling we demand much stronger evidence before calling it a blink.
 */
export function isEyesClosed(leftBlink: number, rightBlink: number, ear: number, smile = 0): boolean {
  const avgBlink = (leftBlink + rightBlink) * 0.5;
  if (smile >= 0.45) {
    return (leftBlink >= 0.7 && rightBlink >= 0.7) || ear < 0.11;
  }
  return (
    (leftBlink >= 0.45 && rightBlink >= 0.45) ||
    Math.max(leftBlink, rightBlink) >= 0.62 ||
    avgBlink >= 0.48 ||
    ear < 0.17
  );
}
