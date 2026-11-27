import { ICONS, type IconName } from "@/data/icons";

export default function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d={ICONS[name]} />
    </svg>
  );
}
