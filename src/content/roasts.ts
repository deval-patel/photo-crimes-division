import type { RoastCrimeKey, RoastContext } from '../types';

export { type RoastCrimeKey, type RoastContext } from '../types';

const ROAST_BANK: Record<RoastCrimeKey, string[]> = {
  SKY_HOG: [
    'The Court asked for a portrait, Ali, and you submitted a real-estate brochure for the ozone layer. {skyPct}% empty sky while the humans live like ants in the footer.',
    'That frame is {skyPct}% vacant atmosphere and 100% disrespect to a Pixel 9 Pro XL. Tilt the phone down before the clouds start charging you rent.',
    'Judge Baba Gemini does not need a meteorological report on Thursday afternoon. {skyPct}% sky? Your friends got banished to the bottom pixel margin like fine print.',
    'Ah, the signature Ali Fagfri special: {skyPct}% blank sky, zero narrative, and subjects desperately clinging to the bottom edge of the screen like a falling ledge.',
    'You brought a 50MP flagship sensor to a hangout and donated {skyPct}% of the pixels to literally nothing. NASA gets better framing on accidental rover photos.',
    'This isn’t minimalism, Defendant—it’s Aggravated Sky Hogging in broad daylight. With {skyPct}% ceiling or sky, the ceiling fan deserves a credit in the EXIF data.',
    'Incredible vertical restraint: you almost accidentally included the ground. {skyPct}% empty air means the sky just won custody of your entire photo library.',
    'Google engineers spent billions tuning HDR+ on the Pixel 9 Pro XL, and you aimed it straight at {skyPct}% beige nothingness. Point the glass where the people are.',
    'If there were an Oscar for Most Aggressive Empty Top Margin, you’d sweep it with {skyPct}%. Put the horizon on the top third line, not the witness stand floor.',
    'Exhibit A shows {skyPct}% unprovoked sky. Unless a meteor is actively descending in the upper frame, there is zero legal justification for cropping humanity into a thumbnail.',
  ],

  CLOSED_EYES: [
    'Busted again: {closedPair} blinked right on cue. Your shutter timing is so cursed that eyelids shut purely out of self-defense when they hear the Pixel boot up.',
    'The Closed-Eyes Conspiracy continues unabated—caught mid-nap on camera: {closedPair}. Maybe they’re mourning the composition.',
    'Incredible consistency—{closedPair} caught mid-blink! Do you yell "Three, two, nap!" before pressing the shutter, or is this an accidental sleep-study archive?',
    'A Pixel 9 Pro XL has Top Shot AND Best Take in Google Photos, yet you still filed a courtroom exhibit featuring {closedPair} astral-projecting behind shut eyelids.',
    'Record scratched. Zero awareness, zero open eyelids—{closedPair} got frozen mid-blink like a buffering Zoom call. Shoot a burst and pick an open frame.',
    'Judge Baba Gemini hereby charges you with Felony Blink Timing. {closedPair} shut down faster than a browser tab when the boss walks by.',
    'Why stop at one ruined frame when you can immortalize {closedPair} mid-sneeze? Turn on Top Shot right now before your friends start wearing painted-on eyes.',
    'This isn’t a group photo, it’s a documentary about synchronized blinking: {closedPair} missed the moment by roughly 180 milliseconds of pure Ali Fagfri chaos.',
    'Half a second later and everyone would be conscious. Instead, {closedPair} got preserved for posterity like Victorian post-mortem portraits. Check Best Take, hero.',
    'Every phone camera in history waits for a smile. Yours waits for {closedPair} to lose the staring contest. Five frames and one tap of Best Take—that’s the bail condition.',
  ],

  NO_FACE: [
    'Where is the witness, Ali? The Court ordered a photo WITH human beings in it, not a liminal-space crime scene where everyone fled before the shutter dropped.',
    'Zero detectable faces. Either your subjects sprinted out of frame to dodge another sky-hog shot, or you accidentally photographed the drywall while lecturing someone.',
    'Face detector returned an empty courtroom. Did the Pixel 9 Pro XL aim at a chair, a wall, or the tragic back of somebody’s elbow?',
    'This docket requires a recognizable human face, not a mystery thriller clue. Point the 50MP lens at someone’s actual front side and try again.',
    'Not a single face detected. Great news: nobody blinked. Bad news: you forgot the fundamental requirement of taking a photo of a person.',
    'You submitted an empty witness box. Unless the invisible man is testifying today, step back around to the front of your subject and lock focus.',
    'Even the Pixel’s Frequent Faces AI stared at this image in silence and filed for early retirement. Put a human face inside the frame, Counselor.',
    'Zero faces, zero alibi. Next time, confirm the viewfinder has an actual person looking back before you mash the white circle like an elevator button.',
  ],

  BLUR: [
    'Did you take this photo during a minor earthquake, or while sprinting away from a wasp? Everything in this frame looks smeared with warm butter.',
    'A Pixel 9 Pro XL has optical image stabilization, laser autofocus, and a flagship processor—and you still defeated all three by shooting with jazz hands.',
    'This image is so blurry it legally qualifies as an impressionist oil painting. Wipe the lens, brace your elbows, and stop treating the shutter like a trampoline.',
    'Witness testimony says there used to be sharp edges in this scene before your greasy visor and shaky wrists turned reality into soup.',
    'The sharpness meter just dropped straight through the courtroom floorboards. Either your lens hasn’t met a microfiber cloth since launch day, or you sneezed mid-tap.',
    'Vaseline-on-the-lens glamour died in 1994, Ali. Clean all three rear glass domes, hold still for half a second, and give autofocus a fighting chance.',
    'Security cameras from a gas station in 2006 are laughing at this resolution. Hold the phone with two hands and exhale before pressing the shutter.',
    'Your photo has fewer crisp edges than a melted marshmallow. That blur isn’t "motion storytelling"—it’s assault on a flagship sensor.',
  ],

  DRUNK_HORIZON: [
    'The horizon is leaning {tiltDeg}° sideways. Did you frame this shot while standing on a capsizing ferry, or does your phone just refuse to respect gravity?',
    'A {tiltDeg}° tilt! Judge Baba Gemini had to crack their neck just to inspect Exhibit A. Even the architecture is sliding toward the exit.',
    'Gravity is not optional, Defendant. At {tiltDeg}° off level, the ocean in your photo is actively draining out of the left side of the screen.',
    'You tilted the horizon {tiltDeg}° for absolutely zero artistic reward. Turn on Framing hints in Settings and wait for the yellow and white bars to kiss and buzz.',
    'Unless you’re shooting a low-budget villain lair from a 2003 action movie, a {tiltDeg}° Dutch angle is an indictable offense against the public peace.',
    'Measured lean: {tiltDeg}°. Your Pixel 9 Pro XL literally draws a built-in spirit level in the middle of the viewfinder and you still ignored it like a terms-of-service page.',
    'That floor is pitching at {tiltDeg}°—three more degrees and the furniture starts sliding out of frame. Square up your wrists and straighten the docket.',
    'The Court awards minus ten points for equilibrium. {tiltDeg}° crooked makes every wall look like it’s quietly giving up on structural engineering.',
  ],

  DEAD_CENTER: [
    'Plunked smack in the dead center like a DMV passport renewal. Your Pixel has a 3×3 grid for a reason, Ali—try letting your subject live on a power point.',
    'Dead-center bullseye framing strikes again. This looks less like a photograph and more like a target reticle waiting for a missile strike.',
    'Congratulations on finding the exact midpoint of the rectangle! Unfortunately, you are not shooting mugshots for the county sheriff—move it to a thirds intersection.',
    'Every single rule of visual tension just yawned and fell asleep. Putting the subject dead center with flat background air gives pure corporate ID badge energy.',
    'You have four glowing rule-of-thirds intersections begging for attention, and you parked the subject straight in the middle like an uninspired mall Santa photo.',
    'Unless you are filming a Wes Anderson movie with a symmetrical crew and a budget of forty million dollars, stop defaulting to dead-center framing.',
    'Safe, square, dead center, zero pulse. Shift two steps left, drop the subject onto a 3×3 line intersection, and watch the frame wake up.',
    'The Grid Type setting exists right inside More settings → Composition. Use it before the Court legally downgrades you to a disposable wedding camera.',
  ],

  UNDEREXPOSED: [
    'Judge Baba Gemini had to crank screen brightness to 100% and squint through a welding mask just to confirm this file isn’t a corrupted black PNG.',
    'Did you shoot this inside a closed backpack? The shadows are so crushed this photo could double as a screen-off battery test.',
    'Exposure is sitting in a basement without a flashlight. Tap your subject on the Pixel screen, open the bottom-right controls icon, and nudge Brightness and Shadows up.',
    'You placed the brightest light behind the subject and handed the camera a hostage note. Stop making silhouettes unless you’re pitching a spy movie poster.',
    'This frame owes the electric company money. Half the pixels collapsed into pitch black—turn toward the window or let Night Sight rescue the darkness.',
    'A Pixel 9 Pro XL can practically see in a cave, yet you still managed to bury the entire scene in coal-mine shadows. Find real light, not a broom closet.',
    'The histogram is huddled in the left corner shivering for warmth. Step into better light, tap the face to meter properly, and stop hiding the details.',
    'Congratulations, you invented Stealth Photography: zero light, zero texture, zero evidence anything happened. Flip the room around so the light hits the front.',
  ],

  OVEREXPOSED: [
    'My retinas filed a restraining order. The highlights are so brutally nuked this image looks like a flashbang went off inside the viewfinder.',
    'Pure nuclear white! You didn’t photograph the scene, Ali—you vaporized every bit of skin texture and sky detail into a blinding sheet of photocopy paper.',
    'Blown-out highlights everywhere. The Pixel’s HDR pipeline fought like a gladiator and still got buried under raw afternoon glare.',
    'Lower the sun, drop the Brightness slider in the bottom-right controls menu, and tap the bright area to expose correctly. This isn’t a solar flare test.',
    'Half of this image hit maximum white (255, 255, 255) and clocked out for lunch. Once highlights clip this hard, not even courtroom magic brings them back.',
    'If you wanted pure blank brightness, you could have just taken a screenshot of a new Google Doc. Dial back the exposure before the pixels melt.',
    'Warning: viewer discretion advised for dry eyes. Your highlights are hotter than a July dashboard—drag that brightness control down and protect the texture.',
    'This shot has more radioactive white patches than an over-bleached laundry accident. Step into open shade and let the sensor breathe.',
  ],

  THUMB: [
    'EXHIBIT A: A fleshy fingertip creeping in from the corner like the villain in a low-budget horror film. Hold the phone by the edges, not the glass!',
    'Nice cameo by your thumb! Did it sign a model release form, or is it just freeloading in the corner of your flagship camera bar?',
    'A solid chunk of the Pixel 9 Pro XL’s triple-lens visor just got hijacked by your own hand. Slide those fingers clear of the dark bar before you press shoot.',
    'Classic rookie sabotage: dark, blurry thumb photobombing the corner. That’s not a natural vignette—it’s proof your grip needs probation.',
    'The Court identifies a suspicious soft-focus meat blob guarding the frame edge. Check the preview corners, tuck your index finger, and shoot cleanly.',
    'You paid for three precision camera lenses and used one of them as a fingerprint scanner. Keep your grip on the metal rail, off the glass.',
    'Wait—is that an artistic dark shadow or the edge of your knuckle? Spoiler: it’s your knuckle. Reposition your hand before pressing the shutter.',
    'Your thumb has now appeared in more frames than half the people in your contacts list. Clear the visor edge and let the lens see the room.',
  ],

  NOISY: [
    'This image is so grainy it looks like it was faxed over a dial-up modem in 1998. Did you pinch-zoom to 17× in the dark again?',
    'Digital confetti everywhere. Whatever happened to using optical stops (0.5×, 1×, 2×, 5×) and Night Sight instead of feeding the sensor raw sandpaper?',
    'Your Pixel’s 48MP telephoto is sitting right there begging to be tapped, and you chose crunchy digital zoom mush with bonus ISO static.',
    'So much noise in the flat areas the Court can practically hear the TV snow humming. Brace your elbows, switch to Night Sight, or walk three steps closer.',
    'That grain isn’t "vintage 35mm film vibes"—it’s desperate digital sharpening screaming for photons. Give the lens real light or use the native 5× button.',
    'If I zoomed in any closer on these pixels, I’d start playing Minecraft. Use optical stops, drop the pinch-zoom habit, and stop torturing the shadows.',
    'Every smooth surface in this shot looks like crushed gravel. Quit maxing out digital zoom indoors—legs are free, optical zoom is clean, excuses are denied.',
    'The forensics lab ran a noise scan and mistook your background wall for an oil-spattered chalkboard. Switch to Night Sight and hold still.',
  ],

  HEAD_CROPPED: [
    'Scalp violation! You sliced right across the top of the forehead like a rogue barber running late for lunch. Leave clean headroom above the crown.',
    'Why is the subject’s forehead missing while there’s half an acre of useless table at the bottom? Stop treating human hairlines as optional trim.',
    'The Decapitation Files just gained a fresh exhibit. Drop the phone angle slightly and park their eyes near the top third line—whole head included.',
    'You either give someone 75% empty sky OR lob off the top of their skull. There is a glorious middle ground called "normal headroom"—try visiting it.',
    'Judge Baba Gemini refuses to acquit a photo missing its own crown. Step back half a pace so the ears, forehead, and hairline all make the court roster.',
    'Chopping the top edge of the head makes every portrait look cramped and claustrophobic. Tilt down a hair and give the top of the subject breathing room.',
    'First you hog the sky, now you amputate the scalp. Aim for eyes on the upper third line and stop shaving foreheads with the viewport border.',
    'Unless your subject signed a waiver allowing top-border decapitation, reframe immediately with actual space above their head.',
  ],

  TOO_FAR: [
    'Back up any further and you’ll need satellite telemetry to prove you took this photo. Get closer, coward—the subject shouldn’t need a magnifying glass.',
    'Zoom with your feet! You’re standing in another zip code shooting tiny blurry texture blobs when a flagship Macro Focus mode is sitting inside your phone.',
    'Even the forensic microscope couldn’t find compelling detail in the center frame. Take three brave steps closer and wait for the little flower icon to pop up.',
    'This isn’t an establishing shot for a documentary—it’s a close-up challenge. Don’t be shy, close the distance, and avoid blocking your own light.',
    'The subject occupies roughly four percent of the frame and zero percent of the viewer’s interest. Move in until textures actually jump off the screen.',
    'You’re standing way too far away from the story. Step forward until the Pixel automatically kicks into Macro Focus, hold steady, and fill the damn frame.',
    'Social distancing rules ended years ago—especially for objects and textures. Get close enough that the edges carry real detail instead of distant mush.',
    'If the viewer has to pinch-zoom into your photo just to figure out what the subject is, the framing already failed. Walk closer and commit.',
  ],

  BACKLIT: [
    'You put the sun BEHIND your subject and called it a portrait. The Court has received a pitch-black cardboard cutout with a glowing halo. Witness protection has never been this effective.',
    'That’s not a person, that’s a shadow puppet. The sky got a perfect exposure and your friend got the lighting budget of a hostage video.',
    'Congratulations on photographing the brightest window in the building and a mysterious silhouette standing in front of it. Turn around, Ali—light goes ON the face, not behind it.',
    'The background is exposed like a magazine cover; the actual human is a black hole with shoulders. Tap the face before you shoot—the Pixel literally asks you to.',
    'Judge Baba Gemini can’t identify the suspect in your own photo. You backlit them so hard this exhibit doubles as an anonymous tip line.',
    'Rule one of light: it should hit the thing you care about. You aimed the sun straight into the lens and left your subject as a dark smudge on a beautiful sky.',
    'This is a silhouette, not a portrait. Unless your friend is entering the witness relocation program, rotate 180° so the light is on their face.',
    'The Shadows slider exists. Tap-to-expose exists. Walking two steps sideways exists. You chose none of them and delivered a human-shaped eclipse.',
  ],
  WARPED: [
    'Ultrawide, arm’s length, camera below the chin—you didn’t take a portrait, you took a fisheye survey of nostrils. The 0.5× lens is for buildings, not faces.',
    'That lens stretched the face like a funhouse mirror. Everything nearest the camera is gigantic. Step back, zoom to 2×, and stop giving foreheads their own postcode.',
    'You held the phone so close and so low the Court can count nose hairs. Raise it to eye level and back off before the next exhibit is an MRI.',
    'Wide-angle up close is a crime against proportions. The center of the face is inflating like a balloon while the ears flee to the edges of the frame.',
    'This is the classic up-the-nose special: low angle, wide lens, zero mercy. Portrait mode at 2× from a few feet away exists for exactly this reason.',
    'Pixel gave you a 5× telephoto and a Portrait mode and you picked the lens that bends reality. The face is warped; the verdict is not.',
    'Distortion this bad should come with a carnival ticket. Distance flattens faces—so get distance, then zoom in. It’s free.',
    'The camera was so close the subject’s nose got top billing. Back up, zoom in, shoot at eye level. Faces look like faces again. Magic.',
  ],
  HARSH_LIGHT: [
    'High-noon sun straight overhead: raccoon eye sockets, glowing forehead, squinting witnesses. You didn’t photograph a moment, you photographed an interrogation lamp.',
    'Harsh midday light turned every face into a contrast chart. Half blinding highlight, half black shadow, zero flattering. Move into the shade, Ali—it’s right there.',
    'The Court sees deep eye-socket shadows and a nose casting a sundial on the cheek. That light is free and it is terrible. Find open shade or wait for golden hour.',
    'Your subjects are squinting like they owe the sun money. Turn them so the light comes from the side, or step under a tree. Instant upgrade, no charge.',
    'This exhibit has the lighting quality of a parking lot at 1 PM. Hard shadows everywhere. Shade, window light, or golden hour—pick literally any of them.',
    'Overhead sun carved shadows into every face like a crime-scene outline. Soft light makes people look good; you chose the opposite on purpose, apparently.',
    'Contrast so harsh the highlights are screaming and the shadows have gone silent. Two steps into shade and the faces would have actually been visible.',
    'Bright isn’t the same as good. That brutal top-down light gave everyone dark eye sockets and shiny foreheads. Light is the real crime boss—and you hired the worst one.',
  ],
  LOW_SCORE: [
    'Look at that forensic score. Judge Baba Gemini is genuinely tempted to confiscate the Pixel 9 Pro XL and issue you a charcoal pencil and a legal pad.',
    'Not a single check passed cleanly—this is a multi-count photography pileup. Take a breath, read the Pixel fix below, wipe the lens, and shoot like you mean it.',
    'Ouch. Your image just tripped over sharpness, framing, AND dignity on the way into the evidence locker. Follow the checklist and come back with real pixels.',
    'That wasn’t a photograph, Ali, that was an accidental button press inside a jacket pocket. Reset your stance, frame consciously, and try again.',
    'Even autocorrect can’t salvage a shot this lost. You own one of the sharpest phone cameras ever built—stop operating it like a blindfolded potato.',
    'Verdict: overwhelmingly guilty of wasting perfectly good sunlight and silicon. Review the failed rows below and retake with intent.',
    'This exhibit scored lower than an accidental lock-screen screenshot of the ceiling. Clean visor, level horizon, decent light—one rule at a time.',
    'The Lab didn’t even need the heavy artillery to flag this one. Fix the highlighted crime below and show the Court you’re actually reading the briefs.',
  ],

  PASS_BARELY: [
    'Acquitted—by the skin of a cracked screen protector. You cleared the bar, Ali, though the Court is still keeping your bail money on standby.',
    'Technical pass! Not gallery art, not a total disaster either. You squeaked across the line like a parallel park that barely misses the curb.',
    'The stamp says ACQUITTED, so take the win—just don’t let it go to your head. You’re still one lazy blink away from backsliding into Sky Hog territory.',
    'Barely legal framing, Defendant! It clears the minimum docket standard, which honestly puts it in the top 5% of your historical camera roll.',
    'Judge Baba Gemini squinted, grumbled, tapped the gavel twice, and sighed: "Fine. Passed." Next case—and keep that momentum sharp.',
    'Pass granted on probation. The flaws are quiet enough to slide past this charge, though a real critic would still raise one suspicious eyebrow.',
    'Scraped through! Your Pixel 9 Pro XL just breathed a fragile sigh of relief knowing today wasn’t another crime scene.',
    'Not pretty, not criminal. You hit the checklist, stayed off the worst sins, and earned a grudging acquittal stamp.',
  ],

  PASS_SOLID: [
    'Well, well—look who finally stopped sabotaging their own flagship phone. Clean framing, legit execution, ACQUITTED without hesitation.',
    'Strong exhibit, Defendant! Sharp, balanced, and actually aimed at the subject instead of the stratosphere. The Court is mildly shocked and genuinely proud.',
    'That is a genuinely good photograph. Notice how much better things look when the sky stays modest, the horizon behaves, and everyone keeps their eyes open?',
    'ACQUITTED with style! Send that one to the group chat immediately before anyone forgets what competent photography from your camera roll looks like.',
    'Solid work, Ali. You actually leveraged the Pixel 9 Pro XL instead of fighting against it. Keep stacking evidence like this and you’ll walk free.',
    'Clean exposure, disciplined framing, zero forensic alarms. Judge Baba Gemini is lowering the gavel with rare, slightly suspicious approval.',
    'Now we’re cooking! That frame has intention, clarity, and breathing room. Whoever stole Ali’s phone to take this shot deserves a raise.',
    'Approved for public viewing without a warning label. A clear, confident pass that puts old habits squarely in the evidence incinerator.',
  ],

  PASS_LEGEND: [
    'Stop the press—STOP THE COURT. Did Ali Fagfri just drop a legitimate banger? Crisp focus, killer framing, zero nonsense. Frame this immediately.',
    'Absolute museum piece. The Honourable Judge Baba Gemini is actually speechless—and considering how much roasting is in this file, that’s historic.',
    'FLAWLESS ACQUITTAL. That right there is why the Pixel 9 Pro XL exists. Print it, hang it, and retire the phrase "sorry my camera is weird" forever.',
    'Top-tier lens work! Every forensic metric just lit up green like a holiday skyline. If you shot this consistently, this entire division would shut down.',
    'Hall-of-fame redemption arc! Sky disciplined, exposure dialed, sharpness singing. You didn’t just pass the case—you dunked on the entire docket.',
    'Stand down, bailiff—let the defendant keep the phone. That shot actually looks like someone hired a real photographer with working wrists.',
    'Pure cinema. Even the Court’s most ruthless roast script just ran out of ammunition. Mark the calendar, because this exhibit is spotless.',
    'Exceptional craft, Ali. You respected the light, nailed the frame, and gave every pixel a real job. Take a bow and print that acquittal.',
  ],
};

