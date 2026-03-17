// Evacuation system types

export type AgeGroup = "10-20" | "21-45" | "46+";
export type MobilityStatus = "normal" | "limited" | "wheelchair" | "injured";
export type HealthCondition = "heart" | "asthma" | "diabetes" | "pregnancy" | "other" | "none";
export type GroupSize = "individual" | "family" | "group";

export interface EvacueeProfile {
  age: number;
  ageGroup: AgeGroup;
  mobility: MobilityStatus;
  healthConditions: HealthCondition[];
  groupSize: GroupSize;
  groupCount: number;
}

export interface RoutePoint {
  lat: number;
  lng: number;
  label: string;
}

export interface EvacuationRoute {
  id: string;
  name: string;
  // Which age group this route is designed for
  targetAgeGroup: AgeGroup;
  type: "speed" | "balanced" | "safe";
  distance: string;
  estimatedTime: string;
  crowdLevel: number; // 0-100
  hasRamps: boolean;
  hasMedicalStops: boolean;
  medicalStops: number;
  safetyScore: number; // 0-100
  // Destination is unique per route — no two routes share the same safe zone
  destination: string;
  // Specific features relevant to filtering
  isWheelchairAccessible: boolean;
  hasOxygenStations: boolean; // for asthma/heart
  hasRestPoints: boolean;     // for elderly/injured
  terrainType: "flat" | "mixed" | "stairs"; // stairs = bad for wheelchair/elderly
  points: RoutePoint[];
  // Why this route suits certain profiles
  suitabilityTags: string[];
}

export interface HazardAlert {
  id: string;
  type: "fire" | "flood" | "blocked" | "collapse" | "chemical";
  severity: "low" | "medium" | "high" | "critical";
  message: string;
  timestamp: Date;
  // Routes directly impacted by this hazard
  affectedRouteIds?: string[];
  // Approximate location of hazard (real coords)
  lat?: number;
  lng?: number;
}

export interface DTNPacket {
  id: string;
  type: "hazard" | "route" | "crowd" | "medical";
  data: string;
  hops: number;
  timestamp: Date;
  origin: string;
  // Which route this packet updates
  affectedRouteId?: string;
  // Positive = more crowded, negative = less crowded (applied to route crowdLevel)
  crowdDelta?: number;
}

export interface DTNStatus {
  nearbyDevices: number;
  packetsRelayed: number;
  lastSync: Date | null;
  networkMode: "online" | "dtn" | "offline";
}

export function getAgeGroup(age: number): AgeGroup {
  if (age <= 20) return "10-20";
  if (age <= 45) return "21-45";
  return "46+";
}

export function calculatePriorityScore(profile: EvacueeProfile): number {
  let score = 40;
  // Age priority — elderly and children get higher priority
  if (profile.ageGroup === "46+") score += 25;
  else if (profile.ageGroup === "10-20") score += 15;
  else score += 5;
  // Mobility
  if (profile.mobility === "injured") score += 30;
  else if (profile.mobility === "wheelchair") score += 25;
  else if (profile.mobility === "limited") score += 15;
  // Health conditions — cumulative
  if (profile.healthConditions.includes("heart")) score += 20;
  if (profile.healthConditions.includes("pregnancy")) score += 20;
  if (profile.healthConditions.includes("asthma")) score += 12;
  if (profile.healthConditions.includes("diabetes")) score += 8;
  if (profile.healthConditions.includes("other")) score += 5;
  // Group size — larger groups need more coordination
  if (profile.groupSize === "group") score += 10;
  else if (profile.groupSize === "family") score += 5;
  return Math.min(score, 100);
}

/**
 * Core routing engine.
 * Step 1: Filter routes to the evacuee's age group (each group has its own set of routes
 *         leading to different destinations — no overlap).
 * Step 2: Within that set, score each route based on mobility + health needs.
 * Step 3: Return routes sorted best-first.
 */
export function selectRoutesForProfile(
  profile: EvacueeProfile,
  allRoutes: EvacuationRoute[]
): EvacuationRoute[] {
  // Step 1 — age group filter
  const ageRoutes = allRoutes.filter(r => r.targetAgeGroup === profile.ageGroup);

  // Step 2 — score within group
  const scored = ageRoutes.map(route => {
    let fit = route.safetyScore;

    // Wheelchair / limited mobility needs ramps + flat terrain
    if (profile.mobility === "wheelchair") {
      if (!route.isWheelchairAccessible) fit -= 40;
      if (route.terrainType === "stairs") fit -= 30;
      if (route.terrainType === "flat") fit += 15;
    }
    if (profile.mobility === "limited" || profile.mobility === "injured") {
      if (route.hasRestPoints) fit += 10;
      if (route.terrainType === "stairs") fit -= 20;
      if (route.hasMedicalStops) fit += 10;
    }

    // Health conditions
    if (profile.healthConditions.includes("heart") || profile.healthConditions.includes("asthma")) {
      if (route.hasOxygenStations) fit += 20;
      if (route.type === "speed") fit -= 15; // fast routes = more exertion
    }
    if (profile.healthConditions.includes("pregnancy")) {
      if (route.hasRestPoints) fit += 15;
      if (route.terrainType === "flat") fit += 10;
      if (route.type === "speed") fit -= 20;
    }
    if (profile.healthConditions.includes("diabetes")) {
      if (route.hasMedicalStops) fit += 10;
    }

    // Group size — large groups need low-crowd, wide routes
    if (profile.groupSize === "group" && route.crowdLevel > 60) fit -= 15;
    if (profile.groupSize === "family" && route.crowdLevel > 75) fit -= 10;

    return { route, fit: Math.max(0, fit) };
  });

  // Step 3 — sort by fit score descending
  return scored.sort((a, b) => b.fit - a.fit).map(s => s.route);
}

export function getProfileSummary(profile: EvacueeProfile): string {
  const parts: string[] = [`Age ${profile.age} (${profile.ageGroup})`];
  if (profile.mobility !== "normal") parts.push(profile.mobility);
  const conditions = profile.healthConditions.filter(c => c !== "none");
  if (conditions.length > 0) parts.push(conditions.join(", "));
  parts.push(profile.groupSize);
  return parts.join(" · ");
}
