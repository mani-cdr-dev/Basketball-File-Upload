import React from 'react';
import { ArcParticle } from '../utils/fileUtils';

interface ParticleEffectsProps {
  particles: ArcParticle[];
  visible: boolean;
  liveAiming: boolean;
  registerParticleRef: (index: number, el: HTMLSpanElement | null) => void;
}

/**
 * Renders the curved trail of warm-orange trajectory dots around and leading into the hoop.
 * Controlled either live during slingshot aiming or via GSAP timeline during automated shots.
 */
export const ParticleEffects: React.FC<ParticleEffectsProps> = ({
  particles,
  visible,
  liveAiming,
  registerParticleRef,
}) => {
  if (!visible || particles.length === 0) return null;

  return (
    <div
      className="particle-layer"
      aria-hidden="true"
      data-testid="particle-layer"
    >
      {particles.map((particle, idx) => (
        <span
          key={particle.id}
          ref={(el) => registerParticleRef(idx, el)}
          className="particle-dot"
          data-target-opacity={particle.opacity}
          style={{
            left: `${particle.x}px`,
            top: `${particle.y}px`,
            width: `${particle.size}px`,
            height: `${particle.size}px`,
            opacity: liveAiming ? particle.opacity : 0,
          }}
        />
      ))}
    </div>
  );
};
