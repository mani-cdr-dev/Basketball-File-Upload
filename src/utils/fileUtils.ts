export interface Point2D {
  x: number;
  y: number;
}

export interface FileBadgeInfo {
  label: string;
  color: string;
}

export interface ArcParticle {
  id: number;
  x: number;
  y: number;
  size: number;
  opacity: number;
  delay: number;
}

export interface ShotGeometry {
  start: Point2D;
  control: Point2D;
  rimEntry: Point2D;
  netExit: Point2D;
}

/**
 * Formats a byte count into a clean human-readable string (e.g. "2.4 MB", "412 KB").
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb.toFixed(1)} MB`;
  }
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

/**
 * Extracts a short uppercase badge label and accent color from a filename.
 * Defaults to the signature red "PDF" badge for PDF documents and untyped files.
 */
export function getFileBadgeInfo(filename: string): FileBadgeInfo {
  const trimmed = filename.trim();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === trimmed.length - 1) {
    return { label: 'PDF', color: '#e03e3e' };
  }

  const ext = trimmed.slice(lastDot + 1).toUpperCase().slice(0, 4);
  switch (ext) {
    case 'PDF':
      return { label: 'PDF', color: '#e03e3e' };
    case 'PNG':
    case 'JPG':
    case 'JPEG':
    case 'WEBP':
    case 'SVG':
      return { label: ext === 'JPEG' ? 'JPG' : ext, color: '#e85d2a' };
    case 'DOC':
    case 'DOCX':
      return { label: 'DOC', color: '#2b6cb0' };
    case 'XLS':
    case 'XLSX':
    case 'CSV':
      return { label: ext === 'XLSX' ? 'XLS' : ext, color: '#218c54' };
    case 'ZIP':
    case 'RAR':
      return { label: ext, color: '#6b46c1' };
    case 'TXT':
    case 'MD':
      return { label: ext, color: '#4a5568' };
    default:
      return { label: ext, color: '#e03e3e' };
  }
}

/**
 * Evaluates a point on a quadratic Bezier curve WITHOUT clamping t. Values of t above 1 continue
 * the same parabola past its end point (used for shots that sail past the hoop).
 */
export function evaluateQuadratic(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  t: number
): Point2D {
  const inv = 1 - t;
  return {
    x: inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
    y: inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
  };
}

/**
 * Evaluates a point along a quadratic Bezier curve for parameter t in [0, 1].
 */
export function computeQuadraticPoint(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  t: number
): Point2D {
  const clamped = Math.max(0, Math.min(1, t));
  return evaluateQuadratic(p0, p1, p2, clamped);
}

/**
 * Computes the basketball shot geometry from a launch point into the hoop rim and through the net.
 * Accepts an optional slingshot pull offset so dragging the file dynamically bends the arc.
 */
export function computeShotGeometry(
  start: Point2D,
  rimCenter: Point2D,
  netHeight: number,
  pullOffset: Point2D = { x: 0, y: 0 }
): ShotGeometry {
  // Aim peak high above the left shoulder of the dropzone/backboard for a natural basketball arc
  const peakLift = Math.max(210, Math.abs(start.y - rimCenter.y) * 0.92);
  const control: Point2D = {
    x: start.x + (rimCenter.x - start.x) * 0.42 - pullOffset.x * 0.35,
    y: Math.min(start.y, rimCenter.y) - peakLift - Math.max(0, pullOffset.y) * 0.35,
  };

  return {
    start: {
      x: start.x + pullOffset.x,
      y: start.y + pullOffset.y,
    },
    control,
    rimEntry: {
      x: rimCenter.x,
      y: rimCenter.y - 6,
    },
    netExit: {
      x: rimCenter.x,
      y: rimCenter.y + netHeight + 34,
    },
  };
}

/**
 * Generates curved orange trajectory particles matching the dotted arc in the reference video.
 * Uses subtle deterministic pseudo-random jitter so particles look organic without flickering.
 */
export function generateArcParticles(
  geometry: ShotGeometry,
  count = 10,
  seed = 7
): ArcParticle[] {
  const particles: ArcParticle[] = [];
  for (let i = 0; i < count; i++) {
    // Spread from t = 0.08 to t = 0.96 along the parabolic arc into the rim
    const t = 0.08 + (i / Math.max(1, count - 1)) * 0.88;
    const base = computeQuadraticPoint(
      geometry.start,
      geometry.control,
      geometry.rimEntry,
      t
    );

    // Subtle deterministic variation in offset, size, and opacity
    const wave = Math.sin((i + 1) * 1.9 + seed) * 2.4;
    const waveY = Math.cos((i + 1) * 2.3 + seed) * 2.0;

    // Larger near launch/apex, tapering gracefully as they curve into the rim
    const taper = 1 - Math.abs(t - 0.36) * 0.44;
    const size = Number((5.6 + taper * 3.4 + (i % 2 === 0 ? 0.45 : -0.35)).toFixed(2));
    const opacity = Number((0.62 + (1 - t * 0.34) * 0.32).toFixed(2));

    particles.push({
      id: i,
      x: Number((base.x + wave).toFixed(1)),
      y: Number((base.y + waveY).toFixed(1)),
      size,
      opacity,
      delay: Number((i * 0.055).toFixed(3)),
    });
  }
  return particles;
}

/* ==========================================================================
   Slingshot aiming model
   The player drags the staged file BACK (down/left) like a slingshot and releases.
   Pull left  -> the shot lands further right.
   Pull down  -> more power: a higher arc that also lands a little further right.
   All numbers are relative to the hoop rim, so the sweet spot is the same at every viewport size.
   ========================================================================== */

