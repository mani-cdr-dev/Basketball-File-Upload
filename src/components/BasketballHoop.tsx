import React from 'react';

interface BasketballHoopLayerProps {
  layer: 'back' | 'front';
  netRef?: React.RefObject<SVGGElement | null>;
  rimAnchorRef?: React.RefObject<HTMLDivElement | null>;
  plusOneRef?: React.RefObject<HTMLDivElement | null>;
}

/**
 * Custom minimalist line-art basketball hoop split into "back" and "front" SVG layers
 * so the animated PDF visibly passes IN FRONT of the backboard & back rim,
 * and BEHIND the front orange rim & front grey wireframe net.
 */
export const BasketballHoop: React.FC<BasketballHoopLayerProps> = ({
  layer,
  netRef,
  rimAnchorRef,
  plusOneRef,
}) => {
  if (layer === 'back') {
    return (
      <div className="hoop-layer hoop-layer--back" aria-hidden="true">
        {/* Invisible anchor centered precisely on the rim opening for trajectory math */}
        <div
          ref={rimAnchorRef}
          className="hoop-rim-anchor"
          data-testid="hoop-rim-anchor"
        />

        {/* Floating "+1" badge positioned beside the upper-right of the backboard */}
        <div
          ref={plusOneRef}
          className="hoop-plus-one"
          data-testid="hoop-plus-one"
        >
          +1
        </div>

        <svg
          className="hoop-svg"
          viewBox="0 0 220 225"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Orange rectangular backboard */}
          <rect
            x="41"
            y="8"
            width="138"
            height="82"
            rx="4"
            stroke="#e4692e"
            strokeWidth="3.2"
            fill="none"
          />

          {/* Subtle back net diamond hints (minimalist light grey behind falling PDF) */}
          <g ref={netRef} className="hoop-net-group hoop-net-group--back">
            <path
              d="M 46 108 L 78 197 M 76 105 L 110 197 M 110 105 L 142 197 M 144 105 L 110 197 M 174 108 L 142 197"
              stroke="#dcdfe7"
              strokeWidth="1.15"
              strokeLinecap="round"
            />
          </g>

          {/* Back half of the orange elliptical rim (upper arc) */}
          <path
            d="M 28 104 A 82 10 0 0 1 192 104"
            stroke="#e95e23"
            strokeWidth="5.4"
            strokeLinecap="round"
          />

          {/* Solid orange rim mount bracket centered directly beneath the backboard */}
          <rect
            x="98"
            y="98"
            width="24"
            height="8.5"
            rx="2"
            fill="#e4692e"
          />
        </svg>
      </div>
    );
  }

  return (
    <div className="hoop-layer hoop-layer--front" aria-hidden="true">
      <svg
        className="hoop-svg"
        viewBox="0 0 220 225"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Front grey wireframe basketball net matching the clean geometric diamond mesh */}
        <g ref={netRef} className="hoop-net-group hoop-net-group--front">
          {/* Outer tapering side cords */}
          <line x1="33" y1="108" x2="62" y2="203" stroke="#adb4bf" strokeWidth="1.95" strokeLinecap="round" />
          <line x1="187" y1="108" x2="158" y2="203" stroke="#adb4bf" strokeWidth="1.95" strokeLinecap="round" />

          {/* Clean criss-cross diamond mesh strands */}
          <line x1="33" y1="108" x2="78" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="59" y1="112" x2="94" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="84" y1="113" x2="110" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="110" y1="114" x2="126" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="136" y1="113" x2="142" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="161" y1="112" x2="158" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />

          <line x1="59" y1="112" x2="62" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="84" y1="113" x2="78" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="110" y1="114" x2="94" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="136" y1="113" x2="110" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="161" y1="112" x2="126" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="187" y1="108" x2="142" y2="203" stroke="#afb6c1" strokeWidth="1.75" strokeLinecap="round" />

          {/* Two subtle horizontal structural rings */}
          <path
            d="M 42 140 Q 110 144 178 140"
            stroke="#b5bcc7"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
          <path
            d="M 52 172 Q 110 175 168 172"
            stroke="#b5bcc7"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
        </g>

        {/* Front half of the orange elliptical rim (lower arc — sits IN FRONT of the PDF) */}
        <path
          d="M 28 104 A 82 10 0 0 0 192 104"
          stroke="#f46326"
          strokeWidth="6.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
