import { motion } from "framer-motion";
import { DTNStatus, DTNPacket } from "@/lib/evacuation-types";
import { Wifi, WifiOff, Radio, ArrowUpDown, Clock } from "lucide-react";

interface DTNPanelProps {
  status: DTNStatus;
  packets: DTNPacket[];
}

function getNetworkIcon(mode: DTNStatus["networkMode"]) {
  switch (mode) {
    case "online": return <Wifi className="w-4 h-4 text-safe" />;
    case "dtn": return <Radio className="w-4 h-4 text-warning pulse-emergency" />;
    case "offline": return <WifiOff className="w-4 h-4 text-danger" />;
  }
}

function getNetworkLabel(mode: DTNStatus["networkMode"]) {
  switch (mode) {
    case "online": return "Connected";
    case "dtn": return "DTN Mesh Active";
    case "offline": return "No Network";
  }
}

function getPacketColor(type: DTNPacket["type"]) {
  switch (type) {
    case "hazard": return "text-danger";
    case "route": return "text-safe";
    case "crowd": return "text-warning";
    case "medical": return "text-info";
  }
}

function timeAgo(date: Date) {
  const secs = Math.floor((Date.now() - date.getTime()) / 1000);
  if (secs < 60) return `${secs}s ago`;
  return `${Math.floor(secs / 60)}m ago`;
}

export default function DTNPanel({ status, packets }: DTNPanelProps) {
  return (
    <div className="space-y-4">
      {/* Status bar */}
      <div className="flex items-center gap-3 p-3 rounded-lg bg-card border border-border">
        {getNetworkIcon(status.networkMode)}
        <div className="flex-1">
          <div className="text-sm font-semibold">{getNetworkLabel(status.networkMode)}</div>
          <div className="text-xs text-muted-foreground font-mono">
            {status.nearbyDevices} devices nearby · {status.packetsRelayed} packets relayed
          </div>
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="w-3 h-3" />
          {status.lastSync ? timeAgo(status.lastSync) : "Never"}
        </div>
      </div>

      {/* Packet feed */}
      <div>
        <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-2">
          <ArrowUpDown className="w-3 h-3" />
          Recent Mesh Data
        </h3>
        <div className="space-y-2">
          {packets.map((pkt, i) => (
            <motion.div
              key={pkt.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="p-3 rounded-lg bg-secondary/50 border border-border"
            >
              <div className="flex items-center justify-between mb-1">
                <span className={`text-xs font-mono uppercase font-bold ${getPacketColor(pkt.type)}`}>
                  {pkt.type}
                </span>
                <span className="text-[10px] text-muted-foreground font-mono">
                  {pkt.hops} hops · {timeAgo(pkt.timestamp)}
                </span>
              </div>
              <p className="text-sm">{pkt.data}</p>
              <p className="text-[10px] text-muted-foreground font-mono mt-1">from {pkt.origin}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