export const AIM = {
  /** Longest slingshot pull, in px. */
  maxPull: 108,
  /** A release with a shorter pull than this is treated as a click and does not shoot. */
  minPullToShoot: 12,
  /** Pull that sends the file through the exact centre of the rim. */
  idealPull: { x: -34, y: 66 } as Point2D,
  /** Landing shift (px at rim height) per px of horizontal pull. */
  gainX: 2.4,
  /** Landing shift (px at rim height) per px of extra pull-back power. */
  gainY: 1.4,
  /** Landing within this many px of the rim centre is a clean swish. */
  hitTolerance: 46,
  /** Landing within this many px of the rim centre clips the rim; beyond it the shot sails past. */
  rimTolerance: 98,
  /** Arc height above the rim entry when the file is pulled back exactly `minPowerPull` px. */
  baseClearance: 20,
  /** Extra arc height per px of pull-back. */
  clearancePerPull: 2.4,
  /** Pull-back below this cannot lift the file above the rim: the shot falls short. */
  minPowerPull: 26,
  /** The arc must clear the rim by at least this many px to reach it. */
  minClearance: 20,
};

export type ShotOutcome = 'hit' | 'rim' | 'miss';

export interface AimedShotPlan {
  /** hit = through the hoop, rim = clips the rim and bounces out, miss = sails past or falls short. */
  outcome: ShotOutcome;
  /** Bezier path of the shot; `rimEntry` is where the aimed arc ends (rim line, or the landing spot). */
  geometry: ShotGeometry;
  /** Horizontal distance (px) between where the arc crosses the rim line and the rim centre. */
  landingOffset: number;
  /** True when the arc is high enough to reach the rim line. */
  reachesRim: boolean;
  /** Bezier parameter (>= 1) at which a missed file has fallen out of the scene. */
  fallParam: number;
}

/**
 * Limits a slingshot pull to a rectangle (so the file stays inside the stage) and to a circle of
 * radius AIM.maxPull.
 */
export function clampPull(
  pull: Point2D,
  bounds?: { minX: number; maxX: number; minY: number; maxY: number }
): Point2D {
  let x = pull.x;
  let y = pull.y;
  if (bounds) {
    x = Math.max(bounds.minX, Math.min(bounds.maxX, x));
    y = Math.max(bounds.minY, Math.min(bounds.maxY, y));
  }
  const len = Math.hypot(x, y);
  if (len > AIM.maxPull) {
    x = (x / len) * AIM.maxPull;
    y = (y / len) * AIM.maxPull;
  }
  return { x, y };
}

/**
 * Control point of a quadratic Bezier from `start` to `end` whose highest point is `apexRise`
 * px above `start`. X is linear in t, so the curve is a true parabola.
 */
function controlForApex(start: Point2D, end: Point2D, apexRise: number): Point2D {
  const rise = start.y - end.y;
  const u = apexRise + Math.sqrt(Math.max(0, apexRise * (apexRise - rise)));
  return { x: (start.x + end.x) / 2, y: start.y - u };
}

/** First Bezier parameter t >= 1 at which the curve has dropped to `targetY` (capped at 3). */
function findParamForY(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  targetY: number
): number {
  for (let t = 1; t < 3; t += 0.02) {
    if (evaluateQuadratic(p0, p1, p2, t).y >= targetY) return Number(t.toFixed(2));
  }
  return 3;
}

/**
 * Turns a slingshot pull into a complete shot: where the file flies and whether it goes in.
 * The same plan drives the live aiming dots and the release animation, so the preview never lies.
 */
export function computeAimedShot(
  origin: Point2D,
  rimCenter: Point2D,
  netHeight: number,
  pull: Point2D
): AimedShotPlan {
  const start: Point2D = { x: origin.x + pull.x, y: origin.y + pull.y };
  const rimEntryY = rimCenter.y - 6;
  const netExitY = rimCenter.y + netHeight + 34;

  const landingOffset =
    AIM.gainX * (AIM.idealPull.x - pull.x) + AIM.gainY * (pull.y - AIM.idealPull.y);
  const clearance =
    AIM.baseClearance + AIM.clearancePerPull * (pull.y - AIM.minPowerPull);
  const reachesRim = clearance >= AIM.minClearance;

  if (reachesRim) {
    const end: Point2D = { x: rimCenter.x + landingOffset, y: rimEntryY };
    const control = controlForApex(start, end, start.y - rimEntryY + clearance);
    const absOffset = Math.abs(landingOffset);
    const outcome: ShotOutcome =
      absOffset <= AIM.hitTolerance
        ? 'hit'
        : absOffset <= AIM.rimTolerance
          ? 'rim'
          : 'miss';

    return {
      outcome,
      geometry: {
        start,
        control,
        rimEntry: end,
        // A successful shot drifts toward the middle of the net as it drops
        netExit: { x: rimCenter.x + landingOffset * 0.35, y: netExitY },
      },
      landingOffset,
      reachesRim: true,
      fallParam:
        outcome === 'miss' ? findParamForY(start, control, end, rimEntryY + 260) : 1,
    };
  }

  // Not enough power: the arc peaks below the rim and drops back toward the floor
  const apexRise = Math.max(24, start.y - rimEntryY + clearance);
  const neededRise = start.y - rimEntryY + AIM.minClearance;
  const intendedX = rimCenter.x + landingOffset;
  const span = (intendedX - start.x) * Math.sqrt(Math.max(0.05, apexRise / neededRise));
  const end: Point2D = { x: start.x + span, y: start.y + 46 };

  return {
    outcome: 'miss',
    geometry: {
      start,
      control: controlForApex(start, end, apexRise),
      rimEntry: end,
      netExit: end,
    },
    landingOffset,
    reachesRim: false,
    fallParam: 1,
  };
}
