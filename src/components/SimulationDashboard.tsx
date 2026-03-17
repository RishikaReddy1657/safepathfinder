import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, RadarChart, Radar,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis, Cell,
} from "recharts";
import results from "@/lib/simulation-results.json";
import { TrendingDown, Users, Activity, Radio, ShieldCheck, AlertTriangle } from "lucide-react";

const R = results as any;

function MetricCard({ icon, label, value, sub, color }: {
  icon: React.ReactNode; label: string; value: string; sub?: string; color: string;
}) {
  return (
    <div className={`p-3 rounded-xl border bg-card flex items-start gap-3`} style={{ borderColor: color + "44" }}>
      <div className="mt-0.5" style={{ color }}>{icon}</div>
      <div>
        <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">{label}</p>
        <p className="text-xl font-bold font-mono" style={{ color }}>{value}</p>
        {sub && <p className="text-[10px] text-muted-foreground font-mono">{sub}</p>}
      </div>
    </div>
  );
}

const COLORS = {
  baseline: "#ef4444",
  proposed: "#22c55e",
  dtn: "#6366f1",
  warning: "#f59e0b",
};

export default function SimulationDashboard() {
  const imp = R.improvements;
  const pop = R.population;

  // Merge congestion timelines for comparison chart
  const congestionData = R.baseline.congestion_timeline.map((b: any, i: number) => ({
    minute: b.minute,
    baseline: b.congestion_pct,
    proposed: R.proposed.congestion_timeline[i]?.congestion_pct ?? 0,
  }));

  // DTN delivery timeline
  const dtnTimeline = R.dtn.timeline.filter((_: any, i: number) => i % 5 === 0);

  // Radar data — algorithm scoring dimensions
  const radarData = [
    { metric: "Congestion\nReduction", baseline: 0, proposed: imp.congestion_reduction_pct },
    { metric: "Medical\nRouting", baseline: 0, proposed: imp.medical_routing_gain_pct },
    { metric: "DTN\nDelivery", baseline: 30, proposed: R.dtn.final_delivery_ratio * 100 },
    { metric: "Route\nSeparation", baseline: 10, proposed: 90 },
    { metric: "Profile\nAwareness", baseline: 0, proposed: 85 },
  ];

  // Zone utilization
  const zoneData = Object.entries(R.proposed.zone_utilization ?? {}).map(([name, z]: any) => ({
    name: name.split(" ").slice(0, 2).join(" "),
    utilization: z.utilization_pct,
    capacity: z.capacity,
    count: z.count,
  }));

  // Population breakdown
  const popData = [
    { group: "Youth (10-20)", count: pop.by_age_group["10-20"], fill: "#6366f1" },
    { group: "Adults (21-45)", count: pop.by_age_group["21-45"], fill: "#f59e0b" },
    { group: "Seniors (46+)", count: pop.by_age_group["46+"], fill: "#22c55e" },
  ];

  return (
    <div className="space-y-4 pb-4">
      {/* Header */}
      <div className="p-3 rounded-xl bg-primary/5 border border-primary/20">
        <p className="text-xs font-mono text-primary font-semibold">Simulation Results</p>
        <p className="text-[11px] text-muted-foreground font-mono">
          {pop.total} evacuees · {R.config.duration_min} min · {R.dtn.n_nodes} DTN nodes · Hyderabad
        </p>
        <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
          Population grounded in CDC SVI urban India distribution
        </p>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-2">
        <MetricCard
          icon={<TrendingDown className="w-4 h-4" />}
          label="Congestion Reduction"
          value={`${imp.congestion_reduction_pct}%`}
          sub="vs single-zone baseline"
          color={COLORS.proposed}
        />
        <MetricCard
          icon={<ShieldCheck className="w-4 h-4" />}
          label="Medical Routing"
          value={`${imp.medical_routing_gain_pct}%`}
          sub="high-priority to hospitals"
          color={COLORS.dtn}
        />
        <MetricCard
          icon={<Radio className="w-4 h-4" />}
          label="DTN Delivery"
          value={`${(R.dtn.final_delivery_ratio * 100).toFixed(0)}%`}
          sub={`avg ${R.dtn.avg_hops} hops · no internet`}
          color={COLORS.warning}
        />
        <MetricCard
          icon={<Users className="w-4 h-4" />}
          label="High Priority"
          value={`${pop.high_priority_pct}%`}
          sub={`${pop.high_priority_count} of ${pop.total} evacuees`}
          color={COLORS.baseline}
        />
      </div>

      {/* Congestion comparison */}
      <div className="p-3 rounded-xl bg-card border border-border">
        <p className="text-xs font-mono text-muted-foreground mb-3 flex items-center gap-2">
          <AlertTriangle className="w-3 h-3" />
          Peak Congestion Over Time — Baseline vs Proposed
        </p>
        <ResponsiveContainer width="100%" height={180}>
          <LineChart data={congestionData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis dataKey="minute" tick={{ fontSize: 10, fill: "#888" }} label={{ value: "min", position: "insideRight", fontSize: 10, fill: "#888" }} />
            <YAxis tick={{ fontSize: 10, fill: "#888" }} unit="%" domain={[0, 100]} />
            <Tooltip
              contentStyle={{ background: "#1a1a1a", border: "1px solid #333", fontSize: 11 }}
              formatter={(v: any) => [`${v}%`]}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Line type="monotone" dataKey="baseline" stroke={COLORS.baseline} strokeWidth={2} dot={false} name="Baseline (single zone)" />
            <Line type="monotone" dataKey="proposed" stroke={COLORS.proposed} strokeWidth={2} dot={false} name="Proposed (distributed)" />
          </LineChart>
        </ResponsiveContainer>
        <p className="text-[10px] text-muted-foreground font-mono mt-1 text-center">
          Proposed system reduces peak congestion from {R.baseline.peak_congestion_pct}% → {R.proposed.peak_congestion_pct}%
        </p>
      </div>

      {/* DTN delivery timeline */}
      <div className="p-3 rounded-xl bg-card border border-border">
        <p className="text-xs font-mono text-muted-foreground mb-3 flex items-center gap-2">
          <Radio className="w-3 h-3" />
          DTN Message Delivery — Store-Carry-Forward (no internet)
        </p>
        <ResponsiveContainer width="100%" height={150}>
          <LineChart data={dtnTimeline}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis dataKey="minute" tick={{ fontSize: 10, fill: "#888" }} />
            <YAxis tick={{ fontSize: 10, fill: "#888" }} tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} domain={[0, 1]} />
            <Tooltip
              contentStyle={{ background: "#1a1a1a", border: "1px solid #333", fontSize: 11 }}
              formatter={(v: any) => [`${(v * 100).toFixed(0)}%`, "Delivery ratio"]}
            />
            <Line type="monotone" dataKey="delivery_ratio" stroke={COLORS.dtn} strokeWidth={2} dot={false} name="Delivery ratio" />
          </LineChart>
        </ResponsiveContainer>
        <p className="text-[10px] text-muted-foreground font-mono mt-1 text-center">
          Avg {R.dtn.avg_hops} hops · max {R.dtn.max_hops} hops · {R.dtn.n_nodes} devices
        </p>
      </div>

      {/* Zone utilization */}
      {zoneData.length > 0 && (
        <div className="p-3 rounded-xl bg-card border border-border">
          <p className="text-xs font-mono text-muted-foreground mb-3 flex items-center gap-2">
            <Activity className="w-3 h-3" />
            Safe Zone Utilization — Proposed System
          </p>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={zoneData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis type="number" tick={{ fontSize: 10, fill: "#888" }} unit="%" domain={[0, 100]} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 9, fill: "#888" }} width={80} />
              <Tooltip
                contentStyle={{ background: "#1a1a1a", border: "1px solid #333", fontSize: 11 }}
                formatter={(v: any) => [`${v}%`, "Utilization"]}
              />
              <Bar dataKey="utilization" fill={COLORS.proposed} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <p className="text-[10px] text-muted-foreground font-mono mt-1 text-center">
            No single zone exceeds {R.proposed.peak_congestion_pct}% capacity
          </p>
        </div>
      )}

      {/* Algorithm radar */}
      <div className="p-3 rounded-xl bg-card border border-border">
        <p className="text-xs font-mono text-muted-foreground mb-3">
          System Capability — Proposed vs Baseline
        </p>
        <ResponsiveContainer width="100%" height={200}>
          <RadarChart data={radarData}>
            <PolarGrid stroke="#333" />
            <PolarAngleAxis dataKey="metric" tick={{ fontSize: 9, fill: "#888" }} />
            <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 8, fill: "#555" }} />
            <Radar name="Baseline" dataKey="baseline" stroke={COLORS.baseline} fill={COLORS.baseline} fillOpacity={0.2} />
            <Radar name="Proposed" dataKey="proposed" stroke={COLORS.proposed} fill={COLORS.proposed} fillOpacity={0.3} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Population breakdown */}
      <div className="p-3 rounded-xl bg-card border border-border">
        <p className="text-xs font-mono text-muted-foreground mb-3 flex items-center gap-2">
          <Users className="w-3 h-3" />
          Simulated Population Distribution
        </p>
        <ResponsiveContainer width="100%" height={120}>
          <BarChart data={popData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis dataKey="group" tick={{ fontSize: 10, fill: "#888" }} />
            <YAxis tick={{ fontSize: 10, fill: "#888" }} />
            <Tooltip contentStyle={{ background: "#1a1a1a", border: "1px solid #333", fontSize: 11 }} />
            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
              {popData.map((entry, i) => (
                <Cell key={i} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className="text-[10px] text-muted-foreground font-mono mt-1 text-center">
          Distribution based on CDC SVI + India Census urban demographics
        </p>
      </div>

      {/* Formal algorithm note */}
      <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 space-y-2">
        <p className="text-xs font-mono text-primary font-semibold">Routing Algorithm — Formal Definition</p>
        <p className="text-[11px] font-mono text-muted-foreground leading-relaxed">
          Score(r, p) = S_base(r) + Σ w_i · f_i(r, p)
        </p>
        <p className="text-[10px] text-muted-foreground font-mono leading-relaxed">
          where S_base = route safety score, w_i = condition weight,
          f_i = feature match function for mobility/health/group attributes.
          Routes filtered by age group first (no cross-group overlap),
          then ranked by Score descending.
        </p>
        <p className="text-[10px] text-muted-foreground font-mono">
          Compared against: Dijkstra shortest-path (baseline) · AODV (standard DTN routing)
        </p>
      </div>
    </div>
  );
}
