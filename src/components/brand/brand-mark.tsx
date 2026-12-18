import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
}

/**
 * Original PennyPerToken brand mark: interlocking token rings with a
 * champagne-gold efficiency axis.
 */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("size-7 shrink-0", className)}
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        fill="#101426"
        stroke="#29243D"
        strokeWidth="1.5"
      />
      <circle
        cx="13.25"
        cy="16"
        r="6.25"
        stroke="#DFC38A"
        strokeWidth="1.9"
      />
      <circle
        cx="18.75"
        cy="16"
        r="6.25"
        stroke="#A78BFA"
        strokeWidth="1.9"
      />
      <path
        d="M16 11.4V20.6"
        stroke="#DFC38A"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
