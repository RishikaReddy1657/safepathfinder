import { motion } from "framer-motion";
import { EvacuationRoute } from "@/lib/evacuation-types";
import { Clock, MapPin, Users, ShieldCheck, Accessibility, Stethoscope, ChevronRight, Wind, Coffee, AlertTriangle } from "lucide-react";

interface RouteCardProps {
  route: EvacuationRoute;
  recommended?: boolean;
  degraded?: boolean;
  onSelect: (route: EvacuationRoute) => void;
}

function getCrowdColor(level: number) {
  if (level < 30) return "text-safe";
  if (level < 60) return "text-warning";
  return "text-danger";
}

function getCrowdBg(level: number) {
  if (level < 30) return "bg-safe/15";
  if (level < 60) return "bg-warning/15";
  return "bg-danger/15";
}

function getRouteTypeBadge(type: EvacuationRoute["type"]) {
  switch (type) {
    case "speed":    return { label: "Fast Route",  className: "bg-info/20 text-info" };
    case "balanced": return { label: "Balanced",    className: "bg-warning/20 text-warning" };
    case "safe":     return { label: "Safest",      className: "bg-safe/20 text-safe" };
  }
}

export default function RouteCard({ route, recommended, degraded, onSelect }: RouteCardProps) {
  const badge = getRouteTypeBadge(route.type);

  return (
    <motion.button
      onClick={() => onSelect(route)}
      whileTap={{ scale: 0.98 }}
      className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
        degraded
          ? "border-danger bg-danger/5"
          : recommended
          ? "border-primary bg-primary/5 glow-primary"
          : "border-border bg-card hover:border-muted-foreground/30"
      }`}
    >
      {/* Degraded warning banner */}
      {degraded && (
        <div className="flex items-center gap-2 mb-2 px-2 py-1 rounded-md bg-danger/15 border border-danger/30">
          <AlertTriangle className="w-3.5 h-3.5 text-danger shrink-0" />
          <span className="text-xs text-danger font-mono">Hazard reported on this route — use caution</span>
        </div>
      )}
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            {recommended && (
              <span className="text-[10px] font-mono uppercase tracking-wider bg-primary/20 text-primary px-2 py-0.5 rounded-full">
                Best Match
              </span>
            )}
            <span className={`text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full ${badge.className}`}>
              {badge.label}
            </span>
          </div>
          <h3 className="font-bold text-base leading-tight">{route.name}</h3>
          {/* Destination */}
          <div className="flex items-center gap-1 mt-1">
            <MapPin className="w-3 h-3 text-safe shrink-0" />
            <span className="text-[11px] text-safe font-mono truncate">{route.destination}</span>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-muted-foreground mt-1 shrink-0" />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3 mb-3">
        <div className="flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="text-sm font-mono">{route.distance}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="text-sm font-mono">{route.estimatedTime}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-safe" />
          <span className="text-sm font-mono">{route.safetyScore}%</span>
        </div>
      </div>

      {/* Feature badges */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-md ${getCrowdBg(route.crowdLevel)}`}>
          <Users className={`w-3.5 h-3.5 ${getCrowdColor(route.crowdLevel)}`} />
          <span className={`text-xs font-mono ${getCrowdColor(route.crowdLevel)}`}>
            {route.crowdLevel}% full
          </span>
        </div>
        {route.isWheelchairAccessible && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-info/10">
            <Accessibility className="w-3.5 h-3.5 text-info" />
            <span className="text-xs text-info">Accessible</span>
          </div>
        )}
        {route.hasMedicalStops && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-safe/10">
            <Stethoscope className="w-3.5 h-3.5 text-safe" />
            <span className="text-xs text-safe">{route.medicalStops} medical</span>
          </div>
        )}
        {route.hasOxygenStations && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-info/10">
            <Wind className="w-3.5 h-3.5 text-info" />
            <span className="text-xs text-info">O₂ stations</span>
          </div>
        )}
        {route.hasRestPoints && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-warning/10">
            <Coffee className="w-3.5 h-3.5 text-warning" />
            <span className="text-xs text-warning">Rest points</span>
          </div>
        )}
      </div>
    </motion.button>
  );
}
