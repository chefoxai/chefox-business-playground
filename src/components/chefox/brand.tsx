import { ChartNoAxesColumnIncreasing } from "lucide-react";
import { Link } from "@tanstack/react-router";
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" aria-label="Chefox AI home" className="flex items-center gap-2.5">
      <div className="brand-mark">
        C<ChartNoAxesColumnIncreasing />
      </div>
      {!compact && (
        <div className="brand-name">
          Che<span>fox</span>
          <small>AI</small>
        </div>
      )}
    </Link>
  );
}
