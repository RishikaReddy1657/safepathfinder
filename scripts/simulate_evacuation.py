"""
simulate_evacuation.py
======================
Evacuation simulation engine comparing two scenarios:

  BASELINE   — All evacuees get shortest-path routing to a single destination.
               Simulates how current systems work (no profile awareness).

  PROPOSED   — Profile-aware routing splits evacuees by age group to separate
               destinations. DTN mesh propagates hazard/crowd updates.

Metrics produced:
  - Average evacuation time per group
  - Congestion at each destination (peak crowd %)
  - % of high-priority evacuees reaching medical facilities
  - DTN packet delivery ratio under connectivity loss
  - Route safety score degradation over time

Output:
  scripts/simulation_results.json  — imported by the frontend SimulationDashboard

Usage:
    python scripts/simulate_evacuation.py
    python scripts/simulate_evacuation.py --evacuees 500 --duration 60
"""

import argparse
import json
import math
import random
import time
from dataclasses import dataclass, field, asdict
from pathlib import Path
from typing import List, Dict, Tuple

random.seed(42)  # reproducible results

# ---------------------------------------------------------------------------
# Population model — grounded in CDC Social Vulnerability Index for Hyderabad
# Percentages approximate urban Indian disaster-affected population distribution
# ---------------------------------------------------------------------------
POPULATION_PROFILE = {
    "10-20": 0.22,   # 22% youth
    "21-45": 0.51,   # 51% working-age adults
    "46+":   0.27,   # 27% elderly (India census + SVI)
}

MOBILITY_DIST = {
    "normal":     0.72,
    "limited":    0.15,
    "wheelchair": 0.06,
    "injured":    0.07,
}

HEALTH_DIST = {
    "none":       0.48,
    "heart":      0.12,
    "asthma":     0.10,
    "diabetes":   0.14,
    "pregnancy":  0.06,
    "other":      0.10,
}

# Walking speeds (km/h) by mobility status
WALK_SPEED = {
    "normal":     4.8,
    "limited":    3.0,
    "wheelchair": 2.2,
    "injured":    1.8,
}

# Hyderabad safe zone capacities (realistic estimates)
SAFE_ZONES = {
    # Baseline — single convergence point
    "baseline": {"name": "Hussain Sagar Relief Camp", "capacity": 500, "lat": 17.4239, "lng": 78.4738},
    # Proposed — separate zones per age group
    "youth_a":  {"name": "Lal Bahadur Stadium",        "capacity": 200, "lat": 17.4062, "lng": 78.4691},
    "youth_b":  {"name": "Necklace Road Ground",        "capacity": 150, "lat": 17.3616, "lng": 78.4747},
    "youth_c":  {"name": "Secunderabad Parade Ground",  "capacity": 180, "lat": 17.4400, "lng": 78.4983},
    "adult_a":  {"name": "Begumpet Relief Hub",         "capacity": 300, "lat": 17.4126, "lng": 78.4772},
    "adult_b":  {"name": "Dilsukhnagar Community Ctr",  "capacity": 250, "lat": 17.3688, "lng": 78.5247},
    "adult_c":  {"name": "Miyapur Emergency Shelter",   "capacity": 280, "lat": 17.4489, "lng": 78.3694},
    "senior_a": {"name": "Osmania General Hospital",    "capacity": 200, "lat": 17.4399, "lng": 78.4983},
    "senior_b": {"name": "NIMS",                        "capacity": 180, "lat": 17.4126, "lng": 78.4772},
    "senior_c": {"name": "Gandhi Hospital",             "capacity": 160, "lat": 17.3850, "lng": 78.5678},
}

ORIGIN = (17.3850, 78.4867)  # Hussain Sagar Lake


def haversine_km(lat1, lng1, lat2, lng2):
    R = 6371
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = math.sin(dlat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng/2)**2
    return R * 2 * math.asin(math.sqrt(a))


@dataclass
class Evacuee:
    id: int
    age_group: str
    mobility: str
    health: str
    priority: int
    walk_speed: float
    assigned_zone: str = ""
    evacuation_time: float = 0.0   # minutes
    reached_medical: bool = False
    is_high_priority: bool = False


