import gsap from 'gsap';
import {
  AimedShotPlan,
  computeQuadraticPoint,
  evaluateQuadratic,
  Point2D,
  ShotGeometry,
} from '../utils/fileUtils';

/**
 * Reusable GSAP animation: enters a newly selected/staged file at the lower-left launch spot.
 */
export function animateFileEntrance(
  fileEl: HTMLElement
): gsap.core.Timeline {
  const tl = gsap.timeline();
  tl.fromTo(
    fileEl,
    {
      opacity: 0,
      scale: 0.78,
      y: 22,
      rotation: -6,
    },
    {
      opacity: 1,
      scale: 1,
      y: 0,
      rotation: 0,
      duration: 0.34,
      ease: 'back.out(1.6)',
    }
  );
  return tl;
}

/**
 * Reusable GSAP animation: curved orange trajectory particles appearing along the arc toward the hoop,
 * gently undulating, then dissipating as the shot launches.
 */
export function animateParticleEffects(
  particleEls: HTMLElement[],
  options?: { stagger?: number; holdDuration?: number }
): gsap.core.Timeline {
  const stagger = options?.stagger ?? 0.06;
  const holdDuration = options?.holdDuration ?? 0.52;
  const tl = gsap.timeline();

  if (particleEls.length === 0) return tl;

  tl.set(particleEls, { opacity: 0, scale: 0.35 });

  tl.to(particleEls, {
    opacity: (_index, el) => Number(el.dataset.targetOpacity ?? '0.84'),
    scale: 1,
    duration: 0.34,
    stagger,
    ease: 'power2.out',
  });

  // Subtle floating shimmer along the arc before the PDF launches
  tl.to(
    particleEls,
    {
      y: '-=4.5',
      duration: holdDuration * 0.5,
      stagger: 0.025,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: 1,
    },
    '>-0.08'
  );

  return tl;
}

/**
 * Reusable GSAP animation: fades trajectory particles progressively as the PDF travels along the curve.
 */
export function animateParticlesTrailFade(
  particleEls: HTMLElement[],
  duration = 0.72
): gsap.core.Timeline {
  const tl = gsap.timeline();
  if (particleEls.length === 0) return tl;

  tl.to(particleEls, {
    opacity: 0,
    scale: 0.4,
    duration: 0.28,
    stagger: duration / Math.max(1, particleEls.length + 2),
    ease: 'power1.in',
  });

  return tl;
}

/**
 * Reusable GSAP animation: rotates the PDF naturally throughout the curved arc and net descent.
 */
export function animatePdfRotation(
  fileEl: HTMLElement,
  arcDuration = 0.92,
  dropDuration = 0.48
): gsap.core.Timeline {
  const tl = gsap.timeline();

  // Slight back-tilt during ascent, tumbling cleanly toward rim entry
  tl.to(fileEl, {
    rotation: 245,
    scale: 0.84,
    duration: arcDuration * 0.65,
    ease: 'power1.inOut',
  });

  // Upright/angled tumble right as it enters the orange rim
  tl.to(fileEl, {
    rotation: 368,
    scale: 0.68,
    duration: arcDuration * 0.35,
    ease: 'power1.in',
  });

  // Gentle spin settle as it drops through the grey wireframe net
  tl.to(fileEl, {
    rotation: 356,
    scale: 0.56,
    duration: dropDuration,
    ease: 'power2.out',
  });

  return tl;
}

/**
 * Reusable GSAP animation: parabolic quadratic Bezier basketball trajectory from launch
 * into the orange rim, then vertically down through the grey net and disappearing below it.
 * All coordinates are expressed as offsets (dx, dy) from the file element's resting origin.
 */
export function animateCurvedTrajectory(
  fileEl: HTMLElement,
  geometry: ShotGeometry,
  origin: { x: number; y: number },
  callbacks?: {
    onApproachHoop?: () => void;
    onEnterRim?: () => void;
    onPassThroughNet?: () => void;
  }
): gsap.core.Timeline {
  const arcDuration = 0.92;
  const dropDuration = 0.48;
  const tl = gsap.timeline();

  const progress = { t: 0 };
  let approached = false;

  // Phase 1: Parabolic flight along quadratic Bezier from start -> control -> rimEntry
  tl.to(progress, {
    t: 1,
    duration: arcDuration,
    ease: 'power1.inOut',
    onUpdate: () => {
      const pt = computeQuadraticPoint(
        geometry.start,
        geometry.control,
        geometry.rimEntry,
        progress.t
      );
      gsap.set(fileEl, {
        x: pt.x - origin.x,
        y: pt.y - origin.y,
      });
      if (!approached && progress.t >= 0.48) {
        approached = true;
        callbacks?.onApproachHoop?.();
      }
    },
    onComplete: () => {
      callbacks?.onEnterRim?.();
    },
  });

  // Phase 2: Drop straight through the orange rim and inside the wireframe net
  const midNetY = (geometry.rimEntry.y + geometry.netExit.y) * 0.54;
  tl.to(fileEl, {
    x: geometry.netExit.x - origin.x,
    y: midNetY - origin.y,
    duration: dropDuration * 0.52,
    ease: 'power1.in',
    onComplete: () => {
      callbacks?.onPassThroughNet?.();
    },
  });

  // Phase 3: Emerge below the net and fade out cleanly
  tl.to(fileEl, {
    x: geometry.netExit.x - origin.x,
    y: geometry.netExit.y - origin.y,
    opacity: 0,
    duration: dropDuration * 0.48,
    ease: 'power2.out',
  });

  return tl;
}

