import { cn } from "@/lib/utils";

export type TanggapiAvatarSize = "fab" | "panel";

const BOX: Record<TanggapiAvatarSize, string> = {
  fab: "h-14 w-14",
  panel: "h-9 w-9",
};

/**
 * Fixed mascot palette. Deliberately NOT theme tokens: the old version read
 * --paper-warm / --ink, which flip in dark mode and turned the face near-black.
 * A character keeps its skin tone and clothes in both themes.
 */
const C = {
  field: "#c8102e", // --merah-peudeung, brand red backdrop
  rim: "#8e1224", // --merah-tautan
  shade: "#5c0c18", // --merah-dalam
  skin: "#e0a272",
  skinShade: "#c7865a",
  ink: "#24150f", // hair, brows, eyes, outlines
  baju: "#17110e", // black baju Aceh
  gold: "#f2bb3a",
  green: "#1f7a45",
  mouth: "#7a1420",
  blush: "#e2675a",
  white: "#ffffff",
} as const;

/**
 * Tanggapi: Acehnese bust in kupiah meukeutop and black baju with a gold
 * medallion, on the brand red. Drawn for 36–56px: the head fills most of the
 * circle, the face uses few, large shapes, and every edge has contrast.
 */
export function TanggapiAvatar({
  size,
  className,
}: {
  size: TanggapiAvatarSize;
  className?: string;
}) {
  const clipId = `tanggapi-avatar-clip-${size}`;

  return (
    <svg
      viewBox="0 0 96 96"
      className={cn(BOX[size], className)}
      role="img"
      aria-hidden
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="48" cy="48" r="48" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Backdrop */}
        <circle cx="48" cy="48" r="48" fill={C.field} />
        <circle
          cx="48"
          cy="48"
          r="45.5"
          fill="none"
          stroke={C.rim}
          strokeWidth="5"
        />

        {/* Shoulders: black baju with gold collar */}
        <path d="M4 100c4-20 20-29 44-29s40 9 44 29z" fill={C.baju} />
        <path
          d="M34 74.5c3.8 6.5 8.6 9.5 14 9.5s10.2-3 14-9.5"
          fill="none"
          stroke={C.gold}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="48" cy="89" r="6.2" fill={C.gold} />
        <path
          d="M48 84.6 49.6 87.4 52.4 89 49.6 90.6 48 93.4 46.4 90.6 43.6 89 46.4 87.4Z"
          fill={C.baju}
        />

        {/* Neck */}
        <path d="M41 66h14v9.5c-2 2.3-4.4 3.4-7 3.4s-5-1.1-7-3.4z" fill={C.skinShade} />

        {/* Ears */}
        <ellipse cx="26.6" cy="52.5" rx="4" ry="5.4" fill={C.skinShade} />
        <ellipse cx="69.4" cy="52.5" rx="4" ry="5.4" fill={C.skinShade} />

        {/* Face */}
        <path
          d="M27.5 44c0-6 9-8.5 20.5-8.5S68.5 38 68.5 44v6.5c0 12.4-8.7 20.5-20.5 20.5S27.5 62.9 27.5 50.5z"
          fill={C.skin}
          stroke={C.shade}
          strokeWidth="1.4"
        />
        {/* Sideburns under the kupiah */}
        <path d="M27.6 40.5h4.8l-1 9.5-3.6-2.5z" fill={C.ink} />
        <path d="M68.4 40.5h-4.8l1 9.5 3.6-2.5z" fill={C.ink} />

        {/* Brows */}
        <path
          d="M34.6 44.6c2.4-1.9 5.6-2.4 8.4-1.4M53 43.2c2.8-1 6-.5 8.4 1.4"
          fill="none"
          stroke={C.ink}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Eyes */}
        <ellipse cx="39.2" cy="51" rx="3.3" ry="3.9" fill={C.ink} />
        <ellipse cx="56.8" cy="51" rx="3.3" ry="3.9" fill={C.ink} />
        <circle cx="40.4" cy="49.6" r="1.2" fill={C.white} />
        <circle cx="58" cy="49.6" r="1.2" fill={C.white} />
        {/* Cheeks */}
        <ellipse cx="33.6" cy="57.6" rx="3.6" ry="2.2" fill={C.blush} opacity="0.55" />
        <ellipse cx="62.4" cy="57.6" rx="3.6" ry="2.2" fill={C.blush} opacity="0.55" />
        {/* Nose */}
        <path
          d="M46.4 55.6c1 .8 2.2.8 3.2 0"
          fill="none"
          stroke={C.skinShade}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Open smile */}
        <path
          d="M41.2 59.4c4.4 1.3 9.2 1.3 13.6 0-1 4.6-3.6 7-6.8 7s-5.8-2.4-6.8-7z"
          fill={C.mouth}
          stroke={C.ink}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M42.6 60.2c3.6.8 7.2.8 10.8 0l-.4 1.6c-3.4.6-6.6.6-10 0z" fill={C.white} />

        {/* Kupiah meukeutop: stacked bands, outlined so it separates from the red */}
        <path
          d="M25 42.5c0-18 9.5-30.5 23-30.5s23 12.5 23 30.5c-6.5-2-14.2-3-23-3s-16.5 1-23 3z"
          fill={C.ink}
        />
        {/* Gold base band with zigzag */}
        <path
          d="M26.2 36.6c6.6-1.8 13.8-2.7 21.8-2.7s15.2.9 21.8 2.7l.4 4.9c-6.6-1.8-14-2.7-22.2-2.7s-15.6.9-22.2 2.7z"
          fill={C.gold}
        />
        <path
          d="M28.5 38.6 31.5 36 34.5 38.4 37.5 35.6 40.5 38 43.5 35.3 46.5 37.7 48 36.4 49.5 37.7 52.5 35.3 55.5 38 58.5 35.6 61.5 38.4 64.5 36 67.5 38.6"
          fill="none"
          stroke={C.field}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Red band */}
        <path
          d="M27.8 28.4c6.4-1.8 13.1-2.6 20.2-2.6s13.8.8 20.2 2.6l1 5.6c-6.6-1.6-13.6-2.4-21.2-2.4s-14.6.8-21.2 2.4z"
          fill={C.field}
        />
        <path
          d="M33 31.6l1.8-1.8 1.8 1.8-1.8 1.8zM41.2 30.8l1.8-1.8 1.8 1.8-1.8 1.8zM51.2 30.8l1.8-1.8 1.8 1.8-1.8 1.8zM59.4 31.6l1.8-1.8 1.8 1.8-1.8 1.8z"
          fill={C.gold}
        />
        {/* Green crown band */}
        <path
          d="M31.6 21.2c5.2-1.5 10.7-2.2 16.4-2.2s11.2.7 16.4 2.2l1.4 4.6c-5.8-1.6-11.7-2.4-17.8-2.4s-12 .8-17.8 2.4z"
          fill={C.green}
        />
        {/* Gold tampok on top */}
        <path d="M44.2 13.6 48 6.4l3.8 7.2c-1.2.6-2.4.9-3.8.9s-2.6-.3-3.8-.9z" fill={C.gold} />
        <circle cx="48" cy="6.6" r="2" fill={C.gold} />
      </g>
    </svg>
  );
}
