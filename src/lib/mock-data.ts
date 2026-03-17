import { EvacuationRoute, HazardAlert, DTNStatus, DTNPacket } from "./evacuation-types";
import realRoutes from "./real-routes.json";

export const MOCK_ROUTES = realRoutes as unknown as EvacuationRoute[];

export const ORIGIN = { lat: 17.3850, lng: 78.4867, label: "Hussain Sagar Lake Area, Hyderabad" };

export const MOCK_HAZARDS: HazardAlert[] = [
  {
    id: "h1",
    type: "fire",
    severity: "critical",
    message: "Active fire near Lal Bahadur Stadium — Youth Route 1 compromised",
    affectedRouteIds: ["real-10to20-1"],
    lat: 17.4062, lng: 78.4691,
    timestamp: new Date(),
  },
  {
    id: "h2",
    type: "blocked",
    severity: "high",
    message: "Road collapse on Begumpet flyover — Adult Route 1 detour active",
    affectedRouteIds: ["real-10to20-1"],
    lat: 17.4126, lng: 78.4772,
    timestamp: new Date(Date.now() - 300000),
  },
  {
    id: "h3",
    type: "flood",
    severity: "medium",
    message: "Musi River overflow — Dilsukhnagar route partially submerged",
    affectedRouteIds: ["real-21to45-2"],
    lat: 17.3688, lng: 78.5247,
    timestamp: new Date(Date.now() - 600000),
  },
  {
    id: "h4",
    type: "chemical",
    severity: "high",
    message: "Industrial leak near Miyapur — Adult Route 3 avoid zone",
    affectedRouteIds: ["real-21to45-3"],
    lat: 17.4489, lng: 78.3694,
    timestamp: new Date(Date.now() - 120000),
  },
];

export const MOCK_DTN_STATUS: DTNStatus = {
  nearbyDevices: 12,
  packetsRelayed: 47,
  lastSync: new Date(Date.now() - 30000),
  networkMode: "dtn",
};

export const MOCK_DTN_PACKETS: DTNPacket[] = [
  {
    id: "p1",
    type: "hazard",
    data: "Fire near Lal Bahadur Stadium — Youth Route 1 safety degraded",
    hops: 3,
    timestamp: new Date(),
    origin: "Device-A7F",
    affectedRouteId: "real-10to20-1",
    crowdDelta: 0,
  },
  {
    id: "p2",
    type: "crowd",
    data: "Necklace Road Ground filling fast — Youth Route 2 congestion +18%",
    hops: 1,
    timestamp: new Date(Date.now() - 20000),
    origin: "Device-B3C",
    affectedRouteId: "real-10to20-2",
    crowdDelta: 18,
  },
  {
    id: "p3",
    type: "route",
    data: "Osmania General Hospital verified open — Senior Route 1 clear",
    hops: 5,
    timestamp: new Date(Date.now() - 45000),
    origin: "Device-K9D",
    affectedRouteId: "real-46plus-1",
    crowdDelta: -5,
  },
  {
    id: "p4",
    type: "medical",
    data: "Medical camp active at Begumpet Relief Hub — capacity available",
    hops: 2,
    timestamp: new Date(Date.now() - 60000),
    origin: "Device-E2F",
    affectedRouteId: "real-21to45-1",
    crowdDelta: 0,
  },
  {
    id: "p5",
    type: "route",
    data: "Gandhi Hospital oxygen stations restocked — Senior Route 3 recommended",
    hops: 4,
    timestamp: new Date(Date.now() - 90000),
    origin: "Device-M1X",
    affectedRouteId: "real-46plus-3",
    crowdDelta: -8,
  },
  {
    id: "p6",
    type: "hazard",
    data: "Musi River overflow confirmed — Dilsukhnagar route crowd rerouting",
    hops: 2,
    timestamp: new Date(Date.now() - 150000),
    origin: "Device-R4T",
    affectedRouteId: "real-21to45-2",
    crowdDelta: 22,
  },
];