/**
 * Reusable GSAP animation for a MISSED shot. The file follows the same parabolic flight as a
 * good shot, then:
 *  - falls short  -> drops away and fades before reaching the hoop
 *  - clips the rim -> hops off the rim and tumbles away
 *  - sails past    -> keeps following the parabola beside the hoop and fades out
 * Nothing here touches the counter or the upload cards.
 */
export function animateMissTrajectory(
  fileEl: HTMLElement,
  plan: AimedShotPlan,
  origin: Point2D,
  callbacks?: { onRimClank?: () => void }
): gsap.core.Timeline {
  const { geometry } = plan;
  const tl = gsap.timeline();
  const progress = { t: 0 };

  // Phase 1: the same parabolic flight as a successful shot
  tl.to(progress, {
    t: 1,
    duration: plan.reachesRim ? 0.92 : 0.78,
    ease: 'power1.inOut',
    onUpdate: () => {
      const pt = computeQuadraticPoint(
        geometry.start,
        geometry.control,
        geometry.rimEntry,
        progress.t
      );
      gsap.set(fileEl, { x: pt.x - origin.x, y: pt.y - origin.y });
    },
  });

  const endX = geometry.rimEntry.x - origin.x;
  const endY = geometry.rimEntry.y - origin.y;

  if (!plan.reachesRim) {
    // Fell short of the rim: drop away and fade
    tl.to(fileEl, {
      y: endY + 36,
      opacity: 0,
      duration: 0.32,
      ease: 'power2.in',
    });
    return tl;
  }

  if (plan.outcome === 'rim') {
    // Clipped the rim: clank, hop outward, tumble away
    const dir = plan.landingOffset >= 0 ? 1 : -1;
    tl.call(() => callbacks?.onRimClank?.());
    tl.to(fileEl, {
      x: endX + dir * 46,
      y: endY - 34,
      duration: 0.2,
      ease: 'power2.out',
    });
    tl.to(fileEl, {
      x: endX + dir * 98,
      y: endY + 210,
      opacity: 0,
      duration: 0.52,
      ease: 'power2.in',
    });
    return tl;
  }

  // Sailed wide of the hoop: keep following the parabola past the rim line, then fade
  const fall = { t: 1 };
  tl.to(fall, {
    t: plan.fallParam,
    duration: 0.55,
    ease: 'power2.in',
    onUpdate: () => {
      const pt = evaluateQuadratic(
        geometry.start,
        geometry.control,
        geometry.rimEntry,
        fall.t
      );
      gsap.set(fileEl, { x: pt.x - origin.x, y: pt.y - origin.y });
    },
  });
  tl.to(fileEl, { opacity: 0, duration: 0.3, ease: 'power1.in' }, '<0.25');

  return tl;
}

/**
 * Reusable GSAP animation: a small shudder of the net when a shot clips the rim.
 * Deliberately gentler than the swish of a successful shot.
 */
export function animateRimClank(
  frontNetEl: SVGElement | null,
  backNetEl: SVGElement | null
): gsap.core.Timeline {
  const tl = gsap.timeline();
  const targets = [frontNetEl, backNetEl].filter(Boolean) as SVGElement[];
  if (targets.length === 0) return tl;

  tl.to(targets, {
    skewX: 2.4,
    scaleX: 1.025,
    transformOrigin: '50% 0%',
    duration: 0.08,
    ease: 'power2.out',
  })
    .to(targets, {
      skewX: -1.6,
      duration: 0.1,
      ease: 'sine.inOut',
    })
    .to(targets, {
      skewX: 0,
      scaleX: 1,
      duration: 0.22,
      ease: 'elastic.out(1, 0.5)',
    });

  return tl;
}

