import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Header } from './components/Header';
import { UploadZone } from './components/UploadZone';
import { BasketballHoop } from './components/BasketballHoop';
import { AnimatedFile } from './components/AnimatedFile';
import { ParticleEffects } from './components/ParticleEffects';
import { UploadCard, UploadedFileRecord } from './components/UploadCard';
import {
  AIM,
  AimedShotPlan,
  ArcParticle,
  Point2D,
  clampPull,
  computeAimedShot,
  generateArcParticles,
} from './utils/fileUtils';
import {
  animateFileEntrance,
  animateParticlesTrailFade,
  animateCurvedTrajectory,
  animateMissTrajectory,
  animatePdfRotation,
  animateNetSwish,
  animateRimClank,
  animatePlusOne,
} from './animations/shotTimelines';
import './App.css';

interface QueuedShot {
  id: string;
  name: string;
  sizeBytes: number;
}

interface AimHint {
  text: string;
  tone: 'default' | 'miss';
}

const DEFAULT_HINT = 'Pull back, aim & release';
const KEYBOARD_AIM_STEP = 8;

/** Short feedback line shown under the file after a missed shot. */
function describeMiss(plan: AimedShotPlan): string {
  if (!plan.reachesRim) return 'Too weak — pull back further';
  if (plan.outcome === 'rim') return 'Clipped the rim — try again';
  return plan.landingOffset < 0
    ? 'Missed left — try again'
    : 'Missed right — try again';
}