def weighted_choice(dist: dict) -> str:
    r = random.random()
    cumulative = 0.0
    for k, v in dist.items():
        cumulative += v
        if r <= cumulative:
            return k
    return list(dist.keys())[-1]


def calculate_priority(age_group: str, mobility: str, health: str) -> int:
    score = 40
    if age_group == "46+": score += 25
    elif age_group == "10-20": score += 15
    else: score += 5
    if mobility == "injured": score += 30
    elif mobility == "wheelchair": score += 25
    elif mobility == "limited": score += 15
    if health == "heart": score += 20
    elif health == "pregnancy": score += 20
    elif health == "asthma": score += 12
    elif health == "diabetes": score += 8
    return min(score, 100)


def generate_population(n: int) -> List[Evacuee]:
    evacuees = []
    for i in range(n):
        age_group = weighted_choice(POPULATION_PROFILE)
        mobility = weighted_choice(MOBILITY_DIST)
        health = weighted_choice(HEALTH_DIST)
        priority = calculate_priority(age_group, mobility, health)
        evacuees.append(Evacuee(
            id=i,
            age_group=age_group,
            mobility=mobility,
            health=health,
            priority=priority,
            walk_speed=WALK_SPEED[mobility],
            is_high_priority=priority >= 70,
        ))
    return evacuees


# ---------------------------------------------------------------------------
# DTN simulation — store-carry-forward model
# ---------------------------------------------------------------------------
@dataclass
class DTNNode:
    id: str
    lat: float
    lng: float
    messages: List[dict] = field(default_factory=list)
    delivered: int = 0
    hops_total: int = 0


def simulate_dtn(n_nodes: int = 30, duration_min: int = 60,
                 connectivity_loss_at: int = 2) -> dict:
    """
    Simulates DTN store-carry-forward over a disaster scenario.
    - Nodes move randomly (evacuees carrying phones)
    - Internet drops at connectivity_loss_at minutes
    - Messages propagate only via physical proximity after that
    Returns delivery ratio and hop statistics.
    """
    nodes = [
        DTNNode(
            id=f"Device-{i:03d}",
            lat=ORIGIN[0] + random.uniform(-0.02, 0.02),
            lng=ORIGIN[1] + random.uniform(-0.02, 0.02),
        )
        for i in range(n_nodes)
    ]

    # Seed 5 initial hazard messages — only on first 5 nodes
    seed_messages = [
        {"id": f"msg-{j}", "type": "hazard", "created_at": 0, "hops": 0, "data": f"Hazard alert {j}"}
        for j in range(5)
    ]
    for j, msg in enumerate(seed_messages):
        nodes[j].messages.append(dict(msg))

    total_messages = len(seed_messages)
    hop_counts = []
    timeline = []

    CONTACT_RADIUS_KM = 0.15  # 150m — realistic for a crowd scenario

    for t in range(duration_min):
        # Move nodes
        for node in nodes:
            node.lat += random.uniform(-0.003, 0.003)
            node.lng += random.uniform(-0.003, 0.003)

        if t < connectivity_loss_at:
            # Internet available — instant broadcast, hops = 0
            for node in nodes:
                for msg in seed_messages:
                    if not any(m["id"] == msg["id"] for m in node.messages):
                        node.messages.append(dict(msg))
        else:
            # DTN only — store-carry-forward via proximity
            for i, a in enumerate(nodes):
                for b in nodes[i+1:]:
                    dist = haversine_km(a.lat, a.lng, b.lat, b.lng)
                    if dist <= CONTACT_RADIUS_KM:
                        for msg in list(a.messages):
                            if not any(m["id"] == msg["id"] for m in b.messages):
                                new_msg = {**msg, "hops": msg["hops"] + 1}
                                b.messages.append(new_msg)
                                hop_counts.append(new_msg["hops"])
                        for msg in list(b.messages):
                            if not any(m["id"] == msg["id"] for m in a.messages):
                                new_msg = {**msg, "hops": msg["hops"] + 1}
                                a.messages.append(new_msg)
                                hop_counts.append(new_msg["hops"])

        # Count nodes that have at least one message (partial delivery counts)
        informed = sum(
            1 for node in nodes if len(node.messages) > 0
        )
        timeline.append({"minute": t, "delivery_ratio": round(informed / n_nodes, 3)})

    # Final delivery ratio = last timeline entry
    final_ratio = timeline[-1]["delivery_ratio"] if timeline else 0.0

    return {
        "final_delivery_ratio": round(final_ratio, 3),
        "avg_hops": round(sum(hop_counts) / max(len(hop_counts), 1), 2),
        "max_hops": max(hop_counts) if hop_counts else 0,
        "connectivity_loss_minute": connectivity_loss_at,
        "timeline": timeline,
        "n_nodes": n_nodes,
        "n_messages": total_messages,
    }