const keyCursor: Partial<Record<RoastCrimeKey, number>> = {};

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function formatClosedPair(ctx?: RoastContext): string {
  const hasClosed =
    typeof ctx?.closedCount === 'number' && Number.isFinite(ctx.closedCount);
  const hasTotal =
    typeof ctx?.totalFaces === 'number' && Number.isFinite(ctx.totalFaces);

  if (hasClosed && hasTotal) {
    const total = Math.max(1, Math.round(ctx!.totalFaces!));
    const closed = Math.max(0, Math.min(total, Math.round(ctx!.closedCount!)));
    if (closed === total && total === 1) return 'the lone subject';
    if (closed === total) return total === 2 ? 'both subjects' : `all ${total} subjects`;
    return `${closed} out of ${total} subjects`;
  }
  if (hasClosed) {
    const closed = Math.max(1, Math.round(ctx!.closedCount!));
    return closed === 1 ? '1 subject' : `${closed} subjects`;
  }
  if (hasTotal) {
    const total = Math.max(1, Math.round(ctx!.totalFaces!));
    return total === 1 ? 'your lone subject' : `too many of the ${total} subjects`;
  }
  return 'multiple subjects';
}

function interpolate(template: string, ctx?: RoastContext): string {
  const skyPct =
    typeof ctx?.skyPct === 'number' && Number.isFinite(ctx.skyPct)
      ? String(Math.max(0, Math.min(100, Math.round(ctx.skyPct))))
      : '75';
  const closedCount =
    typeof ctx?.closedCount === 'number' && Number.isFinite(ctx.closedCount)
      ? String(Math.max(1, Math.round(ctx.closedCount)))
      : 'multiple';
  const totalFaces =
    typeof ctx?.totalFaces === 'number' && Number.isFinite(ctx.totalFaces)
      ? String(Math.max(1, Math.round(ctx.totalFaces)))
      : 'several';
  const tiltDeg =
    typeof ctx?.tiltDeg === 'number' && Number.isFinite(ctx.tiltDeg)
      ? Math.abs(ctx.tiltDeg).toFixed(1)
      : '8.0';
  const closedPair = formatClosedPair(ctx);

  const capClosed = closedPair.charAt(0).toUpperCase() + closedPair.slice(1);
  return template
    .replaceAll('. {closedPair}', `. ${capClosed}`)
    .replaceAll('! {closedPair}', `! ${capClosed}`)
    .replaceAll('? {closedPair}', `? ${capClosed}`)
    .replace(/^\{closedPair\}/, capClosed)
    .replaceAll('{closedPair}', closedPair)
    .replaceAll('{skyPct}', skyPct)
    .replaceAll('{closedCount}', closedCount)
    .replaceAll('{totalFaces}', totalFaces)
    .replaceAll('{tiltDeg}', tiltDeg);
}

export function pickRoast(
  crimeKey: RoastCrimeKey,
  score: number,
  ctx?: RoastContext,
): string {
  const pool = ROAST_BANK[crimeKey] ?? ROAST_BANK.LOW_SCORE;
  const safeScore = Number.isFinite(score) ? Math.round(score) : 0;
  const seed = hashString(
    `${crimeKey}:${safeScore}:${ctx?.skyPct ?? ''}:${ctx?.closedCount ?? ''}:${ctx?.totalFaces ?? ''}:${ctx?.tiltDeg ?? ''}`,
  );
  const currentOffset = keyCursor[crimeKey] ?? 0;
  const index = (seed + currentOffset) % pool.length;
  keyCursor[crimeKey] = (currentOffset + 1) % pool.length;

  return interpolate(pool[index], ctx);
}