/**
 * Reusable GSAP animation: subtle swish flex on the basketball net when the PDF passes through.
 */
export function animateNetSwish(
  frontNetEl: SVGElement | null,
  backNetEl: SVGElement | null
): gsap.core.Timeline {
  const tl = gsap.timeline();
  const targets = [frontNetEl, backNetEl].filter(Boolean) as SVGElement[];
  if (targets.length === 0) return tl;

  tl.to(targets, {
    scaleX: 1.07,
    scaleY: 1.05,
    skewX: -3,
    transformOrigin: '50% 0%',
    duration: 0.14,
    ease: 'power2.out',
  })
    .to(targets, {
      scaleX: 0.96,
      scaleY: 0.98,
      skewX: 2.2,
      duration: 0.16,
      ease: 'sine.inOut',
    })
    .to(targets, {
      scaleX: 1,
      scaleY: 1,
      skewX: 0,
      duration: 0.28,
      ease: 'elastic.out(1, 0.45)',
    });

  return tl;
}

/**
 * Reusable GSAP animation: orange "+1" floating badge beside the backboard on a successful shot.
 */
export function animatePlusOne(plusOneEl: HTMLElement): gsap.core.Timeline {
  const tl = gsap.timeline();

  tl.fromTo(
    plusOneEl,
    {
      opacity: 0,
      y: 12,
      scale: 0.72,
    },
    {
      opacity: 1,
      y: -6,
      scale: 1.05,
      duration: 0.28,
      ease: 'back.out(1.8)',
    }
  )
    .to(plusOneEl, {
      scale: 1,
      y: -12,
      duration: 0.36,
      ease: 'sine.out',
    })
    .to(plusOneEl, {
      opacity: 0,
      y: -26,
      duration: 0.34,
      ease: 'power2.in',
    });

  return tl;
}

/**
 * Reusable GSAP animation: subtle pop on the Uploaded counter badge when incremented.
 */
export function animateCounterBump(counterEl: HTMLElement): gsap.core.Timeline {
  const tl = gsap.timeline();
  tl.fromTo(
    counterEl,
    { scale: 1 },
    {
      scale: 1.09,
      duration: 0.15,
      ease: 'power2.out',
      yoyo: true,
      repeat: 1,
    }
  );
  return tl;
}

/**
 * Reusable GSAP animation: upload status card entrance at the bottom of the page.
 */
export function animateUploadCardEntrance(
  cardEl: HTMLElement
): gsap.core.Timeline {
  const tl = gsap.timeline();
  tl.fromTo(
    cardEl,
    {
      opacity: 0,
      y: 22,
      scale: 0.98,
    },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.42,
      ease: 'power3.out',
    }
  );
  return tl;
}

/**
 * Reusable GSAP animation: SIMULATED LOCAL UPLOAD progress bar (0% -> 100%).
 * NOTE: This is a local client-side simulation for visual demonstration, NOT a real server upload.
 */
export function animateProgressBar(
  barFillEl: HTMLElement,
  onComplete?: () => void
): gsap.core.Timeline {
  const tl = gsap.timeline();

  tl.set(barFillEl, {
    width: '0%',
    backgroundColor: '#f06225',
  });

  // Simulated upload progression with realistic pacing (fast start, slight mid pause, crisp finish)
  tl.to(barFillEl, {
    width: '62%',
    duration: 0.65,
    ease: 'power2.out',
  })
    .to(barFillEl, {
      width: '100%',
      duration: 0.52,
      ease: 'power1.inOut',
      onComplete,
    })
    .to(barFillEl, {
      backgroundColor: '#2ba163',
      duration: 0.24,
      ease: 'power1.out',
    });

  return tl;
}

/**
 * Reusable GSAP animation: circular green success icon with white checkmark popping in at 100%.
 */
export function animateSuccessCheckmark(
  checkWrapEl: HTMLElement,
  checkPathEl: SVGPathElement | null
): gsap.core.Timeline {
  const tl = gsap.timeline();

  tl.fromTo(
    checkWrapEl,
    {
      opacity: 0,
      scale: 0.3,
    },
    {
      opacity: 1,
      scale: 1,
      duration: 0.34,
      ease: 'back.out(2.2)',
    }
  );

  if (checkPathEl) {
    const length = checkPathEl.getTotalLength ? checkPathEl.getTotalLength() : 24;
    tl.fromTo(
      checkPathEl,
      {
        strokeDasharray: length,
        strokeDashoffset: length,
      },
      {
        strokeDashoffset: 0,
        duration: 0.26,
        ease: 'power2.out',
      },
      '-=0.18'
    );
  }

  return tl;
}
