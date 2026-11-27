interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: "h-10 w-10 rounded-xl",
  md: "h-12 w-12 rounded-xl",
  lg: "h-20 w-20 rounded-2xl",
};

/**
 * Logo provisorio de ITF Point System (vectorial SVG 100% offline).
 * Usa los tokens definitivos Chong (#1D5CE6) y Hong (#D61F26).
 * Para reemplazarlo por tu logo oficial, solo modificá este componente.
 */
export function BrandLogo({ size = "md", className = "" }: BrandLogoProps) {
  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center bg-surface border border-border-strong shadow-lg shadow-black/50 ${SIZE_MAP[size]} ${className}`}
      role="img"
      aria-label="Logo ITF Point System"
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-[80%] w-[80%]"
        aria-hidden="true"
      >
        {/* Escudo octogonal de campeonato */}
        <path
          d="M32 3.5L56.5 13.5V34C56.5 46.8 46.2 56.1 32 60.5C17.8 56.1 7.5 46.8 7.5 34V13.5L32 3.5Z"
          fill="#060911"
          stroke="#32466B"
          strokeWidth="2.5"
        />
        {/* Mitad izquierda Chong (Azul) */}
        <path
          d="M31.2 8.5L12.5 16.5V33.6C12.5 43.4 20.4 50.8 31.2 54.8V8.5Z"
          fill="url(#itfChong)"
        />
        {/* Mitad derecha Hong (Rojo) */}
        <path
          d="M32.8 8.5L51.5 16.5V33.6C51.5 43.4 43.6 50.8 32.8 54.8V8.5Z"
          fill="url(#itfHong)"
        />
        {/* Cinturón central negro */}
        <rect x="11.5" y="28" width="41" height="8" rx="2" fill="#060911" />
        <path
          d="M19 32H45"
          stroke="#F8FAFC"
          strokeWidth="2"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
        {/* Rombo central con punto dorado */}
        <path
          d="M32 22.5L40.5 32L32 41.5L23.5 32L32 22.5Z"
          fill="#060911"
          stroke="#F8FAFC"
          strokeWidth="2.2"
        />
        <circle cx="32" cy="32" r="2.8" fill="#F59E0B" />
        <defs>
          <linearGradient
            id="itfChong"
            x1="12.5"
            y1="9"
            x2="31.2"
            y2="55"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#3B82F6" />
            <stop offset="1" stopColor="#133B99" />
          </linearGradient>
          <linearGradient
            id="itfHong"
            x1="51.5"
            y1="9"
            x2="32.8"
            y2="55"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#EF4444" />
            <stop offset="1" stopColor="#991318" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
