import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFileSize,
  getFileBadgeInfo,
  computeQuadraticPoint,
  computeShotGeometry,
  generateArcParticles,
  AIM,
  clampPull,
  computeAimedShot,
} from './fileUtils';

test('formatFileSize formats bytes, KB, MB, and GB cleanly', () => {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(1536), '1.5 KB');
  assert.equal(formatFileSize(420 * 1024), '420 KB');
  assert.equal(formatFileSize(2.4 * 1024 * 1024), '2.4 MB');
  assert.equal(formatFileSize(1.5 * 1024 * 1024 * 1024), '1.50 GB');
  assert.equal(formatFileSize(-10), '0 B');
});

test('getFileBadgeInfo maps extensions and defaults to red PDF badge', () => {
  assert.deepEqual(getFileBadgeInfo('untitled'), {
    label: 'PDF',
    color: '#e03e3e',
  });
  assert.deepEqual(getFileBadgeInfo('quarterly-report.pdf'), {
    label: 'PDF',
    color: '#e03e3e',
  });
  assert.deepEqual(getFileBadgeInfo('court.png'), {
    label: 'PNG',
    color: '#e85d2a',
  });
  assert.deepEqual(getFileBadgeInfo('notes.docx'), {
    label: 'DOC',
    color: '#2b6cb0',
  });
});

test('computeShotGeometry produces a true parabolic arc peaking above the rim', () => {
  const start = { x: 146, y: 710 };
  const rim = { x: 360, y: 417 };
  const netHeight = 98;
  const geom = computeShotGeometry(start, rim, netHeight);

  const midpoint = computeQuadraticPoint(geom.start, geom.control, geom.rimEntry, 0.5);
  const straightLineMidY = (start.y + rim.y) / 2;

  // Parabolic arc must rise significantly higher (smaller Y) than a straight line
  assert.ok(
    midpoint.y < rim.y - 40,
    `Expected arc midpoint y (${midpoint.y}) to peak well above rim y (${rim.y})`
  );
  assert.ok(midpoint.y < straightLineMidY - 120);
  // Net exit must be directly below the rim center
  assert.equal(geom.netExit.x, rim.x);
  assert.ok(geom.netExit.y > rim.y + netHeight);
});

test('generateArcParticles creates varied curved particles along the arc', () => {
  const geom = computeShotGeometry({ x: 146, y: 710 }, { x: 360, y: 417 }, 98);
  const particles = generateArcParticles(geom, 10, 7);

  assert.equal(particles.length, 10);
  // First particle near launch, last particle near rim
  assert.ok(particles[0].x < particles[particles.length - 1].x);
  assert.ok(particles[0].y > particles[particles.length - 1].y);
  // Particles should have subtle size & opacity variation
  const sizes = new Set(particles.map((p) => p.size));
  const opacities = new Set(particles.map((p) => p.opacity));
  assert.ok(sizes.size >= 3, 'Expected varied particle sizes');
  assert.ok(opacities.size >= 3, 'Expected varied particle opacities');
});

const AIM_ORIGIN = { x: 147, y: 708 };
const AIM_RIM = { x: 360, y: 419 };
const AIM_NET = 98;
const shoot = (x: number, y: number) =>
  computeAimedShot(AIM_ORIGIN, AIM_RIM, AIM_NET, { x, y });

test('computeAimedShot: the sweet-spot pull goes dead centre through the hoop', () => {
  const plan = shoot(AIM.idealPull.x, AIM.idealPull.y);
  assert.equal(plan.outcome, 'hit');
  assert.ok(plan.reachesRim);
  assert.ok(Math.abs(plan.landingOffset) < 0.001);
  // The arc ends on the rim line, descending onto it from above
  assert.equal(plan.geometry.rimEntry.x, AIM_RIM.x);
  assert.ok(plan.geometry.control.y < plan.geometry.rimEntry.y);
});

test('computeAimedShot: a reasonable window around the sweet spot still scores', () => {
  assert.equal(shoot(-20, 66).outcome, 'hit');
  assert.equal(shoot(-50, 66).outcome, 'hit');
  assert.equal(shoot(-34, 40).outcome, 'hit');
  assert.equal(shoot(-34, 92).outcome, 'hit');
});

test('computeAimedShot: no pull, too little power, or a wild aim all miss', () => {
  const noPull = shoot(0, 0);
  assert.equal(noPull.outcome, 'miss');
  assert.equal(noPull.reachesRim, false);

  const weak = shoot(-34, 14);
  assert.equal(weak.outcome, 'miss');
  assert.equal(weak.reachesRim, false);

  const tooFarRight = shoot(-100, 66);
  assert.equal(tooFarRight.outcome, 'miss');
  assert.ok(tooFarRight.landingOffset > AIM.rimTolerance);

  const tooFarLeft = shoot(30, 66);
  assert.equal(tooFarLeft.outcome, 'miss');
  assert.ok(tooFarLeft.landingOffset < -AIM.rimTolerance);
});

test('computeAimedShot: a near miss clips the rim instead of going in', () => {
  const plan = shoot(-63, 66);
  assert.equal(plan.outcome, 'rim');
  assert.ok(plan.landingOffset > AIM.hitTolerance && plan.landingOffset <= AIM.rimTolerance);
});

test('computeAimedShot: pulling back harder lands further right and arcs higher', () => {
  const soft = shoot(-34, 50);
  const hard = shoot(-34, 90);
  assert.ok(hard.landingOffset > soft.landingOffset);
  const apex = (p: ReturnType<typeof shoot>) =>
    Math.min(
      ...[0.2, 0.4, 0.6, 0.8].map(
        (t) => computeQuadraticPoint(p.geometry.start, p.geometry.control, p.geometry.rimEntry, t).y
      )
    );
  assert.ok(apex(hard) < apex(soft));
});

test('computeAimedShot: the aimed arc peaks above the rim and ends on the rim line', () => {
  const plan = shoot(-34, 66);
  const apex = Math.min(
    ...Array.from({ length: 41 }, (_, i) =>
      computeQuadraticPoint(plan.geometry.start, plan.geometry.control, plan.geometry.rimEntry, i / 40).y
    )
  );
  assert.ok(apex < plan.geometry.rimEntry.y - 90);
  assert.equal(plan.geometry.rimEntry.y, AIM_RIM.y - 6);
  assert.ok(plan.geometry.netExit.y > AIM_RIM.y + AIM_NET);
});

test('clampPull keeps the pull inside the bounds and the maximum slingshot radius', () => {
  const boxed = clampPull(
    { x: -500, y: 500 },
    { minX: -60, maxX: 40, minY: -40, maxY: 96 }
  );
  assert.ok(boxed.x >= -60 && boxed.y <= 96);
  assert.ok(Math.hypot(boxed.x, boxed.y) <= AIM.maxPull + 1e-9);

  const round = clampPull({ x: -300, y: 300 });
  assert.ok(Math.abs(Math.hypot(round.x, round.y) - AIM.maxPull) < 1e-9);

  assert.deepEqual(clampPull({ x: -10, y: 20 }), { x: -10, y: 20 });
});
