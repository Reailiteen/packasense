import Image from "next/image";
import { cn } from "@/lib/utils";

type BrandProps = {
  compact?: boolean;
  className?: string;
};

export function Brand({ compact = false, className }: BrandProps) {
  return (
    <span className={cn("brand-lockup", compact && "brand-lockup-compact", className)}>
      <Image
        alt=""
        aria-hidden
        className="brand-symbol"
        width={35}
        height={35}
        src="/brand/symbol.svg"
        priority
      />
      <span className="brand-wordmark">PackaSense</span>
    </span>
  );
}
