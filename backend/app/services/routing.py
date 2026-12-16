import math
from typing import Any, Dict, List, Optional, Tuple

import httpx
import networkx as nx

from app.core.config import settings

WALKING_SPEED_MPS = 1.35  # ~4.86 km/h average campus walking speed


def haversine_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate great-circle distance in meters between two WGS84 coordinates."""
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def bearing_degrees(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate initial compass bearing in degrees [0, 360) from point 1 to point 2."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dlambda = math.radians(lng2 - lng1)
    y = math.sin(dlambda) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(dlambda)
    return (math.degrees(math.atan2(y, x)) + 360) % 360


def compass_direction(bearing: float) -> str:
    dirs = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"]
    idx = round(bearing / 45.0) % 8
    return dirs[idx]


def point_in_polygon(lat: float, lng: float, polygon: List[List[float]]) -> bool:
    """Ray-casting check for whether (lat, lng) lies inside a polygon [[lat, lng], ...]."""
    inside = False
    n = len(polygon)
    if n < 3:
        return False
    j = n - 1
    for i in range(n):
        xi, yi = polygon[i][0], polygon[i][1]
        xj, yj = polygon[j][0], polygon[j][1]
        if ((yi > lng) != (yj > lng)) and (lat < (xj - xi) * (lng - yi) / (yj - yi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def segment_intersects_restricted(
    lat1: float,
    lng1: float,
    lat2: float,
    lng2: float,
    restricted_areas: List[Dict[str, Any]],
) -> bool:
    """Check if midpoint or endpoints of a segment fall inside any restricted polygon."""
    if not restricted_areas:
        return False
    samples = [
        (lat1, lng1),
        ((lat1 + lat2) / 2.0, (lng1 + lng2) / 2.0),
        (lat2, lng2),
    ]
    for area in restricted_areas:
        poly = area.get("polygon", [])
        if len(poly) < 3:
            continue
        for slat, slng in samples:
            if point_in_polygon(slat, slng, poly):
                return True
    return False


def _turn_instruction(prev_bearing: Optional[float], curr_bearing: float) -> str:
    if prev_bearing is None:
        return f"Head {compass_direction(curr_bearing)}"
    diff = (curr_bearing - prev_bearing + 540) % 360 - 180
    if abs(diff) < 25:
        return f"Continue straight {compass_direction(curr_bearing)}"
    if 25 <= diff < 135:
        return f"Turn right and head {compass_direction(curr_bearing)}"
    if -135 < diff <= -25:
        return f"Turn left and head {compass_direction(curr_bearing)}"
    return f"Turn around and head {compass_direction(curr_bearing)}"


async def calculate_campus_walking_route(
    db: Any,
    origin_lat: float,
    origin_lng: float,
    dest_lat: float,
    dest_lng: float,
    dest_label: str = "Selected Bus",
) -> Dict[str, Any]:
    """
    Calculate a walkable pedestrian route on campus using the configurable pathway network
    while avoiding restricted areas. Falls back to OSRM if configured and enabled;
    never invents a straight-line route when routing is unavailable.
    """
    pathways_doc = await db.campus_pathways.find_one({"key": "main"})
    restricted_docs = await db.restricted_areas.find({}).to_list(length=100)

    if pathways_doc and pathways_doc.get("nodes") and pathways_doc.get("segments"):
        nodes_map = {n["id"]: n for n in pathways_doc["nodes"]}
        graph = nx.Graph()
        for nid, node in nodes_map.items():
            graph.add_node(nid, lat=node["lat"], lng=node["lng"], label=node.get("label"))

        for seg in pathways_doc["segments"]:
            if not seg.get("accessible", True):
                continue
            u, v = seg["from_node"], seg["to_node"]
            if u not in nodes_map or v not in nodes_map:
                continue
            nu, nv = nodes_map[u], nodes_map[v]
            if segment_intersects_restricted(nu["lat"], nu["lng"], nv["lat"], nv["lng"], restricted_docs):
                continue
            dist = haversine_meters(nu["lat"], nu["lng"], nv["lat"], nv["lng"])
            graph.add_edge(u, v, weight=dist)

        if graph.number_of_nodes() >= 2 and graph.number_of_edges() >= 1:
            # Find nearest accessible node to origin and destination
            origin_node, origin_snap_dist = min(
                ((nid, haversine_meters(origin_lat, origin_lng, d["lat"], d["lng"])) for nid, d in graph.nodes(data=True)),
                key=lambda item: item[1],
            )
            dest_node, dest_snap_dist = min(
                ((nid, haversine_meters(dest_lat, dest_lng, d["lat"], d["lng"])) for nid, d in graph.nodes(data=True)),
                key=lambda item: item[1],
            )

            # Only use campus graph if both points are within 1500m of campus pathways
            if origin_snap_dist <= 1500 and dest_snap_dist <= 1500:
                try:
                    node_path = nx.shortest_path(graph, source=origin_node, target=dest_node, weight="weight")
                    coords: List[List[float]] = [[origin_lat, origin_lng]]
                    labels: List[Optional[str]] = ["Your Location"]

                    for nid in node_path:
                        nd = graph.nodes[nid]
                        if haversine_meters(coords[-1][0], coords[-1][1], nd["lat"], nd["lng"]) > 3.0:
                            coords.append([nd["lat"], nd["lng"]])
                            labels.append(nd.get("label"))

                    if haversine_meters(coords[-1][0], coords[-1][1], dest_lat, dest_lng) > 3.0:
                        coords.append([dest_lat, dest_lng])
                        labels.append(dest_label)
                    else:
                        coords[-1] = [dest_lat, dest_lng]
                        labels[-1] = dest_label

                    total_distance = 0.0
                    steps: List[Dict[str, Any]] = []
                    prev_bearing: Optional[float] = None

                    for idx in range(len(coords) - 1):
                        p1 = coords[idx]
                        p2 = coords[idx + 1]
                        seg_dist = haversine_meters(p1[0], p1[1], p2[0], p2[1])
                        if seg_dist < 1.0:
                            continue
                        total_distance += seg_dist
                        brg = bearing_degrees(p1[0], p1[1], p2[0], p2[1])
                        action = _turn_instruction(prev_bearing, brg)
                        target_name = labels[idx + 1]
                        if target_name and idx + 1 < len(coords) - 1:
                            instruction = f"{action} toward {target_name} ({round(seg_dist)} m)"
                        elif idx + 1 == len(coords) - 1:
                            instruction = f"{action} to reach {dest_label} ({round(seg_dist)} m)"
                        else:
                            instruction = f"{action} for {round(seg_dist)} m"

                        steps.append(
                            {
                                "instruction": instruction,
                                "distance_meters": round(seg_dist, 1),
                                "duration_seconds": round(seg_dist / WALKING_SPEED_MPS),
                                "from_point": p1,
                                "to_point": p2,
                            }
                        )
                        prev_bearing = brg

                    if not steps:
                        steps.append(
                            {
                                "instruction": f"You are right next to {dest_label}.",
                                "distance_meters": round(total_distance, 1),
                                "duration_seconds": 0,
                                "from_point": [origin_lat, origin_lng],
                                "to_point": [dest_lat, dest_lng],
                            }
                        )

                    est_seconds = max(1, round(total_distance / WALKING_SPEED_MPS)) if total_distance > 5 else 0
                    return {
                        "available": True,
                        "routing_engine": "campus_pedestrian_graph",
                        "coordinates": coords,
                        "distance_meters": round(total_distance, 1),
                        "estimated_minutes": round(est_seconds / 60.0, 1),
                        "estimated_seconds": est_seconds,
                        "steps": steps,
                        "message": "Walkable campus route calculated using accessible pedestrian pathways.",
                    }
                except nx.NetworkXNoPath:
                    pass

    # Optional OSRM fallback if enabled
    if settings.ENABLE_OSRM_FALLBACK:
        try:
            url = (
                f"{settings.OSRM_BASE_URL.rstrip('/')}/route/v1/foot/"
                f"{origin_lng},{origin_lat};{dest_lng},{dest_lat}"
                "?overview=full&geometries=geojson&steps=true"
            )
            async with httpx.AsyncClient(timeout=6.0) as client:
                resp = await client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    routes = data.get("routes") or []
                    if routes:
                        r = routes[0]
                        geom = r["geometry"]["coordinates"]
                        coords = [[pt[1], pt[0]] for pt in geom]
                        dist = float(r.get("distance", 0.0))
                        dur = float(r.get("duration", dist / WALKING_SPEED_MPS))
                        steps = []
                        for leg in r.get("legs", []):
                            for st in leg.get("steps", []):
                                name = st.get("name") or "walkway"
                                m_type = st.get("maneuver", {}).get("type", "continue")
                                mod = st.get("maneuver", {}).get("modifier", "")
                                instr = f"{m_type.capitalize()} {mod} onto {name}".strip()
                                steps.append(
                                    {
                                        "instruction": f"{instr} ({round(st.get('distance', 0))} m)",
                                        "distance_meters": round(float(st.get("distance", 0)), 1),
                                        "duration_seconds": round(float(st.get("duration", 0))),
                                    }
                                )
                        return {
                            "available": True,
                            "routing_engine": "osrm_foot",
                            "coordinates": coords,
                            "distance_meters": round(dist, 1),
                            "estimated_minutes": round(dur / 60.0, 1),
                            "estimated_seconds": round(dur),
                            "steps": steps,
                            "message": "Walking route calculated via OSRM pedestrian routing.",
                        }
        except Exception:
            pass

    return {
        "available": False,
        "routing_engine": "unavailable",
        "coordinates": [],
        "distance_meters": None,
        "estimated_minutes": None,
        "estimated_seconds": None,
        "steps": [],
        "message": (
            "Walkable campus route is unavailable between your selected location and this bus. "
            "Check that both points are within the configured campus pedestrian network or not blocked by restricted areas."
        ),
    }
