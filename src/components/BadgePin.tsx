import { useId } from 'react';
import { Lock } from 'lucide-react';
import { ICONS } from './icons';

type Shape = 'round' | 'hex' | 'shield' | 'star';

function polygon(n: number, rOuter: number, rInner?: number, rot = -90) {
  const pts: string[] = [];
  const steps = rInner ? n * 2 : n;
  for (let i = 0; i < steps; i++) {
    const r = rInner && i % 2 ? rInner : rOuter;
    const a = ((rot + (360 / steps) * i) * Math.PI) / 180;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

function ShapeEl({ shape, ...p }: { shape: Shape } & React.SVGProps<SVGElement>) {
  const common = p as React.SVGProps<SVGPolygonElement>;
  if (shape === 'round') return <circle cx="50" cy="50" r="46" {...(p as React.SVGProps<SVGCircleElement>)} />;
  if (shape === 'hex') return <polygon points={polygon(6, 47)} strokeLinejoin="round" {...common} />;
  if (shape === 'star') return <polygon points={polygon(12, 48, 40.5)} strokeLinejoin="round" {...common} />;
  return (
    <path
      d="M50 4 L88 15 V47 C88 71 72 87 50 96 C28 87 12 71 12 47 V15 Z"
      strokeLinejoin="round"
      {...(p as React.SVGProps<SVGPathElement>)}
    />
  );
}

/**
 * An enamel pin. Silver rim for badges earned automatically, gold for
 * badges a lead awarded by hand. Locked pins are debossed outlines.
 */
export function BadgePin({
  shape,
  icon,
  hue,
  earned,
  gold,
  size = 76,
  shine,
}: {
  shape: Shape;
  icon: string;
  hue: number;
  earned: boolean;
  gold?: boolean;
  size?: number;
  shine?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  const Icon = ICONS[icon] ?? ICONS.star!;
  const inner = 'translate(10 10) scale(0.8)';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden className="overflow-visible">
        <defs>
          <linearGradient id={`rim${id}`} x1="0" y1="0" x2="1" y2="1">
            {gold ? (
              <>
                <stop offset="0" stopColor="#fbe7a6" />
                <stop offset=".35" stopColor="#c99434" />
                <stop offset=".6" stopColor="#f6d888" />
                <stop offset="1" stopColor="#8d621c" />
              </>
            ) : (
              <>
                <stop offset="0" stopColor="#ffffff" />
                <stop offset=".35" stopColor="#9d99b0" />
                <stop offset=".6" stopColor="#ebe9f3" />
                <stop offset="1" stopColor="#6a6580" />
              </>
            )}
          </linearGradient>
          <linearGradient id={`en${id}`} x1="0" y1="0" x2=".4" y2="1">
            <stop offset="0" stopColor={`oklch(0.68 0.17 ${hue})`} />
            <stop offset="1" stopColor={`oklch(0.43 0.17 ${hue + 34})`} />
          </linearGradient>
          <linearGradient id={`gl${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".42" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`cl${id}`}>
            <ShapeEl shape={shape} transform={inner} />
          </clipPath>
        </defs>
        {earned ? (
          <>
            <ShapeEl shape={shape} fill="#000" opacity=".35" transform="translate(0 3)" />
            <ShapeEl shape={shape} fill={`url(#rim${id})`} stroke={`url(#rim${id})`} strokeWidth="3" />
            <ShapeEl shape={shape} fill={`url(#en${id})`} transform={inner} />
            <g clipPath={`url(#cl${id})`}>
              <ellipse cx="50" cy="22" rx="44" ry="24" fill={`url(#gl${id})`} />
              {shine && (
                <rect
                  x="0"
                  y="-20"
                  width="22"
                  height="140"
                  fill="#fff"
                  opacity=".55"
                  className="pin-shine"
                  style={{ transformBox: 'fill-box' }}
                />
              )}
            </g>
          </>
        ) : (
          <>
            <ShapeEl shape={shape} fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="2" strokeDasharray="4 4" />
            <ShapeEl shape={shape} fill="var(--raised)" transform={inner} opacity=".6" />
          </>
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">
        {earned ? (
          <Icon
            style={{ width: size * 0.36, height: size * 0.36, color: 'oklch(0.98 0.02 ' + hue + ')' }}
            strokeWidth={2.2}
            className="drop-shadow-[0_1px_1px_rgba(0,0,0,.35)]"
          />
        ) : (
          <Lock style={{ width: size * 0.24, height: size * 0.24 }} className="text-faint" strokeWidth={2} />
        )}
      </span>
    </div>
  );
}