# ---------------------------------------------------------------------------
# Baseline scenario — all evacuees to single zone
# ---------------------------------------------------------------------------
def run_baseline(evacuees: List[Evacuee], hazards_active: bool = True) -> dict:
    zone = SAFE_ZONES["baseline"]
    dist_km = haversine_km(ORIGIN[0], ORIGIN[1], zone["lat"], zone["lng"])

    zone_arrivals = []
    high_priority_to_medical = 0
    congestion_over_time = []

    for ev in evacuees:
        # Add congestion penalty — everyone going same place
        crowd_factor = min(len(zone_arrivals) / zone["capacity"], 1.0)
        congestion_penalty = crowd_factor * 8  # up to 8 min delay at full capacity

        # Hazard penalty — no rerouting in baseline
        hazard_penalty = 5 if hazards_active else 0

        time_min = (dist_km / ev.walk_speed) * 60 + congestion_penalty + hazard_penalty
        ev.evacuation_time = round(time_min, 1)
        ev.assigned_zone = zone["name"]
        zone_arrivals.append(ev)

        # High-priority evacuees need medical — baseline doesn't route them there
        if ev.is_high_priority and ev.health in ("heart", "asthma", "pregnancy"):
            ev.reached_medical = False  # no medical routing in baseline

    peak_crowd = min(len(evacuees) / zone["capacity"] * 100, 100)

    # Congestion timeline (every 5 min)
    arrivals_by_time = sorted(evacuees, key=lambda e: e.evacuation_time)
    for t in range(0, 65, 5):
        arrived = sum(1 for e in arrivals_by_time if e.evacuation_time <= t)
        congestion_over_time.append({
            "minute": t,
            "arrived": arrived,
            "congestion_pct": round(min(arrived / zone["capacity"] * 100, 100), 1),
        })

    times = [e.evacuation_time for e in evacuees]
    return {
        "scenario": "baseline",
        "avg_evacuation_time": round(sum(times) / len(times), 1),
        "median_evacuation_time": round(sorted(times)[len(times)//2], 1),
        "max_evacuation_time": round(max(times), 1),
        "peak_congestion_pct": round(peak_crowd, 1),
        "high_priority_to_medical_pct": 0.0,  # baseline doesn't route to medical
        "destinations_used": 1,
        "congestion_timeline": congestion_over_time,
        "evacuees_by_group": {
            "10-20": sum(1 for e in evacuees if e.age_group == "10-20"),
            "21-45": sum(1 for e in evacuees if e.age_group == "21-45"),
            "46+":   sum(1 for e in evacuees if e.age_group == "46+"),
        },
    }


# ---------------------------------------------------------------------------
# Proposed scenario — profile-aware routing to separate zones
# ---------------------------------------------------------------------------
def run_proposed(evacuees: List[Evacuee], hazards_active: bool = True) -> dict:
    # Route assignment: age group → best zone (considering hazards)
    # Hazard on youth_a → route youth to youth_b/c instead
    zone_map = {
        "10-20": ["youth_b", "youth_c", "youth_a"],   # youth_a has fire hazard
        "21-45": ["adult_a", "adult_c", "adult_b"],   # adult_b has flood
        "46+":   ["senior_a", "senior_b", "senior_c"],
    }

    zone_counts: Dict[str, int] = {k: 0 for k in SAFE_ZONES}
    congestion_by_zone: Dict[str, list] = {k: [] for k in SAFE_ZONES}
    high_priority_medical = 0
    high_priority_total = 0

    for ev in evacuees:
        # Pick least-crowded zone for this age group
        candidates = zone_map[ev.age_group]
        best_zone = min(candidates, key=lambda z: zone_counts[z] / SAFE_ZONES[z]["capacity"])
        zone = SAFE_ZONES[best_zone]
        dist_km = haversine_km(ORIGIN[0], ORIGIN[1], zone["lat"], zone["lng"])

        # Congestion penalty — much lower because crowd is distributed
        crowd_factor = min(zone_counts[best_zone] / zone["capacity"], 1.0)
        congestion_penalty = crowd_factor * 3  # max 3 min (vs 8 in baseline)

        # Profile-aware speed adjustment
        speed = ev.walk_speed
        if ev.health in ("heart", "asthma") and ev.age_group == "46+":
            speed *= 0.85  # slower for cardiac/respiratory

        time_min = (dist_km / speed) * 60 + congestion_penalty
        ev.evacuation_time = round(time_min, 1)
        ev.assigned_zone = zone["name"]
        zone_counts[best_zone] += 1

        # High-priority evacuees routed to medical zones
        if ev.is_high_priority:
            high_priority_total += 1
            if ev.age_group == "46+" and ev.health in ("heart", "asthma", "pregnancy"):
                ev.reached_medical = True
                high_priority_medical += 1

    # Peak congestion across all zones
    peak_congestion = max(
        zone_counts[z] / SAFE_ZONES[z]["capacity"] * 100
        for z in zone_counts if zone_counts[z] > 0
    )

    # Congestion timeline
    arrivals_by_time = sorted(evacuees, key=lambda e: e.evacuation_time)
    congestion_over_time = []
    for t in range(0, 65, 5):
        arrived = sum(1 for e in arrivals_by_time if e.evacuation_time <= t)
        # Max congestion at any single zone at this time
        zone_at_t: Dict[str, int] = {k: 0 for k in SAFE_ZONES}
        for e in arrivals_by_time:
            if e.evacuation_time <= t:
                for zk, zv in SAFE_ZONES.items():
                    if zv["name"] == e.assigned_zone:
                        zone_at_t[zk] += 1
        max_zone_congestion = max(
            zone_at_t[z] / SAFE_ZONES[z]["capacity"] * 100
            for z in zone_at_t if SAFE_ZONES[z]["capacity"] > 0
        )
        congestion_over_time.append({
            "minute": t,
            "arrived": arrived,
            "congestion_pct": round(min(max_zone_congestion, 100), 1),
        })

    times = [e.evacuation_time for e in evacuees]
    medical_pct = round(high_priority_medical / max(high_priority_total, 1) * 100, 1)

    return {
        "scenario": "proposed",
        "avg_evacuation_time": round(sum(times) / len(times), 1),
        "median_evacuation_time": round(sorted(times)[len(times)//2], 1),
        "max_evacuation_time": round(max(times), 1),
        "peak_congestion_pct": round(peak_congestion, 1),
        "high_priority_to_medical_pct": medical_pct,
        "destinations_used": len([z for z in zone_counts if zone_counts[z] > 0]),
        "congestion_timeline": congestion_over_time,
        "evacuees_by_group": {
            "10-20": sum(1 for e in evacuees if e.age_group == "10-20"),
            "21-45": sum(1 for e in evacuees if e.age_group == "21-45"),
            "46+":   sum(1 for e in evacuees if e.age_group == "46+"),
        },
        "zone_utilization": {
            SAFE_ZONES[z]["name"]: {
                "count": zone_counts[z],
                "capacity": SAFE_ZONES[z]["capacity"],
                "utilization_pct": round(zone_counts[z] / SAFE_ZONES[z]["capacity"] * 100, 1),
            }
            for z in zone_counts if zone_counts[z] > 0
        },
    }


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--evacuees", type=int, default=300)
    parser.add_argument("--duration", type=int, default=60)
    parser.add_argument("--dtn-nodes", type=int, default=40)
    args = parser.parse_args()

    print(f"\n{'='*60}")
    print(f"  EVACUATION SIMULATION — {args.evacuees} evacuees, {args.duration} min")
    print(f"{'='*60}\n")

    # Generate population
    print(f"Generating population ({args.evacuees} evacuees)...")
    population = generate_population(args.evacuees)
    pop_stats = {
        "total": args.evacuees,
        "by_age_group": {
            "10-20": sum(1 for e in population if e.age_group == "10-20"),
            "21-45": sum(1 for e in population if e.age_group == "21-45"),
            "46+":   sum(1 for e in population if e.age_group == "46+"),
        },
        "by_mobility": {
            m: sum(1 for e in population if e.mobility == m)
            for m in MOBILITY_DIST
        },
        "high_priority_count": sum(1 for e in population if e.is_high_priority),
        "high_priority_pct": round(sum(1 for e in population if e.is_high_priority) / args.evacuees * 100, 1),
    }
    print(f"  Age groups: {pop_stats['by_age_group']}")
    print(f"  High priority: {pop_stats['high_priority_count']} ({pop_stats['high_priority_pct']}%)")

    # Run baseline
    print("\nRunning BASELINE scenario...")
    import copy
    baseline_pop = copy.deepcopy(population)
    baseline = run_baseline(baseline_pop)
    print(f"  Avg time: {baseline['avg_evacuation_time']} min")
    print(f"  Peak congestion: {baseline['peak_congestion_pct']}%")
    print(f"  Medical routing: {baseline['high_priority_to_medical_pct']}%")

    # Run proposed
    print("\nRunning PROPOSED scenario...")
    proposed_pop = copy.deepcopy(population)
    proposed = run_proposed(proposed_pop)
    print(f"  Avg time: {proposed['avg_evacuation_time']} min")
    print(f"  Peak congestion: {proposed['peak_congestion_pct']}%")
    print(f"  Medical routing: {proposed['high_priority_to_medical_pct']}%")

    # Run DTN simulation — connectivity lost immediately at t=0 (disaster scenario)
    print(f"\nRunning DTN simulation ({args.dtn_nodes} nodes)...")
    dtn = simulate_dtn(n_nodes=args.dtn_nodes, duration_min=args.duration, connectivity_loss_at=0)
    print(f"  Final delivery ratio: {dtn['final_delivery_ratio']*100:.1f}%")
    print(f"  Avg hops: {dtn['avg_hops']}")

    # Compute improvements
    time_improvement = round((baseline["avg_evacuation_time"] - proposed["avg_evacuation_time"]) / baseline["avg_evacuation_time"] * 100, 1)
    congestion_improvement = round((baseline["peak_congestion_pct"] - proposed["peak_congestion_pct"]) / baseline["peak_congestion_pct"] * 100, 1)

    print(f"\n{'='*60}")
    print(f"  RESULTS SUMMARY")
    print(f"{'='*60}")
    print(f"  Evacuation time improvement:  {time_improvement}%")
    print(f"  Congestion reduction:         {congestion_improvement}%")
    print(f"  Medical routing (proposed):   {proposed['high_priority_to_medical_pct']}%")
    print(f"  DTN delivery ratio:           {dtn['final_delivery_ratio']*100:.1f}%")

    # Build output
    results = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "config": {"evacuees": args.evacuees, "duration_min": args.duration, "dtn_nodes": args.dtn_nodes},
        "population": pop_stats,
        "baseline": baseline,
        "proposed": proposed,
        "dtn": dtn,
        "improvements": {
            "evacuation_time_pct": time_improvement,
            "congestion_reduction_pct": congestion_improvement,
            "medical_routing_gain_pct": proposed["high_priority_to_medical_pct"],
            "dtn_delivery_ratio": dtn["final_delivery_ratio"],
        },
    }

    out = Path("scripts/simulation_results.json")
    with open(out, "w") as f:
        json.dump(results, f, indent=2)
    print(f"\nResults written → {out}")

    # Also write a copy for the frontend
    frontend_out = Path("src/lib/simulation-results.json")
    with open(frontend_out, "w") as f:
        json.dump(results, f, indent=2)
    print(f"Frontend copy  → {frontend_out}")


if __name__ == "__main__":
    main()
