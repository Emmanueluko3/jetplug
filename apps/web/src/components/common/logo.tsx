import React from "react";

interface LogoProps {
  className?: string;
  variant?: "light" | "dark";
  showTagline?: boolean;
}

export const JetPlugLogo: React.FC<LogoProps> = ({
  className = "h-10 lg:h-12",
  variant = "light",
  showTagline = true,
}) => {
  const isDark = variant === "dark";
  const textColor = isDark ? "#F8FAFC" : "#0F172A";
  const taglineColor = isDark ? "#94A3B8" : "#64748B";

  return (
    <div className={`inline-flex items-center select-none shrink-0 ${className}`}>
      <svg
        viewBox={showTagline ? "0 0 410 92" : "0 0 350 78"}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-auto block"
        style={{ aspectRatio: showTagline ? "410 / 92" : "350 / 78" }}
      >
        <defs>
          <linearGradient id={`tealGrad_${variant}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00F5A0" />
            <stop offset="100%" stopColor="#00D285" />
          </linearGradient>
          <linearGradient id={`amberGrad_${variant}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
          <filter id={`glow_${variant}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#00D285" floodOpacity="0.4" />
          </filter>
        </defs>

        {/* Aerodynamic Supersonic Jet-Bolt Emblem */}
        <g transform="translate(6, 6) scale(0.92)">
          {/* Dual angled wing chevrons */}
          <path
            d="M 12 28 L 48 42 L 32 58 L 8 46 Z"
            fill={`url(#tealGrad_${variant})`}
            opacity="0.8"
          />
          <path
            d="M 6 60 L 32 68 L 22 82 L 4 72 Z"
            fill={`url(#tealGrad_${variant})`}
            opacity="0.5"
          />
          {/* Main High-Voltage Supersonic Lightning Bolt */}
          <path
            d="M 52 4 L 94 44 L 56 50 L 84 92 L 22 50 L 52 46 Z"
            fill={`url(#tealGrad_${variant})`}
            filter={`url(#glow_${variant})`}
          />
          {/* Dual angled EV charging prongs */}
          <rect
            x="78"
            y="22"
            width="19"
            height="6.5"
            rx="3.2"
            transform="rotate(32 78 22)"
            fill={`url(#amberGrad_${variant})`}
          />
          <rect
            x="90"
            y="40"
            width="19"
            height="6.5"
            rx="3.2"
            transform="rotate(32 90 40)"
            fill={`url(#amberGrad_${variant})`}
          />
          {/* Energy Core */}
          <circle cx="54" cy="48" r="4.5" fill="#FFFFFF" opacity="0.95" />
          <circle cx="54" cy="48" r="7.5" fill={`url(#amberGrad_${variant})`} opacity="0.45" />
        </g>

        {/* Wordmark: JET (textColor) PLUG (Electric Teal) */}
        <text
          x="114"
          y="62"
          fill={textColor}
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Montserrat, sans-serif"
          fontWeight="900"
          fontSize="50"
          letterSpacing="-1.5"
        >
          JET<tspan fill="#00D285">PLUG</tspan>
        </text>

        {/* Tagline */}
        {showTagline && (
          <text
            x="116"
            y="82"
            fill={taglineColor}
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
            fontWeight="700"
            fontSize="10"
            letterSpacing="3"
          >
            ON-DEMAND EV CHARGING
          </text>
        )}
      </svg>
    </div>
  );
};

export const JetPlugLogoIcon: React.FC<{ className?: string }> = ({
  className = "h-8 w-8",
}) => {
  return (
    <div className={`inline-flex items-center justify-center shrink-0 ${className}`}>
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full block"
      >
        <defs>
          <linearGradient id="iconTealGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00F5A0" />
            <stop offset="100%" stopColor="#00D285" />
          </linearGradient>
          <linearGradient id="iconAmberGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <g transform="translate(4, 4) scale(0.92)">
          <path
            d="M 12 28 L 48 42 L 32 58 L 8 46 Z"
            fill="url(#iconTealGrad)"
            opacity="0.8"
          />
          <path
            d="M 6 60 L 32 68 L 22 82 L 4 72 Z"
            fill="url(#iconTealGrad)"
            opacity="0.5"
          />
          <path
            d="M 52 4 L 94 44 L 56 50 L 84 92 L 22 50 L 52 46 Z"
            fill="url(#iconTealGrad)"
          />
          <rect
            x="78"
            y="22"
            width="19"
            height="6.5"
            rx="3.2"
            transform="rotate(32 78 22)"
            fill="url(#iconAmberGrad)"
          />
          <rect
            x="90"
            y="40"
            width="19"
            height="6.5"
            rx="3.2"
            transform="rotate(32 90 40)"
            fill="url(#iconAmberGrad)"
          />
          <circle cx="54" cy="48" r="4.5" fill="#FFFFFF" opacity="0.95" />
        </g>
      </svg>
    </div>
  );
};

export default JetPlugLogo;
