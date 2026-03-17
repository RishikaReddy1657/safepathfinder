import { useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, Map, Radio, AlertTriangle, Settings, ArrowLeft, Zap, Activity } from "lucide-react";
import {
  EvacueeProfile,
  EvacuationRoute,
  calculatePriorityScore,
  selectRoutesForProfile,
  getProfileSummary,
} from "@/lib/evacuation-types";
import { useDynamicRoutes } from "@/hooks/use-dynamic-routes";
import RouteCard from "@/components/RouteCard";
import RouteMap from "@/components/RouteMap";
import DTNPanel from "@/components/DTNPanel";
import HazardFeed from "@/components/HazardFeed";
import ProfileSetup from "@/components/ProfileSetup";

import SimulationDashboard from "@/components/SimulationDashboard";

type Tab = "routes" | "hazards" | "dtn" | "sim";

export default function EvacuationDashboard() {
  const [profile, setProfile] = useState<EvacueeProfile | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<EvacuationRoute | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("routes");
  const { routes: liveRoutes, hazards, dtnStatus, packets, degradedRouteIds } = useDynamicRoutes();

  if (!profile) {
    return <ProfileSetup onComplete={setProfile} />;
  }

  const priority = calculatePriorityScore(profile);
  const rankedRoutes = selectRoutesForProfile(profile, liveRoutes);

  const priorityColor =
    priority >= 80 ? "bg-danger" : priority >= 60 ? "bg-warning" : "bg-safe";
  const priorityLabel =
    priority >= 80 ? "Critical Priority" : priority >= 60 ? "High Priority" : "Standard";

  const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
    { id: "routes",  label: "Routes",  icon: <Map className="w-4 h-4" /> },
    { id: "hazards", label: "Hazards", icon: <AlertTriangle className="w-4 h-4" /> },
    { id: "dtn",     label: "Mesh",    icon: <Radio className="w-4 h-4" /> },
    { id: "sim",     label: "Sim",     icon: <Activity className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Top bar */}
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
            <Shield className="w-4 h-4 text-primary" />
          </div>
          <div>
            <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider block">EvacGuard AI</span>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${dtnStatus.networkMode === "dtn" ? "bg-warning pulse-emergency" : dtnStatus.networkMode === "online" ? "bg-safe" : "bg-danger"}`} />
              <span className="text-xs font-mono text-muted-foreground">
                {dtnStatus.networkMode === "dtn" ? "DTN Active" : dtnStatus.networkMode === "online" ? "Online" : "Offline"}
              </span>
            </div>
          </div>
        </div>
        <button onClick={() => setProfile(null)} className="p-2 rounded-lg bg-secondary hover:bg-secondary/80">
          <Settings className="w-4 h-4 text-secondary-foreground" />
        </button>
      </div>

      {/* Priority + profile summary */}
      <div className="px-4 py-2 space-y-2">
        <div className="flex items-center gap-3 p-3 rounded-lg bg-card border border-border">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-primary" />
            <span className="text-xs font-mono text-muted-foreground">Priority</span>
          </div>
          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${priorityColor}`}
              initial={{ width: 0 }}
              animate={{ width: `${priority}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
            />
          </div>
          <span className="text-xs font-mono font-bold text-primary">{priority}</span>
          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
            priority >= 80 ? "bg-danger/20 text-danger" :
            priority >= 60 ? "bg-warning/20 text-warning" :
            "bg-safe/20 text-safe"
          }`}>{priorityLabel}</span>
        </div>
        <div className="px-1">
          <p className="text-[11px] font-mono text-muted-foreground">
            Profile: <span className="text-foreground">{getProfileSummary(profile)}</span>
          </p>
        </div>
      </div>

      {/* Selected route map — full panel, no animation wrapper that collapses height */}
      {selectedRoute && (
        <div className="px-4 pb-2">
          <button
            onClick={() => setSelectedRoute(null)}
            className="flex items-center gap-1 text-xs text-muted-foreground mb-2 hover:text-foreground"
          >
            <ArrowLeft className="w-3 h-3" /> All routes
          </button>
          <RouteMap route={selectedRoute} hazards={hazards} />
          <div className="mt-2 p-3 rounded-lg bg-safe/10 border border-safe/20">
            <p className="text-sm font-semibold text-safe">Following: {selectedRoute.name}</p>
            <p className="text-xs text-muted-foreground font-mono">
              ETA {selectedRoute.estimatedTime} · {selectedRoute.distance} · Safety {selectedRoute.safetyScore}%
            </p>
            <p className="text-xs text-muted-foreground font-mono mt-1">
              Destination: {selectedRoute.destination}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="px-4 flex gap-1 border-b border-border">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.icon}
            {tab.label}
            {tab.id === "hazards" && (
              <span className="ml-1 w-5 h-5 rounded-full bg-danger text-danger-foreground text-[10px] font-bold flex items-center justify-center">
                {hazards.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <AnimatePresence mode="wait">
          {activeTab === "routes" && (
            <motion.div key="routes" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
              <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                <p className="text-xs font-mono text-primary font-semibold mb-0.5">
                  Routes for Age Group {profile.ageGroup}
                </p>
                <p className="text-[11px] text-muted-foreground font-mono">
                  Showing routes to separate safe zones — ranked by your specific needs
                </p>
              </div>
              {rankedRoutes.map((route, i) => (
                <RouteCard
                  key={route.id}
                  route={route}
                  recommended={i === 0}
                  degraded={degradedRouteIds.has(route.id)}
                  onSelect={setSelectedRoute}
                />
              ))}
            </motion.div>
          )}

          {activeTab === "hazards" && (
            <motion.div key="hazards" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <HazardFeed hazards={hazards} />
            </motion.div>
          )}

          {activeTab === "dtn" && (
            <motion.div key="dtn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <DTNPanel status={dtnStatus} packets={packets} />
            </motion.div>
          )}

          {activeTab === "sim" && (
            <motion.div key="sim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <SimulationDashboard />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Emergency button */}
      <div className="p-4 border-t border-border">
        <button className="w-full py-4 rounded-xl bg-danger text-danger-foreground font-bold text-lg glow-danger pulse-emergency">
          🆘 Emergency SOS
        </button>
      </div>
    </div>
  );
}
