import { siteConfig } from "@/config/site";

interface BuyMeACoffeeButtonProps {
  variant?: "default" | "compact" | "lg";
  label?: string;
}

function CoffeeCupIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17 8h1.5a3.5 3.5 0 0 1 0 7H17" />
      <path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" />
      <line x1="7" y1="3" x2="7" y2="5" />
      <line x1="11" y1="2.5" x2="11" y2="5" />
      <line x1="15" y1="3" x2="15" y2="5" />
    </svg>
  );
}

export function BuyMeACoffeeButton({
  variant = "default",
  label = "Buy me a coffee",
}: BuyMeACoffeeButtonProps) {
  const sizeClass =
    variant === "compact"
      ? "bmc-button bmc-compact"
      : variant === "lg"
        ? "bmc-button bmc-lg"
        : "bmc-button";

  return (
    <a
      className={sizeClass}
      href={siteConfig.buyMeACoffeeUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      <CoffeeCupIcon />
      <span>{label}</span>
    </a>
  );
}
