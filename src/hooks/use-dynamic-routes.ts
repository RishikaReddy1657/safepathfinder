import { useState, useEffect, useCallback } from "react";
import { EvacuationRoute, HazardAlert, DTNPacket, DTNStatus } from "@/lib/evacuation-types";
import { MOCK_ROUTES, MOCK_HAZARDS, MOCK_DTN_STATUS, MOCK_DTN_PACKETS } from "@/lib/mock-data";

export interface DynamicRouteState {
  routes: EvacuationRoute[];
  hazards: HazardAlert[];
  dtnStatus: DTNStatus;
  packets: DTNPacket[];
  // Routes degraded by active hazards
  degradedRouteIds: Set<string>;
}

/**
 * Simulates live DTN mesh updates:
 * - Every 8s a new DTN packet arrives (store-carry-forward simulation)
 * - Crowd levels shift based on packet crowdDelta values
 * - Hazards can degrade route safety scores
 * - New hazards can appear over time (simulating disaster spread)
 */
export function useDynamicRoutes(): DynamicRouteState {
  const [routes, setRoutes] = useState<EvacuationRoute[]>(MOCK_ROUTES);
  const [hazards, setHazards] = useState<HazardAlert[]>(MOCK_HAZARDS);
  const [dtnStatus, setDtnStatus] = useState<DTNStatus>(MOCK_DTN_STATUS);
  const [packets, setPackets] = useState<DTNPacket[]>(MOCK_DTN_PACKETS);
  const [packetCounter, setPacketCounter] = useState(MOCK_DTN_PACKETS.length);

  // Compute which routes are currently degraded by hazards
  const degradedRouteIds = new Set<string>(
    hazards.flatMap(h => h.affectedRouteIds ?? [])
  );

  // Apply crowd deltas from packets to route crowd levels
  const applyPacketToRoutes = useCallback((packet: DTNPacket, currentRoutes: EvacuationRoute[]) => {
    if (!packet.affectedRouteId || !packet.crowdDelta) return currentRoutes;
    return currentRoutes.map(r => {
      if (r.id !== packet.affectedRouteId) return r;
      const newCrowd = Math.min(100, Math.max(0, r.crowdLevel + packet.crowdDelta!));
      return { ...r, crowdLevel: newCrowd };
    });
  }, []);

  // Apply hazard degradation to safety scores
  const applyHazardToRoutes = useCallback((hazard: HazardAlert, currentRoutes: EvacuationRoute[]) => {
    if (!hazard.affectedRouteIds?.length) return currentRoutes;
    const penalty = hazard.severity === "critical" ? 30 : hazard.severity === "high" ? 20 : 10;
    return currentRoutes.map(r => {
      if (!hazard.affectedRouteIds!.includes(r.id)) return r;
      return {
        ...r,
        safetyScore: Math.max(0, r.safetyScore - penalty),
        crowdLevel: Math.min(100, r.crowdLevel + Math.floor(penalty / 2)),
      };
    });
  }, []);

  // Initial hazard application on mount
  useEffect(() => {
    setRoutes(prev => {
      let updated = prev;
      for (const h of MOCK_HAZARDS) updated = applyHazardToRoutes(h, updated);
      return updated;
    });
  }, [applyHazardToRoutes]);

  // Simulate incoming DTN packets every 8 seconds
  useEffect(() => {
    const SIMULATED_PACKETS: Omit<DTNPacket, "id" | "timestamp">[] = [
      {
        type: "crowd",
        data: "Begumpet Relief Hub at 70% capacity — rerouting families to Miyapur",
        hops: 2,
        origin: "Device-C5G",
        affectedRouteId: "real-21to45-1",
        crowdDelta: 12,
      },
      {
        type: "route",
        data: "Kilpauk Medical College confirmed open — Senior Route 3 clear",
        hops: 6,
        origin: "Device-L8P",
        affectedRouteId: "real-46plus-3",
        crowdDelta: -3,
      },
      {
        type: "hazard",
        data: "Fire containment update — Lal Bahadur Stadium area partially reopened",
        hops: 4,
        origin: "Device-A7F",
        affectedRouteId: "real-10to20-1",
        crowdDelta: -10,
      },
      {
        type: "medical",
        data: "Ambulance convoy on Osmania Hospital route — Senior Route 1 priority lane active",
        hops: 1,
        origin: "Device-Q2W",
        affectedRouteId: "real-46plus-1",
        crowdDelta: -5,
      },
      {
        type: "crowd",
        data: "Necklace Road Ground filling fast — Youth Route 2 crowd +20%",
        hops: 3,
        origin: "Device-N7K",
        affectedRouteId: "real-10to20-2",
        crowdDelta: 20,
      },
      {
        type: "route",
        data: "NIMS oxygen restocked — Senior Route 2 recommended for cardiac patients",
        hops: 5,
        origin: "Device-H3J",
        affectedRouteId: "real-46plus-2",
        crowdDelta: 0,
      },
    ];

    let idx = 0;
    const interval = setInterval(() => {
      const template = SIMULATED_PACKETS[idx % SIMULATED_PACKETS.length];
      idx++;

      const newPacket: DTNPacket = {
        ...template,
        id: `live-p${packetCounter + idx}`,
        timestamp: new Date(),
      };

      setPackets(prev => [newPacket, ...prev].slice(0, 12));
      setRoutes(prev => applyPacketToRoutes(newPacket, prev));
      setDtnStatus(prev => ({
        ...prev,
        packetsRelayed: prev.packetsRelayed + 1,
        nearbyDevices: Math.max(5, prev.nearbyDevices + (Math.random() > 0.5 ? 1 : -1)),
        lastSync: new Date(),
      }));
    }, 8000);

    return () => clearInterval(interval);
  }, [applyPacketToRoutes, packetCounter]);

  // Simulate a new hazard appearing after 30s (disaster spread)
  useEffect(() => {
    const timeout = setTimeout(() => {
      const spreadHazard: HazardAlert = {
        id: "h-spread-1",
        type: "flood",
        severity: "high",
        message: "Flood spreading to Secunderabad — Youth Route 3 partially affected",
        affectedRouteIds: ["real-10to20-3"],
        lat: 17.4400,
        lng: 78.4983,
        timestamp: new Date(),
      };
      setHazards(prev => [spreadHazard, ...prev]);
      setRoutes(prev => applyHazardToRoutes(spreadHazard, prev));
      setPackets(prev => [{
        id: "live-spread-1",
        type: "hazard" as const,
        data: "⚠️ DTN relay: Flood spreading to Secunderabad — Youth Route 3 safety degraded",
        hops: 2,
        timestamp: new Date(),
        origin: "Device-F9X",
        affectedRouteId: "real-10to20-3",
        crowdDelta: 15,
      }, ...prev].slice(0, 12));
    }, 30000);

    return () => clearTimeout(timeout);
  }, [applyHazardToRoutes]);

  return { routes, hazards, dtnStatus, packets, degradedRouteIds };
}
