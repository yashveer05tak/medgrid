import React from "react";

export function MedgridLogo({
  className = "h-9 w-9",
  tone = "emerald",
  decorative = true,
}: {
  className?: string;
  tone?: "emerald" | "staff" | "dark" | "light";
  decorative?: boolean;
}) {
  const uid = React.useId().replace(/:/g, "");
  const gradId = `mg-bg-${tone}-${uid}`;

  const bg = tone === "light" ? "#ffffff" : `url(#${gradId})`;
  const fg = tone === "light" ? "#0d7a4f" : "#ffffff";
  const gridStroke = tone === "light" ? "rgba(13,122,79,0.16)" : "rgba(255,255,255,0.22)";
  const accentDot = tone === "staff" ? "#7dd3fc" : tone === "light" ? "#0369a1" : "#6ee7b7";

  const stopStart =
    tone === "staff" ? "#0284c7" : tone === "dark" ? "#1c3d30" : "#16a34a";
  const stopEnd =
    tone === "staff" ? "#0e3a5c" : tone === "dark" ? "#0b1a14" : "#0f5132";

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...(decorative
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": "Medgrid logo" })}
    >
      {tone !== "light" ? (
        <defs>
          <linearGradient id={gradId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop stopColor={stopStart} />
            <stop offset="1" stopColor={stopEnd} />
          </linearGradient>
        </defs>
      ) : null}

      <rect x="1.5" y="1.5" width="37" height="37" rx="10" fill={bg} />

      <path
        d="M9 14H31M9 26H31M14 9V31M26 9V31"
        stroke={gridStroke}
        strokeWidth="1"
        strokeLinecap="round"
      />

      <path
        d="M17.2 8.5H22.8C23.68 8.5 24.4 9.22 24.4 10.1V15.6H29.9C30.78 15.6 31.5 16.32 31.5 17.2V22.8C31.5 23.68 30.78 24.4 29.9 24.4H24.4V29.9C24.4 30.78 23.68 31.5 22.8 31.5H17.2C16.32 31.5 15.6 30.78 15.6 29.9V24.4H10.1C9.22 24.4 8.5 23.68 8.5 22.8V17.2C8.5 16.32 9.22 15.6 10.1 15.6H15.6V10.1C15.6 9.22 16.32 8.5 17.2 8.5Z"
        fill={fg}
      />

      <path
        d="M10.5 20H15.2L17.4 15.5L20.3 24.5L22.8 18.2L24.5 20H29.5"
        stroke={tone === "light" ? "#ffffff" : tone === "staff" ? "#0e2738" : "#0f3d28"}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <circle cx="9" cy="9" r="1.4" fill={accentDot} />
      <circle cx="31" cy="31" r="1.4" fill={accentDot} />
    </svg>
  );
}
