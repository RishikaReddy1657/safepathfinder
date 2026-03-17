import { HazardAlert } from "@/lib/evacuation-types";
import { Flame, Droplets, Ban, Building2, Biohazard, AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";

interface HazardFeedProps {
  hazards: HazardAlert[];
}

function getHazardIcon(type: HazardAlert["type"]) {
  switch (type) {
    case "fire": return <Flame className="w-4 h-4" />;
    case "flood": return <Droplets className="w-4 h-4" />;
    case "blocked": return <Ban className="w-4 h-4" />;
    case "collapse": return <Building2 className="w-4 h-4" />;
    case "chemical": return <Biohazard className="w-4 h-4" />;
  }
}

function getSeverityStyle(severity: HazardAlert["severity"]) {
  switch (severity) {
    case "critical": return "border-danger bg-danger/10 text-danger";
    case "high": return "border-warning bg-warning/10 text-warning";
    case "medium": return "border-info bg-info/10 text-info";
    case "low": return "border-muted bg-muted text-muted-foreground";
  }
}

export default function HazardFeed({ hazards }: HazardFeedProps) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-2 mb-3">
        <AlertTriangle className="w-3 h-3" />
        Active Hazards
      </h3>
      {hazards.map((h, i) => (
        <motion.div
          key={h.id}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.1 }}
          className={`p-3 rounded-lg border-l-4 ${getSeverityStyle(h.severity)}`}
        >
          <div className="flex items-center gap-2 mb-1">
            {getHazardIcon(h.type)}
            <span className="text-xs font-mono uppercase font-bold">{h.severity}</span>
          </div>
          <p className="text-sm text-foreground">{h.message}</p>
        </motion.div>
      ))}
    </div>
  );
}
