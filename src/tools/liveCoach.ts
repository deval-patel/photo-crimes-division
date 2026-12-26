import { haptic, playShutterClick } from './sound';

export interface LiveCoachOptions {
  onCapture: (blob: Blob, tiltDeg: number) => void;
  onError?: (msg: string) => void;
  soundEnabled?: boolean;
}

interface DeviceOrientationEventWithPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

function getScreenAngle(): number {
  if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number') {
    return ((screen.orientation.angle % 360) + 360) % 360;
  }
  const winAngle = (window as unknown as { orientation?: number }).orientation;
  if (typeof winAngle === 'number') {
    return ((winAngle % 360) + 360) % 360;
  }
  return 0;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeRollFromOrientation(e: DeviceOrientationEvent): number | null {
  const beta = e.beta;
  const gamma = e.gamma;
  if (beta === null && gamma === null) return null;
  const b = beta ?? 0;
  const g = gamma ?? 0;
  const angle = getScreenAngle();

  // Handle screen rotation across portrait and landscape orientations
  let raw = 0;
  if (angle === 90) {
    raw = b;
  } else if (angle === 270) {
    raw = -b;
  } else if (angle === 180) {
    raw = -g;
  } else {
    // Portrait upright: when phone is tilted vertically (beta near 90°),
    // gamma becomes unstable unless projected, so blend carefully when flat vs upright.
    const radB = (b * Math.PI) / 180;
    const radG = (g * Math.PI) / 180;
    if (Math.abs(b) > 65 && Math.abs(b) < 115) {
      // Near vertical: avoid huge jump from gimbal singularity
      const zProj = Math.sin(radG) * Math.cos(radB);
      raw = clamp(g * Math.max(0.2, Math.abs(Math.cos(radB))) + zProj * 25, -45, 45);
    } else {
      raw = g;
    }
  }
  return clamp(raw, -45, 45);
}

function computeRollFromGravity(ax: number, ay: number, az: number): number | null {
  const planar = Math.hypot(ax, ay);
  // Ignore roll when phone is lying nearly flat facing floor/ceiling
  if (planar < 2.2 && Math.abs(az) > 8.5) return null;
  const angle = getScreenAngle();
  let rad = 0;
  if (angle === 90) {
    rad = Math.atan2(ay, Math.abs(ax));
  } else if (angle === 270) {
    rad = Math.atan2(-ay, Math.abs(ax));
  } else if (angle === 180) {
    rad = Math.atan2(-ax, Math.abs(ay));
  } else {
    rad = Math.atan2(ax, Math.abs(ay));
  }
  return clamp((rad * 180) / Math.PI, -45, 45);
}

