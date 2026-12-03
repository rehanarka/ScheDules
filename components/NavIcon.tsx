export type NavIconName =
  | "dashboard"
  | "calendar"
  | "tasks"
  | "insight"
  | "settings";

export default function NavIcon({
  name,
  className = "h-4 w-4",
}: {
  name: NavIconName;
  className?: string;
}) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };

  switch (name) {
    case "dashboard":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M8 3v4M16 3v4M3 10h18" />
        </svg>
      );
    case "tasks":
      return (
        <svg {...common}>
          <path d="M9 5h9M9 12h9M9 19h9" />
          <path d="M4 5l1.5 1.5L8 4" />
          <path d="M4 12l1.5 1.5L8 11" />
          <path d="M4 19l1.5 1.5L8 18" />
        </svg>
      );
    case "insight":
      return (
        <svg {...common}>
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <path d="M4 6h9M17 6h3M4 12h4M12 12h8M4 18h8M16 18h4" />
          <circle cx="15" cy="6" r="2" />
          <circle cx="10" cy="12" r="2" />
          <circle cx="14" cy="18" r="2" />
        </svg>
      );
  }
}
