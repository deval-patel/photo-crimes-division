import type { CaseDef } from '../types';

export const CASES: CaseDef[] = [
  {
    id: 1,
    slug: 'greasy-lens-affair',
    caseCode: 'PCD-01',
    title: 'The Greasy Lens Affair',
    charge: 'Gross Neglect of Optical Glass (3 Counts)',
    crimeSummary:
      'Ali Fagfri pocket-smeared all three lenses of the Google Pixel 9 Pro XL camera visor with thumbprint oil, turning every indoor light into a radioactive smear.',
    realLesson:
      'Sharpness starts before software. Ninety percent of "my camera looks foggy" complaints are just finger oils coating the glass domes. A 3-second wipe with a clean microfiber cloth instantly restores micro-contrast, kills ghostly light streaks, and lets autofocus lock cleanly.',
    pixelSteps: [
      {
        label: 'Inspect Exhibit A Visor',
        path: 'Flip the Pixel 9 Pro XL over → inspect all 3 rear camera lenses on the visor bar',
        tip: 'Your ultrawide (0.5×), main (1×), and 5× telephoto each collect lint and fingerprints separately.',
      },
      {
        label: 'Microfiber Wipe Pass',
        path: 'Exhibit A microfiber cloth → gentle circular buff across all 3 lenses (not your oily shirt hem)',
        tip: 'Avoid abrasive napkins or tissues that leave dust streaks behind.',
      },
      {
        label: 'Shoot Proof Pair',
        path: 'Take one photo BEFORE wiping → wipe clean → take the exact same photo AFTER',
        tip: 'Point near a lamp or bright window to watch haze and glare vanish in real time.',
      },
    ],
    evidenceBadImg: 'evidence/case-01-bad.webp',
    evidenceGoodImg: 'evidence/case-01-good.webp',
    evidenceBadCaption: 'Smudged visor: glowing light smears, milky shadows, mushy edges.',
    evidenceGoodCaption: 'Microfiber-cleaned visor: deep blacks, razor edges, zero haze.',
    interactive: 'none',
    missionMode: 'before-after',
    missionBrief:
      'Submit a BEFORE shot (smudged lens or current foggy shot) and an AFTER shot taken right after buffing all 3 lenses on the Pixel 9 Pro XL visor with a microfiber cloth.',
    checks: ['beforeAfterSharpness', 'sharpness', 'exposure'],
    thresholds: {
      minScore: 60,
      minSharpness: 45,
    },
  },
  {
    id: 2,
    slug: 'drunk-horizon',
    caseCode: 'PCD-02',
    title: 'The Drunk Horizon',
    charge: 'Operation of a Camera While Recklessly Tilted',
    crimeSummary:
      'Multiple exhibits filed with oceans visibly draining out the bottom corner and buildings leaning like tired toddlers.',
    realLesson:
      'Crooked horizons make even great scenes feel accidental and seasick. Aligning the horizon flat before pressing the shutter instantly makes photos feel intentional, architectural, and calm—and saves you from losing edge pixels later when rotating.',
    pixelSteps: [
      {
        label: 'Enable Framing Hints',
        path: 'Camera → Settings → More settings → Composition → Framing hints → On',
        tip: 'This activates the Pixel’s built-in on-screen level gauge.',
      },
      {
        label: 'Align the Level Bars',
        path: 'Hold phone horizontally → match the yellow and white lines until they snap together and buzz',
        tip: 'When the dual bars merge into one centered line, your horizon is legally sober.',
      },
      {
        label: 'Brace & Squeeze',
        path: 'Tuck elbows against your ribs → hold still for half a beat → press shutter',
        tip: 'Use the volume-down button as a steadier physical shutter if tapping rocks the phone.',
      },
    ],
    evidenceBadImg: 'evidence/case-02-bad.webp',
    evidenceGoodImg: 'evidence/case-02-good.webp',
    evidenceBadCaption: 'Tilted ~13° sideways: the sunset ocean is draining off the edge.',
    evidenceGoodCaption: 'Dead level via Framing hints: flat horizon, calm sunset ocean.',
    interactive: 'live-coach',
    missionMode: 'live-coach',
    missionBrief:
      'First calibrate your wrists using the Live Horizon Coach (align yellow & white bars within ±2°), then snap or upload a dead-level photo with minimal sky bloat.',
    checks: ['tilt', 'sharpness', 'skyRatio'],
    thresholds: {
      minScore: 65,
      maxTiltDeg: 3.5,
      maxSkyRatio: 0.65,
    },
  },
  {
    id: 3,
    slug: 'sky-hog-doctrine',
    caseCode: 'PCD-03',
    title: 'The Sky Hog Doctrine',
    charge: 'SIGNATURE CRIME — Aggravated Sky Hogging (1st Degree)',
    isSignatureCrime: true,
    crimeSummary:
      'The defendant’s most notorious offense: donating 70–85% of every photo to empty sky or blank ceiling while shrinking friends into microscopic bottom-margin hostages.',
    realLesson:
      'The camera obeys wherever you point it, and most beginners unconsciously put the subject in the middle—leaving the entire upper half empty when standing back. Unless the sky itself is doing something dramatic (storm clouds, vivid sunset), place the horizon on the TOP third line so the ground, action, and people own the frame.',
    pixelSteps: [
      {
        label: 'Turn On the 3×3 Grid',
        path: 'Camera → Settings → More settings → Composition → Grid type → 3×3',
        tip: 'Two horizontal lines split your viewfinder into equal top, middle, and bottom bands.',
      },
      {
        label: 'Enforce the Top-Third Rule',
        path: 'Tilt slightly downward so the horizon rests on the TOP horizontal grid line',
        tip: 'Only drop the horizon to the bottom third line when the sky genuinely earns it.',
      },
      {
        label: 'Check the Four Edges',
        path: 'Scan top border before shooting: trim excess sky or blank ceiling until people fill the lower two-thirds',
        tip: 'If there is nothing interesting above their heads, you are hogging sky.',
      },
    ],
    evidenceBadImg: 'evidence/case-03-bad.webp',
    evidenceGoodImg: 'evidence/case-03-good.webp',
    evidenceBadCaption: '~92% vacant sky. The actual humans got banished to the footer.',
    evidenceGoodCaption: 'Horizon parked on the top third line. Friends finally exist at full scale.',
    interactive: 'crop-game',
    missionMode: 'single',
    missionBrief:
      'Pass the Sky Hog Crop Game by trimming the excess sky below 33% while keeping the friends band intact—then submit a real photo with skyRatio ≤ 42%.',
    checks: ['skyRatio', 'composition', 'sharpness'],
    thresholds: {
      minScore: 68,
      maxSkyRatio: 0.42,
    },
  },
  {
    id: 4,
    slug: 'dead-center-syndrome',
    caseCode: 'PCD-04',
    title: 'Dead-Center Syndrome',
    charge: 'Habitual Passport-Photo Framing',
    crimeSummary:
      'Parking every coffee cup, dog, landmark, and friend smack in the geometric center of the screen like a DMV renewal booth.',
    realLesson:
      'Dead-center subjects freeze eye movement and invite empty wasted margins on every side. Placing your primary subject on one of the four 3×3 grid intersections creates instant visual momentum and gives the background space to tell context.',
    pixelSteps: [
      {
        label: 'Keep 3×3 Grid Active',
        path: 'Camera → Settings → More settings → Composition → Grid type → 3×3',
        tip: 'Look for the four crosshair intersections—those are your power points.',
      },
      {
        label: 'Place Subject Off-Center',
        path: 'Shift the phone slightly so the main subject sits on a left or right vertical grid intersection',
        tip: 'Leave extra breathing room in the direction a person is facing or walking.',
      },
      {
        label: 'Tap to Focus + Lock',
        path: 'Tap the off-center subject directly on screen until the yellow focus ring appears',
        tip: 'Don’t assume auto-focus picked your subject once it leaves dead center.',
      },
    ],
    evidenceBadImg: 'evidence/case-04-bad.webp',
    evidenceGoodImg: 'evidence/case-04-good.webp',
    evidenceBadCaption: 'Static bullseye framing: DMV mugshot energy with dead air on both sides.',
    evidenceGoodCaption: 'Power-point placement: instant depth, direction, and storytelling.',
    interactive: 'thirds-game',
    missionMode: 'single',
    missionBrief:
      'Complete the Rule of Thirds Lock-On Game, then shoot and submit a sharp real-world photo with your subject seated near a 3×3 power point.',
    checks: ['composition', 'skyRatio', 'sharpness'],
    thresholds: {
      minScore: 66,
      minComposition: 52,
      maxSkyRatio: 0.58,
    },
  },
  {
    id: 5,
    slug: 'felony-digital-zoom',
    caseCode: 'PCD-05',
    title: 'Felony Digital Zoom',
    charge: 'Cruel & Unusual Pinch-Zooming to 17× Mush',
    crimeSummary:
      'Refusing to walk ten feet forward and instead pinching the screen until buildings and faces dissolve into crunchy watercolor static.',
    realLesson:
      'Digital pinch-zoom throws away real pixels and hallucinates edges with aggressive sharpening. On the Pixel 9 Pro XL, stick strictly to the dedicated optical-quality buttons—0.5× ultrawide, 1× main, 2× lossless crop, or the true 5× telephoto lens—or simply walk closer.',
    pixelSteps: [
      {
        label: 'Banish the Pinch Gesture',
        path: 'Camera → tap the round zoom pills only: 0.5× / 1× / 2× / 5×',
        tip: 'Never slide blindly into 10×–30× digital mush unless reading a distant street sign for directions.',
      },
      {
        label: 'Respect the 5× Periscope',
        path: 'Use 5× outdoors or in good light for razor-sharp compressed shots',
        tip: 'In dim rooms, 1× or 2× captures far more light with less noise than 5×.',
      },
      {
        label: 'Zoom With Your Feet',
        path: 'Take 3–5 physical steps closer before touching any zoom pill',
        tip: 'Real proximity always beats software interpolation.',
      },
    ],
    evidenceBadImg: 'evidence/case-05-bad.webp',
    evidenceGoodImg: 'evidence/case-05-good.webp',
    evidenceBadCaption: 'Pinch-zoomed to mush: jagged contours, oil-paint faces, heavy noise.',
    evidenceGoodCaption: 'Native optical stop (1×/2×/5×): crisp texture and clean flat surfaces.',
    interactive: 'lineup-zoom',
    missionMode: 'single',
    missionBrief:
      'Identify the guilty digital-zoom mush in the 2-round Lineup Game, then submit a crisp optical-stop photo (sharpness ≥ 60, noise ≤ 14).',
    checks: ['sharpness', 'noise', 'exposure'],
    thresholds: {
      minScore: 66,
      minSharpness: 60,
      maxNoise: 14,
    },
  },
  {
    id: 6,
    slug: 'silhouette-incident',
    caseCode: 'PCD-06',
    title: 'The Silhouette Incident',
    charge: 'Negligent Backlighting of Innocent Witnesses',
    crimeSummary:
      'Repeatedly placing friends in front of blazing windows and sunny skies so the camera exposes for the background and erases their faces into mystery outlines.',
    realLesson:
      'Phone meters hate extreme contrast between a bright window and a shaded face. Either turn around so light falls onto your subject’s face, or manually tap the face and pull up Brightness and Shadows using the Pixel 9 Pro XL’s exposure sliders before shooting.',
    pixelSteps: [
      {
        label: 'Reposition First',
        path: 'Pivot 180° so the window or sun sits behind YOU (lighting their face)',
        tip: 'Natural front-or-side light always beats fighting HDR sliders.',
      },
      {
        label: 'Tap the Subject’s Face',
        path: 'Tap directly on the face in the viewfinder to anchor focus and metering',
        tip: 'If the background is bright, the Pixel may still underexpose skin tones slightly.',
      },
      {
        label: 'Lift Brightness & Shadows',
        path: 'Tap subject → bottom-right controls icon → adjust Brightness & Shadows sliders',
        tip: 'Bring Shadows up just enough to reveal facial detail without blowing out the window to pure white.',
      },
    ],
    evidenceBadImg: 'evidence/case-06-bad.webp',
    evidenceGoodImg: 'evidence/case-06-good.webp',
    evidenceBadCaption: 'Backlit witness protection program: gorgeous window, pitch-black face.',
    evidenceGoodCaption: 'Properly lit & metered: balanced window glow with readable skin tone.',
    interactive: 'none',
    missionMode: 'single',
    missionBrief:
      'Photograph a person standing near a bright window or outdoor backlight with their face properly exposed—the lab meters the face against the background, so no crushed silhouettes and no radioactive blown highlights.',
    checks: ['exposure', 'sharpness', 'faces', 'backlight'],
    thresholds: {
      minScore: 65,
      requireFaces: true,
      maxBacklightGap: 45,
    },
  },
  {
    id: 7,
    slug: 'crimes-in-the-dark',
    caseCode: 'PCD-07',
    title: 'Crimes Committed in the Dark',
    charge: 'Reckless Shutter Abuse Under Low-Light Conditions',
    crimeSummary:
      'Mashing standard Photo mode in dim restaurants and night streets while waving both hands around, producing noisy, smeared evidence straight out of a haunted cave.',
    realLesson:
      'Night photography is a game of steady stillness and multi-frame stacking. Night Sight merges several exposures silently to crush grain and recover shadow detail—if you brace your body and hold still while the countdown ring finishes.',
    pixelSteps: [
      {
        label: 'Switch to Night Sight',
        path: 'Camera → bottom Photo carousel → swipe to Night Sight',
        tip: 'Use 1× main lens at night whenever possible; it drinks far more light than 0.5× or 5×.',
      },
      {
        label: 'Brace Against Something Solid',
        path: 'Pin elbows to your chest, lean on a wall/table, hold still until the ring fills',
        tip: 'Exhale gently before pressing shutter so your heartbeat doesn’t smear the exposure.',
      },
      {
        label: 'Bonus: Unlock Astro Mode',
        path: 'Night Sight → bottom-right controls icon → swipe to Astro (phone propped steady on a flat ledge)',
        tip: 'Wait for the shutter icon to turn into stars—ideal for night skies, never handheld.',
      },
    ],
    evidenceBadImg: 'evidence/case-07-bad.webp',
    evidenceGoodImg: 'evidence/case-07-good.webp',
    evidenceBadCaption: 'Handheld panic shot: streaky neon trails and thick gravel noise.',
    evidenceGoodCaption: 'Braced Night Sight: clean night tones, crisp edges, controlled glow.',
    interactive: 'none',
    missionMode: 'single',
    missionBrief:
      'Shoot a dim indoor, evening, or night scene using Night Sight while braced steady. The lab inspects grain at full resolution: beat noise ≤ 6 with crisp focus. Dark is fine—it is night.',
    checks: ['noise', 'sharpness', 'exposure'],
    thresholds: {
      minScore: 62,
      maxNoise: 6,
      nightMode: true,
    },
  },
  {
    id: 8,
    slug: 'closed-eyes-conspiracy',
    caseCode: 'PCD-08',
    title: 'The Closed-Eyes Conspiracy',
    charge: 'SIGNATURE CRIME — Felony Blink Timing & Refusal to Shoot Bursts',
    isSignatureCrime: true,
    crimeSummary:
      'The second pillar of Ali’s rap sheet: shooting exactly ONE rushed frame per hangout, virtually guaranteeing that at least half the group is caught mid-blink.',
    realLesson:
      'With three or more people in a shot, the odds someone is blinking on any single frame are shockingly high. Shoot 3–5 quick frames with Top Shot turned on—then use Best Take in Google Photos to swap every blinking face for a crisp, eyes-open frame from the same burst.',
    pixelSteps: [
      {
        label: 'Enable Top Shot',
        path: 'Camera → Settings → Top Shot → Auto or On',
        tip: 'Captures a short motion burst around your tap so you can rescue blinks after the fact.',
      },
      {
        label: 'Enable Frequent Faces',
        path: 'Camera → Settings → More settings → Frequent Faces → On',
        tip: 'Helps your Pixel prioritize keeping friends’ faces sharp and properly timed in bursts.',
      },
      {
        label: 'Shoot 3–5 Frames & Fix With Best Take',
        path: 'Tap shutter 3–5 times → Google Photos → Edit → Actions/Tools → Best Take',
        tip: 'Select the cleanest open-eyes expression for every person in the burst.',
      },
    ],
    evidenceBadImg: 'evidence/case-08-bad.webp',
    evidenceGoodImg: 'evidence/case-08-good.webp',
    evidenceBadCaption: 'Classic one-tap gamble: synchronized nap time in broad daylight.',
    evidenceGoodCaption: 'Burst + Best Take: every single person awake, focused, and thriving.',
    interactive: 'blinker-game',
    missionMode: 'single',
    missionBrief:
      'Clear 2 out of 3 rounds in the Blinker Reflex Game without snapping a blink—then submit a real photo of 1+ people with EVERY eye clearly open.',
    checks: ['faces', 'sharpness', 'exposure'],
    thresholds: {
      minScore: 70,
      requireFaces: true,
      forbidClosedEyes: true,
    },
  },
  {
    id: 9,
    slug: 'forehead-distortion',
    caseCode: 'PCD-09',
    title: 'Forehead Distortion & Up-the-Nose Shots',
    charge: 'Assault With an Ultrawide Lens at Close Range',
    crimeSummary:
      'Shoving the 0.5× ultrawide inches from someone’s chin, stretching foreheads into funnels and giving everyone an involuntary sinus exam.',
    realLesson:
      'Perspective distortion comes from distance, not just lens label. Standing super close with 0.5× exaggerates noses and chins while shrinking ears. Step back, hold the camera near eye level, and shoot in Portrait mode or Photo mode at 2× or 5× for natural, flattering facial proportions.',
    pixelSteps: [
      {
        label: 'Outlaw 0.5× Close-Ups',
        path: 'Never shoot faces close-up on 0.5× (save ultrawide for tight architecture or huge landscapes)',
        tip: 'Keep at least an arm’s length and a half between glass and human beings.',
      },
      {
        label: 'Switch to 2×/5× or Portrait Mode',
        path: 'Camera → Portrait mode OR Photo mode at 2× / 5× zoom pill',
        tip: 'Longer focal lengths compress background distraction and flatter facial geometry.',
      },
      {
        label: 'Match Eye Level',
        path: 'Hold the phone horizontally level with your subject’s eyes (no belly-button tilt upward)',
        tip: 'Slight step back + eye level instantly eliminates weird chin/forehead warp.',
      },
    ],
    evidenceBadImg: 'evidence/case-09-bad.webp',
    evidenceGoodImg: 'evidence/case-09-good.webp',
    evidenceBadCaption: 'Close 0.5× low angle: funhouse forehead warp and aggressive nostril tour.',
    evidenceGoodCaption: 'Eye-level 2×/5× portrait: balanced proportions, calm background.',
    interactive: 'lineup-portrait',
    missionMode: 'single',
    missionBrief:
      'Spot the guilty warped ultrawide portrait in the Lineup Game, then submit a flattering eye-level portrait (2× or Portrait mode, from a few feet back) with clean headroom and well-exposed faces. The lab checks camera angle and lens warp.',
    checks: ['faces', 'headroom', 'exposure', 'sharpness', 'distortion'],
    thresholds: {
      minScore: 68,
      requireFaces: true,
      requireHeadroom: true,
      maxFaceWidth: 0.55,
    },
  },
  {
    id: 10,
    slug: 'decapitation-files',
    caseCode: 'PCD-10',
    title: 'The Decapitation Files',
    charge: 'Gross Headroom Negligence & Forehead Amputation',
    crimeSummary:
      'Oscillating violently between donating 80% of the frame to sky and slicing cleanly through the top half of everyone’s scalp.',
    realLesson:
      'Great portraits balance breathing room above the head with purpose below it. On a 3×3 grid, park your subject’s eyes near the TOP horizontal line. That automatically leaves clean headroom above their hair while eliminating awkward blank sky overhead.',
    pixelSteps: [
      {
        label: 'Enable 3×3 Grid',
        path: 'Camera → Settings → More settings → Composition → Grid type → 3×3',
        tip: 'Use the upper horizontal line as your eye-line anchor.',
      },
      {
        label: 'Eyes on the Top Third',
        path: 'Raise/lower the lens until eyes rest near the upper third line with a slim margin above hair',
        tip: 'Never clip ears, hair tops, or foreheads against the top edge.',
      },
      {
        label: 'Kill Excess Headroom Too',
        path: 'Keep sky/wall space above the head modest (under half the frame)',
        tip: 'Goldilocks headroom: not chopped off, not orbiting Jupiter.',
      },
    ],
    evidenceBadImg: 'evidence/case-10-bad.webp',
    evidenceGoodImg: 'evidence/case-10-good.webp',
    evidenceBadCaption: 'Scalp shaved right at the border while dead floor hogs the lower third.',
    evidenceGoodCaption: 'Eyes on the top third: breathing room above hair, zero sky bloat.',
    interactive: 'lineup-crop',
    missionMode: 'single',
    missionBrief:
      'Pass the 2-round Headroom vs Sky-Hog Lineup, then submit a real portrait with intact heads (no cropping), eyes high, and skyRatio ≤ 48%.',
    checks: ['faces', 'headroom', 'skyRatio', 'composition'],
    thresholds: {
      minScore: 68,
      requireFaces: true,
      requireHeadroom: true,
      maxSkyRatio: 0.48,
    },
  },
  {
    id: 11,
    slug: 'get-closer-coward',
    caseCode: 'PCD-11',
    title: 'Get Closer, Coward',
    charge: 'Chronic Distance Avoidance & Refusal to Capture Texture',
    crimeSummary:
      'Standing four feet away from a flower, plate of food, or watch dial and calling the blurry speck in the middle "a cool detail shot."',
    realLesson:
      'The Pixel 9 Pro XL’s ultrawide doubles as a razor-sharp Macro Focus lens. Move boldly closer until the little flower icon switches on, keep your own shadow off the subject, and let real textures fill the frame.',
    pixelSteps: [
      {
        label: 'Turn Macro Focus to Auto',
        path: 'Camera → Settings → Macro Focus → Auto (or On)',
        tip: 'Auto switches cleanly to the 48MP ultrawide macro mode when you creep close.',
      },
      {
        label: 'Wait for the Flower Icon',
        path: 'Move within 2–5 cm of a textured object until the tiny flower badge lights up',
        tip: 'If the preview hunts focus, back up half a centimeter until edges snap crisp.',
      },
      {
        label: 'Watch Your Own Shadow',
        path: 'Angle slightly off-axis from the overhead light so your phone doesn’t block it',
        tip: 'Hold steady with two hands—at close distance, even tiny sway softens focus.',
      },
    ],
    evidenceBadImg: 'evidence/case-11-bad.webp',
    evidenceGoodImg: 'evidence/case-11-good.webp',
    evidenceBadCaption: 'Shot from another postal code: tiny subject buried in table clutter.',
    evidenceGoodCaption: 'True Macro Focus: espresso crema bubbles and latte foam jumping off the screen.',
    interactive: 'none',
    missionMode: 'single',
    missionBrief:
      'Turn on Macro Focus and shoot a bold close-up of a textured subject (leaf, fabric weave, coffee crema, flower, or coin) without casting your phone’s shadow on it.',
    checks: ['macroDetail', 'sharpness', 'exposure'],
    thresholds: {
      minScore: 66,
      minMacroDetail: 45,
      minSharpness: 65,
    },
  },
  {
    id: 12,
    slug: 'light-is-the-boss',
    caseCode: 'PCD-12',
    title: 'Light Is the Real Crime Boss',
    charge: 'FINAL EXAM — Grand Synthesis & Failure to Appear in Own Photos',
    crimeSummary:
      'After eleven convictions, one truth remains: harsh overhead bulbs destroy mood, bad habits creep back in groups, and Ali still hides behind the shutter instead of joining the frame.',
    realLesson:
      'Camera settings fix accidents; great light makes magic. Soft directional light—window light or golden hour—flatters every subject automatically. Pair it with disciplined framing, zero blinks, and the Pixel 9 Pro XL’s Add Me mode so the photographer finally makes it into the memory.',
    pixelSteps: [
      {
        label: 'Hunt Golden Hour or Window Light',
        path: 'Position your subject beside a large window or shoot near sunrise/sunset at a 45° angle',
        tip: 'Turn off harsh overhead yellow kitchen bulbs when window light is available.',
      },
      {
        label: 'Use Add Me for Group Photos',
        path: 'Camera → bottom Photo carousel → Add Me → shoot the group, swap roles, merge both frames',
        tip: 'Finally gets Ali into a group photo without handing the phone to a stranger.',
      },
      {
        label: 'Finish Gently in Google Photos',
        path: 'Google Photos → Edit → Tools → subtle Photo Unblur / Portrait Light if needed',
        tip: 'Keep edits tasteful—clean light in-camera beats heavy post-processing every time.',
      },
    ],
    evidenceBadImg: 'evidence/case-12-bad.webp',
    evidenceGoodImg: 'evidence/case-12-good.webp',
    evidenceBadCaption: 'Harsh overhead midday sun: deep eye shadows, flat glare, lifeless contrast.',
    evidenceGoodCaption: 'Golden-hour warm side light: clean thirds, crisp glow, everyone wide awake.',
    interactive: 'none',
    missionMode: 'single',
    missionBrief:
      'Final Exam: submit ONE banger photo of people in soft window light, open shade, or golden hour that clears EVERY check—soft light on faces (no harsh midday shadows), sharp, properly exposed, no thumb, skyRatio ≤ 45%, and zero closed eyes.',
    checks: ['sharpness', 'exposure', 'skyRatio', 'composition', 'thumb', 'faces', 'lightQuality'],
    thresholds: {
      minScore: 76,
      maxSkyRatio: 0.45,
      forbidClosedEyes: true,
      maxFaceContrast: 0.53,
    },
  },
];

export function getCaseById(id: number): CaseDef | undefined {
  return CASES.find((c) => c.id === id);
}

export const JUDGE_GRADUATION_NOTE =
  'To Defendant Ali Fagfri — By the power vested in this Court (and a visibly relieved Google Pixel 9 Pro XL), I hereby declare your photographic record expunged. Twelve brutal cases ago, you treated every horizon like a waterslide, donated 80% of every frame to vacant sky, and photographed blinks with the precision of a sleep-study technician. Today, your glass is clean, your lines are level, your subjects keep their foreheads AND their eyelids, and the light finally hits the right side of their faces. Go forth, use the 3×3 grid, zoom with your feet, fire off Add Me so you actually appear in the memories, and may your group chat never again be forced to pinch-zoom into the bottom ten pixels of a cloud photo. Court adjourned. You have officially earned the right to touch a camera. — The Honourable Judge Baba Gemini';