export function mountLiveCoach(container: HTMLElement, opts: LiveCoachOptions): () => void {
  const soundEnabled = opts.soundEnabled ?? true;
  let disposed = false;
  let stream: MediaStream | null = null;
  let usingFallback = false;
  let hasRealSensor = false;
  let lastGravityTs = 0;
  let rafId = 0;
  let sensorProbeTimer = 0;

  let targetTiltDeg = 0;
  let displayTiltDeg = 0;
  let wasLevel = false;
  let isCapturing = false;

  const cleanups: Array<() => void> = [];

  container.innerHTML = `
    <div class="pcd-live-coach" id="live-coach-root" style="display:flex;flex-direction:column;gap:12px;width:100%;max-width:100%;box-sizing:border-box;">
      <div class="pcd-coach-viewport" id="live-coach-viewport" style="position:relative;width:100%;aspect-ratio:3/4;max-height:460px;background:#0e0d0b;border:2px solid var(--amber,#ca8a04);border-radius:6px;overflow:hidden;user-select:none;">
        <video id="live-coach-video" autoplay playsinline muted style="position:relative;z-index:0;width:100%;height:100%;object-fit:cover;display:block;"></video>

        <!-- Fallback card layered BEHIND grid, level bar, readout, and bottom hint -->
        <div id="live-coach-fallback-overlay" hidden style="position:absolute;inset:0;z-index:1;background:radial-gradient(circle at 50% 50%,rgba(39,34,27,0.88),rgba(19,18,16,0.97));display:none;flex-direction:column;align-items:center;justify-content:space-between;padding:56px 16px 42px;text-align:center;box-sizing:border-box;">
          <div style="display:flex;flex-direction:column;gap:5px;align-items:center;max-width:300px;">
            <span style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:10.5px;letter-spacing:0.12em;padding:3px 8px;border:1px solid var(--crimson,#b91c1c);color:#fca5a5;background:rgba(185,28,28,0.22);">SENSOR / CAMERA OFFLINE</span>
            <strong style="font-family:var(--font-type,'Special Elite',serif);font-size:18px;color:var(--paper,#e7dcc2);letter-spacing:0.04em;line-height:1.15;">LIVE CAMERA UNAVAILABLE</strong>
            <span id="live-coach-fallback-reason" style="font-family:var(--font-sans,'IBM Plex Sans',sans-serif);font-size:12.5px;color:rgba(231,220,194,0.8);max-width:280px;line-height:1.35;">Use the tilt simulator below to level the horizon, then upload a photo with that angle.</span>
          </div>
          <!-- Dedicated simulated horizon band locked to exact 50% center behind level HUD -->
          <div style="position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);height:74px;overflow:hidden;pointer-events:none;border-top:1px dashed rgba(231,220,194,0.26);border-bottom:1px dashed rgba(231,220,194,0.26);background:linear-gradient(180deg,rgba(202,138,4,0.09) 0%,rgba(231,220,194,0.04) 50%,rgba(19,18,16,0.52) 100%);"></div>
          <div style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:10.5px;color:rgba(231,220,194,0.74);">ADJUST SLIDER UNTIL BAR TURNS GREEN</div>
        </div>

        <!-- Rule-of-thirds overlay -->
        <div class="pcd-coach-grid" aria-hidden="true" style="position:absolute;inset:0;z-index:2;pointer-events:none;">
          <div style="position:absolute;top:0;bottom:0;left:33.333%;width:1px;background:rgba(248,245,236,0.34);"></div>
          <div style="position:absolute;top:0;bottom:0;left:66.666%;width:1px;background:rgba(248,245,236,0.34);"></div>
          <div style="position:absolute;left:0;right:0;top:33.333%;height:1px;background:rgba(248,245,236,0.34);"></div>
          <div style="position:absolute;left:0;right:0;top:66.666%;height:1px;background:rgba(248,245,236,0.34);"></div>
        </div>

        <!-- Pixel-style white fixed horizon ticks + rotating yellow/green level bar -->
        <div class="pcd-horizon-hud" aria-hidden="true" style="position:absolute;inset:0;z-index:3;display:flex;align-items:center;justify-content:center;pointer-events:none;">
          <div style="position:relative;width:78%;height:60px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;left:0;width:24%;height:2px;background:rgba(255,255,255,0.92);box-shadow:0 1px 4px rgba(0,0,0,0.85);"></span>
            <span style="position:absolute;right:0;width:24%;height:2px;background:rgba(255,255,255,0.92);box-shadow:0 1px 4px rgba(0,0,0,0.85);"></span>
            <div id="live-coach-level-bar" style="position:absolute;width:46%;height:3px;border-radius:2px;background:#facc15;box-shadow:0 0 0 1px rgba(0,0,0,0.55),0 1px 6px rgba(0,0,0,0.75);transform:rotate(0deg);transition:background-color 120ms ease;">
              <span style="position:absolute;left:50%;top:50%;width:8px;height:8px;border-radius:50%;transform:translate(-50%,-50%);background:inherit;border:1.5px solid #131210;"></span>
            </div>
          </div>
        </div>

        <!-- Top readout badge -->
        <div id="live-coach-readout" aria-live="polite" style="position:absolute;top:10px;left:50%;z-index:4;transform:translateX(-50%);white-space:nowrap;padding:6px 12px;border-radius:4px;background:rgba(19,18,16,0.9);border:1.5px solid var(--amber,#ca8a04);color:#fde68a;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:12px;font-weight:700;letter-spacing:0.04em;">
          CALIBRATING HORIZON…
        </div>

        <!-- Bottom subtle tip -->
        <div id="live-coach-hint" style="position:absolute;bottom:10px;left:12px;right:12px;z-index:4;text-align:center;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;color:rgba(248,245,236,0.88);text-shadow:0 1px 4px rgba(0,0,0,0.95);pointer-events:none;">
          ALIGN YELLOW BAR WITH WHITE TICKS (≤ 2.0°)
        </div>
      </div>

      <!-- Tilt simulator slider (shown on fallback OR when no live orientation sensor detected) -->
      <div id="live-coach-sim-panel" hidden style="display:none;flex-direction:column;gap:8px;padding:12px;background:rgba(231,220,194,0.07);border:1px solid rgba(231,220,194,0.22);border-radius:6px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <label for="live-coach-tilt-slider" style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:12px;color:var(--paper,#e7dcc2);font-weight:600;">TILT SIMULATOR</label>
          <span id="live-coach-tilt-value" style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:13px;color:var(--amber,#ca8a04);font-weight:700;">+6.5°</span>
        </div>
        <input id="live-coach-tilt-slider" type="range" min="-15" max="15" step="0.5" value="6.5" style="width:100%;min-height:44px;accent-color:#ca8a04;cursor:pointer;" />
        <div style="display:flex;justify-content:space-between;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:10px;color:rgba(231,220,194,0.65);">
          <span>-15° LEFT</span>
          <span>0° LEVEL</span>
          <span>+15° RIGHT</span>
        </div>
      </div>

      <!-- Controls -->
      <div id="live-coach-controls" style="display:flex;flex-direction:column;gap:10px;">
        <button id="live-coach-motion-btn" type="button" hidden style="display:none;min-height:48px;width:100%;padding:10px 14px;border-radius:6px;border:1.5px solid var(--amber,#ca8a04);background:rgba(202,138,4,0.16);color:#fde68a;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:13px;font-weight:700;cursor:pointer;">
          ENABLE HORIZON LEVEL SENSOR
        </button>

        <button id="live-coach-shutter" type="button" style="min-height:56px;width:100%;padding:12px 18px;border-radius:999px;border:3px solid var(--paper,#e7dcc2);background:var(--crimson,#b91c1c);color:#fff;font-family:var(--font-type,'Special Elite',serif);font-size:18px;letter-spacing:0.06em;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.45);">
          ● FIRE SHUTTER
        </button>

        <div id="live-coach-upload-wrap" hidden style="display:none;width:100%;">
          <input id="live-coach-upload" type="file" accept="image/*" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;" />
          <label for="live-coach-upload" id="live-coach-upload-label" style="display:flex;align-items:center;justify-content:center;min-height:52px;width:100%;padding:12px 16px;box-sizing:border-box;border-radius:6px;border:2px solid var(--amber,#ca8a04);background:var(--paper,#e7dcc2);color:var(--ink,#1a1714);font-family:var(--font-type,'Special Elite',serif);font-size:16px;letter-spacing:0.04em;cursor:pointer;text-align:center;">
            UPLOAD PHOTO WITH THIS TILT
          </label>
        </div>

        <p id="live-coach-status" style="margin:0;text-align:center;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;color:rgba(231,220,194,0.72);min-height:16px;"></p>
      </div>
    </div>
  `;

  const videoEl = container.querySelector<HTMLVideoElement>('#live-coach-video')!;
  const levelBar = container.querySelector<HTMLElement>('#live-coach-level-bar')!;
  const readoutEl = container.querySelector<HTMLElement>('#live-coach-readout')!;
  const hintEl = container.querySelector<HTMLElement>('#live-coach-hint')!;
  const fallbackOverlay = container.querySelector<HTMLElement>('#live-coach-fallback-overlay')!;
  const fallbackReason = container.querySelector<HTMLElement>('#live-coach-fallback-reason')!;
  const simPanel = container.querySelector<HTMLElement>('#live-coach-sim-panel')!;
  const tiltSlider = container.querySelector<HTMLInputElement>('#live-coach-tilt-slider')!;
  const tiltValueEl = container.querySelector<HTMLElement>('#live-coach-tilt-value')!;
  const motionBtn = container.querySelector<HTMLButtonElement>('#live-coach-motion-btn')!;
  const shutterBtn = container.querySelector<HTMLButtonElement>('#live-coach-shutter')!;
  const uploadWrap = container.querySelector<HTMLElement>('#live-coach-upload-wrap')!;
  const uploadInput = container.querySelector<HTMLInputElement>('#live-coach-upload')!;
  const statusEl = container.querySelector<HTMLElement>('#live-coach-status')!;

  function renderHud(deg: number): void {
    const absDeg = Math.abs(deg);
    const isLevel = absDeg <= 2.0;
    const clampedBar = clamp(deg, -28, 28);

    levelBar.style.transform = `rotate(${clampedBar.toFixed(2)}deg)`;
    levelBar.style.backgroundColor = isLevel ? '#22c55e' : '#facc15';

    if (isLevel) {
      readoutEl.textContent = 'DEAD LEVEL — FIRE!';
      readoutEl.style.borderColor = '#22c55e';
      readoutEl.style.color = '#bbf7d0';
      hintEl.textContent = `LOCKED AT ${absDeg.toFixed(1)}° — HOLD STEADY & SHOOT`;
      if (!wasLevel && hasRealSensor) {
        haptic(14);
      }
    } else {
      readoutEl.textContent = `HORIZON IS ${absDeg.toFixed(1)}° DRUNK`;
      readoutEl.style.borderColor = absDeg > 6 ? '#b91c1c' : '#ca8a04';
      readoutEl.style.color = absDeg > 6 ? '#fecaca' : '#fde68a';
      hintEl.textContent =
        deg > 0 ? 'ROTATE PHONE LEFT TO LEVEL' : 'ROTATE PHONE RIGHT TO LEVEL';
    }
    wasLevel = isLevel;
  }

  function showSimulator(): void {
    simPanel.hidden = false;
    simPanel.style.display = 'flex';
    const sliderVal = parseFloat(tiltSlider.value);
    targetTiltDeg = sliderVal;
    displayTiltDeg = sliderVal;
    tiltValueEl.textContent = `${sliderVal >= 0 ? '+' : ''}${sliderVal.toFixed(1)}°`;
    renderHud(displayTiltDeg);
  }

  function enterFallback(reason: string): void {
    if (disposed) return;
    usingFallback = true;
    videoEl.style.display = 'none';
    fallbackOverlay.hidden = false;
    fallbackOverlay.style.display = 'flex';
    fallbackReason.textContent = reason;
    shutterBtn.hidden = true;
    shutterBtn.style.display = 'none';
    motionBtn.hidden = true;
    motionBtn.style.display = 'none';
    uploadWrap.hidden = false;
    uploadWrap.style.display = 'block';
    showSimulator();
    statusEl.textContent = 'Fallback mode active — upload uses your simulated tilt.';
    opts.onError?.(reason);
  }

  function onSliderInput(): void {
    const v = parseFloat(tiltSlider.value);
    targetTiltDeg = v;
    displayTiltDeg = v;
    tiltValueEl.textContent = `${v >= 0 ? '+' : ''}${v.toFixed(1)}°`;
    renderHud(v);
  }
  tiltSlider.addEventListener('input', onSliderInput);
  cleanups.push(() => tiltSlider.removeEventListener('input', onSliderInput));

  function onDeviceMotion(e: DeviceMotionEvent): void {
    if (disposed || usingFallback) return;
    const g = e.accelerationIncludingGravity;
    if (!g || g.x === null || g.y === null || g.z === null) return;
    const roll = computeRollFromGravity(g.x, g.y, g.z);
    if (roll === null) return;
    hasRealSensor = true;
    lastGravityTs = performance.now();
    targetTiltDeg = roll;
    statusEl.textContent = 'Live level sensor active.';
  }

  function onDeviceOrientation(e: DeviceOrientationEvent): void {
    if (disposed || usingFallback) return;
    // Prefer gravity-based roll when active (no gimbal lock when holding phone upright)
    if (performance.now() - lastGravityTs < 500) return;
    const roll = computeRollFromOrientation(e);
    if (roll === null) return;
    hasRealSensor = true;
    targetTiltDeg = roll;
    statusEl.textContent = 'Orientation sensor active.';
  }

  function attachSensors(): void {
    window.addEventListener('devicemotion', onDeviceMotion);
    window.addEventListener('deviceorientation', onDeviceOrientation);
    cleanups.push(() => {
      window.removeEventListener('devicemotion', onDeviceMotion);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
    });
  }

  function loop(): void {
    if (disposed) return;
    if (hasRealSensor && !usingFallback) {
      displayTiltDeg += (targetTiltDeg - displayTiltDeg) * 0.28;
      renderHud(displayTiltDeg);
    }
    rafId = window.requestAnimationFrame(loop);
  }
  rafId = window.requestAnimationFrame(loop);
  cleanups.push(() => window.cancelAnimationFrame(rafId));

  // Initial orientation listener check (handle iOS permission prompt if present)
  const DOEvent =
    typeof DeviceOrientationEvent !== 'undefined'
      ? (DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission)
      : null;

  if (DOEvent && typeof DOEvent.requestPermission === 'function') {
    motionBtn.hidden = false;
    motionBtn.style.display = 'block';
    const onRequestMotion = async (): Promise<void> => {
      try {
        const res = await DOEvent.requestPermission?.();
        if (disposed) return;
        if (res === 'granted') {
          motionBtn.hidden = true;
          motionBtn.style.display = 'none';
          attachSensors();
        } else {
          showSimulator();
          statusEl.textContent = 'Motion permission denied — tilt simulator enabled.';
        }
      } catch {
        if (!disposed) showSimulator();
      }
    };
    motionBtn.addEventListener('click', onRequestMotion);
    cleanups.push(() => motionBtn.removeEventListener('click', onRequestMotion));
  } else if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
    attachSensors();
  }

  // Upload fallback handler
  function onUploadChange(): void {
    const file = uploadInput.files?.[0];
    if (!file || disposed) return;
    playShutterClick(soundEnabled);
    haptic(25);
    const tilt = Number(displayTiltDeg.toFixed(1));
    statusEl.textContent = `Evidence loaded with ${tilt >= 0 ? '+' : ''}${tilt}° horizon tilt.`;
    opts.onCapture(file, tilt);
    uploadInput.value = '';
  }
  uploadInput.addEventListener('change', onUploadChange);
  cleanups.push(() => uploadInput.removeEventListener('change', onUploadChange));

  // Live camera shutter handler
  function onShutterClick(): void {
    if (disposed || isCapturing || usingFallback) return;
    if (!videoEl.videoWidth || !videoEl.videoHeight) {
      statusEl.textContent = 'Camera frame still warming up… try again.';
      return;
    }
    isCapturing = true;
    shutterBtn.disabled = true;
    playShutterClick(soundEnabled);
    haptic(30);

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      isCapturing = false;
      shutterBtn.disabled = false;
      return;
    }
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const capturedTilt = Number(displayTiltDeg.toFixed(1));

    canvas.toBlob(
      (blob) => {
        if (disposed) return;
        isCapturing = false;
        shutterBtn.disabled = false;
        if (!blob) {
          statusEl.textContent = 'Failed to capture frame. Try again.';
          return;
        }
        statusEl.textContent = `Captured at ${capturedTilt >= 0 ? '+' : ''}${capturedTilt}° tilt.`;
        opts.onCapture(blob, capturedTilt);
      },
      'image/jpeg',
      0.92,
    );
  }
  shutterBtn.addEventListener('click', onShutterClick);
  cleanups.push(() => shutterBtn.removeEventListener('click', onShutterClick));

  // Start rear camera
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    enterFallback('This browser does not expose camera access. Use the tilt simulator + photo upload.');
  } else {
    statusEl.textContent = 'Requesting rear camera…';
    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      })
      .then((mediaStream) => {
        if (disposed) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        videoEl.srcObject = mediaStream;
        videoEl.play().catch(() => {
          /* autoplay may resolve on metadata */
        });
        statusEl.textContent = 'Align yellow bar with white ticks, then fire.';
        // If no real sensor ticks arrive shortly (e.g. desktop webcam), offer the slider gently
        sensorProbeTimer = window.setTimeout(() => {
          if (!disposed && !hasRealSensor && !usingFallback) {
            showSimulator();
            statusEl.textContent = 'No tilt sensor detected — manual tilt slider enabled.';
          }
        }, 1600);
        renderHud(0);
      })
      .catch((err: unknown) => {
        if (disposed) return;
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Camera permission denied. Use the tilt simulator and upload a photo.'
            : 'Rear camera unavailable on this device. Use the tilt simulator and upload a photo.';
        enterFallback(msg);
      });
  }

  return () => {
    disposed = true;
    if (sensorProbeTimer) {
      window.clearTimeout(sensorProbeTimer);
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    videoEl.srcObject = null;
    for (const fn of cleanups) {
      fn();
    }
  };
}