export default function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rimAnchorRef = useRef<HTMLDivElement | null>(null);
  const plusOneRef = useRef<HTMLDivElement | null>(null);
  const backNetRef = useRef<SVGGElement | null>(null);
  const frontNetRef = useRef<SVGGElement | null>(null);
  const fileElRef = useRef<HTMLDivElement | null>(null);
  const particleElsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const activeTimelineRef = useRef<gsap.core.Timeline | null>(null);

  // Files the user picked that are still waiting for their turn at the launch spot
  const queueRef = useRef<QueuedShot[]>([]);
  const isShootingRef = useRef(false);
  // Mirror of the staged file for use inside pointer / timeline callbacks
  const stagedFileRef = useRef<QueuedShot | null>(null);

  // Drag-to-aim slingshot state for the staged file
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    pullX: number;
    pullY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startClientX: 0,
    startClientY: 0,
    pullX: 0,
    pullY: 0,
    moved: false,
  });

  // Keyboard aiming (arrow keys nudge the pull, Enter releases)
  const keyPullRef = useRef<Point2D>({ x: 0, y: 0 });

  const [uploadedCount, setUploadedCount] = useState(0);
  const [uploadCards, setUploadCards] = useState<UploadedFileRecord[]>([]);
  // The file waiting at the launch spot for the player to aim and release it
  const [stagedFile, setStagedFile] = useState<QueuedShot | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [aimHint, setAimHint] = useState<AimHint | null>(null);
  const [entranceNonce, setEntranceNonce] = useState(0);
  const [isShooting, setIsShooting] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isDropzoneDragOver, setIsDropzoneDragOver] = useState(false);
  const [isDropzoneShotActive, setIsDropzoneShotActive] = useState(false);
  const [particles, setParticles] = useState<ArcParticle[]>([]);
  const [particlesVisible, setParticlesVisible] = useState(false);
  const [liveAiming, setLiveAiming] = useState(false);

  const registerParticleRef = useCallback(
    (index: number, el: HTMLSpanElement | null) => {
      particleElsRef.current[index] = el;
    },
    []
  );

  const stageFile = useCallback((shot: QueuedShot | null) => {
    stagedFileRef.current = shot;
    setStagedFile(shot);
  }, []);

  /**
   * Measures the real rendered coordinates of the file launch origin and the hoop rim center
   * relative to the stage container so the trajectory stays accurate at every viewport size.
   */
  const measureStagePoints = useCallback((): {
    origin: Point2D;
    rimCenter: Point2D;
    netHeight: number;
  } | null => {
    const stageEl = stageRef.current;
    const rimEl = rimAnchorRef.current;
    const fileEl = fileElRef.current;
    if (!stageEl || !rimEl || !fileEl) return null;

    const stageRect = stageEl.getBoundingClientRect();
    const rimRect = rimEl.getBoundingClientRect();

    // Use the file slot parent rect so GSAP transforms on fileEl don't skew the resting origin
    const slotEl = fileEl.parentElement ?? fileEl;
    const slotRect = slotEl.getBoundingClientRect();

    const origin: Point2D = {
      x: slotRect.left - stageRect.left + fileEl.offsetWidth / 2,
      y: slotRect.top - stageRect.top + fileEl.offsetHeight / 2,
    };

    const rimCenter: Point2D = {
      x: rimRect.left - stageRect.left + rimRect.width / 2,
      y: rimRect.top - stageRect.top + rimRect.height / 2,
    };

    const netHeight = Math.round(rimRect.width * 0.62) || 96;
    return { origin, rimCenter, netHeight };
  }, []);

  /**
   * Moves the staged file to the given slingshot pull (clamped to the stage) and redraws the
   * orange aiming dots along the exact arc that releasing right now would follow.
   * Returns the clamped pull that was applied.
   */
  const applyAim = useCallback(
    (rawPull: Point2D): Point2D | null => {
      const fileEl = fileElRef.current;
      const stageEl = stageRef.current;
      const measured = measureStagePoints();
      if (!fileEl || !stageEl || !measured) return null;

      const pull = clampPull(rawPull, {
        minX: 28 - measured.origin.x,
        maxX: Math.min(AIM.maxPull * 0.65, stageEl.clientWidth - 28 - measured.origin.x),
        minY: -40,
        maxY: 96,
      });

      gsap.set(fileEl, {
        x: pull.x,
        y: pull.y,
        rotation: pull.x * 0.28 - 4,
        scale: 1.03,
      });

      const plan = computeAimedShot(
        measured.origin,
        measured.rimCenter,
        measured.netHeight,
        pull
      );
      setParticles(generateArcParticles(plan.geometry, 10, 7));
      setParticlesVisible(true);
      setLiveAiming(true);
      return pull;
    },
    [measureStagePoints]
  );

  /** Aborts aiming (tiny drag, Escape, focus lost) and eases the file back to the launch spot. */
  const cancelAim = useCallback(() => {
    dragStateRef.current.active = false;
    keyPullRef.current = { x: 0, y: 0 };
    setIsDraggingFile(false);
    setLiveAiming(false);
    setParticlesVisible(false);

    const fileEl = fileElRef.current;
    if (fileEl) {
      gsap.to(fileEl, {
        x: 0,
        y: 0,
        rotation: 0,
        scale: 1,
        duration: 0.28,
        ease: 'back.out(1.6)',
      });
    }
  }, []);

  /**
   * Called when a shot's animation has finished.
   *  - Hit: the file is gone for good; the next selected file (if any) steps up to the launch spot.
   *  - Miss: nothing was uploaded; the same file returns to the launch spot so the player can retry.
   */
  const finishShot = useCallback(
    (plan: AimedShotPlan) => {
      setParticlesVisible(false);
      setIsDropzoneShotActive(false);
      isShootingRef.current = false;
      setIsShooting(false);

      if (plan.outcome === 'hit') {
        setAimHint(null);
        const nextShot = queueRef.current.shift() ?? null;
        setPendingCount(queueRef.current.length);
        stageFile(nextShot);
      } else {
        setAimHint({ text: describeMiss(plan), tone: 'miss' });
        setEntranceNonce((n) => n + 1);
      }
    },
    [stageFile]
  );

  /**
   * Releases the staged file from the given slingshot pull and runs the full synchronized GSAP
   * basketball shot choreography. The shot is decided by the aim:
   *
   * HIT  — Orange curved particles -> Curved Bezier flight + rotation -> Dropzone peach/orange
   *        highlight -> Pass through rim & behind front net -> Net swish -> "+1" pop + Counter
   *        increment -> Upload card slides in with simulated local upload progress.
   * MISS — Same flight, but the file falls short, clips the rim or sails past the hoop. The
   *        counter and upload cards are untouched and the file returns for another try.
   */
  const launchShot = useCallback(
    (shot: QueuedShot, pull: Point2D) => {
      if (isShootingRef.current) return;
      const fileEl = fileElRef.current;
      const measured = measureStagePoints();
      if (!fileEl || !measured) return;

      isShootingRef.current = true;
      keyPullRef.current = { x: 0, y: 0 };
      setIsShooting(true);
      setIsDraggingFile(false);
      setLiveAiming(false);
      setAimHint(null);

      const plan = computeAimedShot(
        measured.origin,
        measured.rimCenter,
        measured.netHeight,
        pull
      );
      const { geometry } = plan;

      particleElsRef.current = [];
      setParticles(generateArcParticles(geometry, 10, 7));
      setParticlesVisible(true);

      // Wait one paint frame so the particle elements are mounted in the DOM
      requestAnimationFrame(() => {
        const dotEls = particleElsRef.current.filter(
          Boolean
        ) as HTMLSpanElement[];

        activeTimelineRef.current?.kill();
        const master = gsap.timeline({
          onComplete: () => finishShot(plan),
        });
        activeTimelineRef.current = master;

        // Slingshot release: file starts from the pulled position, dots are crisp before they fade
        gsap.set(fileEl, { x: pull.x, y: pull.y, opacity: 1 });
        gsap.set(dotEls, {
          opacity: (_i, el) => Number(el.dataset.targetOpacity ?? '0.78'),
          scale: 1,
        });

        // Curved trajectory + PDF rotation + trailing particle fade
        const launchLabel = 'launch';
        master.addLabel(launchLabel);

        master.add(animateParticlesTrailFade(dotEls, 0.68), launchLabel);

        if (plan.outcome === 'hit') {
          master.add(
            animateCurvedTrajectory(fileEl, geometry, measured.origin, {
              onApproachHoop: () => {
                // Highlight dropzone with warm peach tint & orange dashed border
                setIsDropzoneShotActive(true);
              },
              onEnterRim: () => {
                // Swish the basketball net as the PDF passes through the rim
                animateNetSwish(frontNetRef.current, backNetRef.current);
              },
              onPassThroughNet: () => {
                // Successful shot — increment counter, pop "+1", and create UploadCard
                setUploadedCount((prev) => prev + 1);
                if (plusOneRef.current) {
                  animatePlusOne(plusOneRef.current);
                }
                setUploadCards((prev) => [
                  {
                    id: shot.id,
                    name: shot.name,
                    sizeBytes: shot.sizeBytes,
                    status: 'uploading',
                  },
                  ...prev,
                ]);
                // Restore dropzone border smoothly shortly after the swish
                window.setTimeout(() => {
                  setIsDropzoneShotActive(false);
                }, 420);
              },
            }),
            launchLabel
          );
        } else {
          master.add(
            animateMissTrajectory(fileEl, plan, measured.origin, {
              onRimClank: () => {
                animateRimClank(frontNetRef.current, backNetRef.current);
              },
            }),
            launchLabel
          );
        }

        master.add(animatePdfRotation(fileEl, 0.92, 0.48), launchLabel);
      });
    },
    [measureStagePoints, finishShot]
  );

  /**
   * Handles real files picked via native file input or dropped onto the upload area.
   * Selected files are NOT uploaded automatically: the first one is placed at the launch spot
   * and the player has to shoot it into the hoop. Extra files wait their turn in a queue.
   */
  const handleFilesSelected = useCallback(
    (files: File[]) => {
      if (files.length === 0) return;

      const newShots: QueuedShot[] = files.map((file, index) => ({
        id: `${Date.now()}-${index}-${file.name}`,
        name: file.name,
        sizeBytes: file.size,
      }));

      if (stagedFileRef.current === null && !isShootingRef.current) {
        const [first, ...rest] = newShots;
        queueRef.current.push(...rest);
        setAimHint(null);
        stageFile(first);
      } else {
        queueRef.current.push(...newShots);
      }
      setPendingCount(queueRef.current.length);
    },
    [stageFile]
  );

  /**
   * Interactive slingshot drag-to-aim on the staged file: press, drag back (down / left) to aim,
   * release to shoot. A plain click without a drag does not shoot.
   */
  const handleFilePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const shot = stagedFileRef.current;
      if (!shot || isShootingRef.current) return;
      e.preventDefault();

      const fileEl = fileElRef.current;
      if (fileEl) gsap.killTweensOf(fileEl);

      const target = e.currentTarget;
      target.setPointerCapture?.(e.pointerId);

      dragStateRef.current = {
        active: true,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        pullX: 0,
        pullY: 0,
        moved: false,
      };
      keyPullRef.current = { x: 0, y: 0 };
      setIsDraggingFile(true);
      setAimHint(null);

      const handlePointerMove = (moveEvent: PointerEvent) => {
        if (!dragStateRef.current.active) return;
        const dx = moveEvent.clientX - dragStateRef.current.startClientX;
        const dy = moveEvent.clientY - dragStateRef.current.startClientY;

        if (Math.hypot(dx, dy) > 6) {
          dragStateRef.current.moved = true;
        }
        if (!dragStateRef.current.moved) return;

        const pull = applyAim({ x: dx, y: dy });
        if (pull) {
          dragStateRef.current.pullX = pull.x;
          dragStateRef.current.pullY = pull.y;
        }
      };

      const stopListening = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerCancel);
      };

      const handlePointerUp = () => {
        stopListening();
        if (!dragStateRef.current.active) return;
        const { pullX, pullY } = dragStateRef.current;
        dragStateRef.current.active = false;

        if (Math.hypot(pullX, pullY) < AIM.minPullToShoot) {
          // Just a click or a tiny nudge: no shot, the file settles back
          cancelAim();
          return;
        }
        launchShot(shot, { x: pullX, y: pullY });
      };

      const handlePointerCancel = () => {
        stopListening();
        if (dragStateRef.current.active) cancelAim();
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerCancel);
    },
    [applyAim, cancelAim, launchShot]
  );

  /**
   * Keyboard aiming: arrow keys aim in the direction of the shot (Up = more power),
   * Enter / Space shoots, Escape cancels.
   */
  const handleFileKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const shot = stagedFileRef.current;
      if (!shot || isShootingRef.current) return;

      const current = keyPullRef.current;
      let next: Point2D | null = null;

      switch (e.key) {
        case 'ArrowRight':
          next = { x: current.x - KEYBOARD_AIM_STEP, y: current.y };
          break;
        case 'ArrowLeft':
          next = { x: current.x + KEYBOARD_AIM_STEP, y: current.y };
          break;
        case 'ArrowUp':
          next = { x: current.x, y: current.y + KEYBOARD_AIM_STEP };
          break;
        case 'ArrowDown':
          next = { x: current.x, y: current.y - KEYBOARD_AIM_STEP };
          break;
        case 'Escape':
          e.preventDefault();
          cancelAim();
          return;
        case 'Enter':
        case ' ': {
          e.preventDefault();
          if (Math.hypot(current.x, current.y) < AIM.minPullToShoot) {
            setAimHint({ text: 'Aim first with the arrow keys', tone: 'miss' });
            return;
          }
          launchShot(shot, current);
          return;
        }
        default:
          return;
      }

      e.preventDefault();
      setAimHint(null);
      const pull = applyAim(next);
      if (pull) keyPullRef.current = pull;
    },
    [applyAim, cancelAim, launchShot]
  );

  const handleFileBlur = useCallback(() => {
    // Keyboard aim is abandoned when focus leaves the file (a mouse drag keeps pointer capture)
    if (
      !isShootingRef.current &&
      !dragStateRef.current.active &&
      (keyPullRef.current.x !== 0 || keyPullRef.current.y !== 0)
    ) {
      cancelAim();
    }
  }, [cancelAim]);

  const handleUploadCardFinished = useCallback((id: string) => {
    setUploadCards((prev) =>
      prev.map((card) =>
        card.id === id ? { ...card, status: 'uploaded' } : card
      )
    );
  }, []);

  // Whenever a file is staged (or comes back after a miss) it pops in at the launch spot
  useEffect(() => {
    const fileEl = fileElRef.current;
    if (!stagedFile || !fileEl) return;

    gsap.killTweensOf(fileEl);
    gsap.set(fileEl, { x: 0, y: 0, rotation: 0, scale: 1 });
    const entrance = animateFileEntrance(fileEl);
    return () => {
      entrance.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stagedFile?.id, entranceNonce]);

  // Clean up any active GSAP timeline on unmount
  useEffect(() => {
    return () => {
      activeTimelineRef.current?.kill();
    };
  }, []);

  const isZoneHighlighted = isDropzoneDragOver || isDropzoneShotActive;
  const canAim = stagedFile !== null && !isShooting;

  return (
    <main className="page-viewport">
      <div
        ref={stageRef}
        className="stage-shell"
        data-testid="stage-shell"
        data-shooting={isShooting ? 'true' : 'false'}
      >
        {/* Top Header + Uploaded Counter */}
        <Header uploadedCount={uploadedCount} />

        {/* Central Basketball Upload Arena */}
        <section className="hoop-arena" aria-label="Basketball file upload zone">
          {/* Layer 1: White dashed drop zone */}
          <UploadZone
            isHighlighted={isZoneHighlighted}
            onFilesSelected={handleFilesSelected}
            onDragStateChange={setIsDropzoneDragOver}
          />

          {/* Layer 2: Backboard, bracket, back rim & back net (behind flying PDF) */}
          <BasketballHoop
            layer="back"
            netRef={backNetRef}
            rimAnchorRef={rimAnchorRef}
            plusOneRef={plusOneRef}
          />

          {/* Layer 4: Front rim & front wireframe net (IN FRONT of falling PDF!) */}
          <BasketballHoop layer="front" netRef={frontNetRef} />
        </section>

        {/* Curved orange particle trajectory layer */}
        <ParticleEffects
          particles={particles}
          visible={particlesVisible}
          liveAiming={liveAiming}
          registerParticleRef={registerParticleRef}
        />

        {/* Layer 3: Animated file chosen by the user (sits at z-index between back rim and front rim/net) */}
        <AnimatedFile
          fileRef={fileElRef}
          filename={stagedFile?.name ?? ''}
          visible={stagedFile !== null}
          interactive={canAim}
          isDragging={isDraggingFile}
          showCaption={canAim && !isDraggingFile}
          hint={aimHint?.text ?? DEFAULT_HINT}
          hintTone={aimHint?.tone ?? 'default'}
          queuedCount={pendingCount}
          onPointerDown={handleFilePointerDown}
          onKeyDown={handleFileKeyDown}
          onBlur={handleFileBlur}
        />

        {/* Bottom Upload Status Cards */}
        {uploadCards.length > 0 && (
          <section
            className={`upload-cards-stack ${
              stagedFile ? 'upload-cards-stack--below-launch' : ''
            }`}
            aria-label="Uploaded files"
            data-testid="upload-cards-stack"
          >
            {uploadCards.map((record) => (
              <UploadCard
                key={record.id}
                record={record}
                onUploadFinished={handleUploadCardFinished}
              />
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
