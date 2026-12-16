import uuid
from datetime import datetime, timezone
from typing import Any

from app.core.security import hash_password


async def seed_database(db: Any) -> None:
    """Populate MongoDB with CITAR Campus Bus Identification Map data if collections are empty."""
    now = datetime.now(timezone.utc)

    # 1. Campus Config (CITAR Campus)
    existing_config = await db.campus_config.find_one({"key": "main"})
    if not existing_config:
        await db.campus_config.insert_one(
            {
                "key": "main",
                "campus_name": "CITAR Campus — Bus Identification Map",
                "center_lat": 12.97110,
                "center_lng": 80.04320,
                "default_zoom": 18,
                "bounds": {
                    "north": 12.97251,
                    "south": 12.96771,
                    "east": 80.04457,
                    "west": 80.03993,
                },
                "updated_at": now,
            }
        )

    # 2. Landmarks (mapped spatially to CITAR Campus Bus Identification Map)
    if await db.campus_landmarks.count_documents({}) == 0:
        landmarks = [
            {"id": "lm-main-entrance", "name": "Main Entrance", "category": "gate", "latitude": 12.97129, "longitude": 80.04419, "description": "CITAR Campus Main Entrance (East Road)."},
            {"id": "lm-gate-3", "name": "Gate-III", "category": "gate", "latitude": 12.97182, "longitude": 80.04419, "description": "North-East Gate-III near Tea Express."},
            {"id": "lm-back-gate", "name": "Back Gate", "category": "gate", "latitude": 12.96871, "longitude": 80.04400, "description": "South-East Back Gate near JTC Lab."},
            {"id": "lm-tea-express", "name": "Tea Express", "category": "cafeteria", "latitude": 12.97209, "longitude": 80.04381, "description": "Refreshment kiosk near North Bus Bay."},
            {"id": "lm-new-mess", "name": "New Mess Block", "category": "cafeteria", "latitude": 12.97167, "longitude": 80.04252, "description": "Campus New Mess & Dining Hall."},
            {"id": "lm-block-a", "name": "Block A", "category": "academic", "latitude": 12.97156, "longitude": 80.04358, "description": "Academic Block A."},
            {"id": "lm-block-b", "name": "Block B", "category": "academic", "latitude": 12.97178, "longitude": 80.04335, "description": "Academic Block B."},
            {"id": "lm-block-c", "name": "Block C", "category": "academic", "latitude": 12.97156, "longitude": 80.04335, "description": "Academic Block C."},
            {"id": "lm-teatime", "name": "TeaTime", "category": "cafeteria", "latitude": 12.97144, "longitude": 80.04358, "description": "TeaTime cafe near Block A."},
            {"id": "lm-temple", "name": "Temple", "category": "other", "latitude": 12.97144, "longitude": 80.04388, "description": "Campus Temple near Main Entrance."},
            {"id": "lm-boys-hostel", "name": "Boys Hostel", "category": "hostel", "latitude": 12.97140, "longitude": 80.04252, "description": "Boys Hostel Block."},
            {"id": "lm-ilp-block", "name": "ILP Block", "category": "academic", "latitude": 12.97114, "longitude": 80.04252, "description": "ILP Academic & Training Block."},
            {"id": "lm-girls-hostel", "name": "Girls Hostel", "category": "hostel", "latitude": 12.97083, "longitude": 80.04252, "description": "Girls Hostel Block."},
            {"id": "lm-c2c", "name": "C2C", "category": "academic", "latitude": 12.97061, "longitude": 80.04282, "description": "C2C Center."},
            {"id": "lm-aporva", "name": "Aporva", "category": "academic", "latitude": 12.97061, "longitude": 80.04335, "description": "Aporva Hall."},
            {"id": "lm-xerox", "name": "Xerox Shop", "category": "other", "latitude": 12.97068, "longitude": 80.04419, "description": "Campus Xerox & Stationery Shop."},
            {"id": "lm-ground", "name": "Ground", "category": "sports", "latitude": 12.96941, "longitude": 80.04305, "description": "Central Campus Sports Ground."},
            {"id": "lm-mechanic", "name": "Mechanic Shed", "category": "academic", "latitude": 12.96841, "longitude": 80.04214, "description": "Mechanical Workshop & Shed."},
            {"id": "lm-civil", "name": "Civil Lab", "category": "academic", "latitude": 12.96841, "longitude": 80.04267, "description": "Civil Engineering Laboratory."},
            {"id": "lm-thermal", "name": "Thermal Lab", "category": "academic", "latitude": 12.96841, "longitude": 80.04320, "description": "Thermal Engineering Laboratory."},
            {"id": "lm-jtc", "name": "JTC Lab", "category": "academic", "latitude": 12.96841, "longitude": 80.04362, "description": "JTC Laboratory."},
        ]
        await db.campus_landmarks.insert_many(landmarks)

    # 3. Parking Zones (4 main bus parking zones on the CITAR map)
    if await db.parking_zones.count_documents({}) == 0:
        zones = [
            {
                "id": "pz-north",
                "code": "NORTH-BAY",
                "name": "CITAR North Bus Bay (Buses 30-117)",
                "latitude": 12.97209,
                "longitude": 80.04312,
                "capacity": 35,
                "description": "Upper grid behind New Mess Block & Block A/B/C.",
            },
            {
                "id": "pz-west",
                "code": "WEST-LANE",
                "name": "West Hostel Bus Lane (Buses 4-95, 21)",
                "latitude": 12.97083,
                "longitude": 80.04206,
                "capacity": 30,
                "description": "West perimeter lane beside Boys/Girls Hostel & ILP Block.",
            },
            {
                "id": "pz-south",
                "code": "SOUTH-BAY",
                "name": "South Ground & Labs Lane (Buses 1, 5, 6, 18, 24, 34, 76AC, 81)",
                "latitude": 12.96881,
                "longitude": 80.04312,
                "capacity": 12,
                "description": "Road between Sports Ground and Civil/Thermal/JTC Labs.",
            },
            {
                "id": "pz-east",
                "code": "EAST-LANE",
                "name": "East Main Entrance & Xerox Lane (Buses 2-82)",
                "latitude": 12.97091,
                "longitude": 80.04396,
                "capacity": 20,
                "description": "East boarding lane along Main Entrance & Xerox Shop.",
            },
        ]
        await db.parking_zones.insert_many(zones)

    # 4. Restricted Areas (Sports Ground interior - walk around perimeter)
    if await db.restricted_areas.count_documents({}) == 0:
        restricted = [
            {
                "id": "ra-ground",
                "name": "Sports Ground Turf",
                "reason": "Use perimeter walkways around the Ground.",
                "polygon": [
                    [12.96981, 80.04259],
                    [12.96981, 80.04350],
                    [12.96901, 80.04350],
                    [12.96901, 80.04259],
                ],
            },
        ]
        await db.restricted_areas.insert_many(restricted)

    # 5. Campus Pedestrian Pathways Graph (matching CITAR Campus walkways)
    if not await db.campus_pathways.find_one({"key": "main"}):
        nodes = [
            {"id": "n-north-w", "lat": 12.97209, "lng": 80.04229, "label": "CITAR North-West Corner"},
            {"id": "n-north-c", "lat": 12.97209, "lng": 80.04312, "label": "CITAR North Bus Bay"},
            {"id": "n-tea-exp", "lat": 12.97209, "lng": 80.04381, "label": "Tea Express"},
            {"id": "n-gate3", "lat": 12.97182, "lng": 80.04411, "label": "Gate-III"},
            {"id": "n-mess", "lat": 12.97167, "lng": 80.04252, "label": "New Mess Block"},
            {"id": "n-teatime", "lat": 12.97144, "lng": 80.04358, "label": "TeaTime & Block A"},
            {"id": "n-temple", "lat": 12.97144, "lng": 80.04392, "label": "Temple"},
            {"id": "n-main-ent", "lat": 12.97129, "lng": 80.04411, "label": "Main Entrance"},
            {"id": "n-west-n", "lat": 12.97140, "lng": 80.04210, "label": "West Lane (Boys Hostel)"},
            {"id": "n-ilp", "lat": 12.97114, "lng": 80.04252, "label": "ILP Block"},
            {"id": "n-west-m", "lat": 12.97083, "lng": 80.04210, "label": "West Lane (Girls Hostel)"},
            {"id": "n-c2c", "lat": 12.97061, "lng": 80.04282, "label": "C2C Walkway"},
            {"id": "n-aporva", "lat": 12.97061, "lng": 80.04335, "label": "Aporva Walkway"},
            {"id": "n-east-m", "lat": 12.97068, "lng": 80.04400, "label": "Xerox Shop Lane"},
            {"id": "n-west-s", "lat": 12.96891, "lng": 80.04210, "label": "West-South Bus Grid (BUS-21)"},
            {"id": "n-south-c", "lat": 12.96881, "lng": 80.04312, "label": "South Ground & Labs Lane"},
            {"id": "n-back-gate", "lat": 12.96871, "lng": 80.04400, "label": "Back Gate"},
        ]
        segments = [
            {"from_node": "n-north-w", "to_node": "n-north-c", "accessible": True},
            {"from_node": "n-north-c", "to_node": "n-tea-exp", "accessible": True},
            {"from_node": "n-tea-exp", "to_node": "n-gate3", "accessible": True},
            {"from_node": "n-gate3", "to_node": "n-main-ent", "accessible": True},
            {"from_node": "n-north-w", "to_node": "n-mess", "accessible": True},
            {"from_node": "n-north-w", "to_node": "n-west-n", "accessible": True},
            {"from_node": "n-north-c", "to_node": "n-teatime", "accessible": True},
            {"from_node": "n-mess", "to_node": "n-teatime", "accessible": True},
            {"from_node": "n-mess", "to_node": "n-west-n", "accessible": True},
            {"from_node": "n-teatime", "to_node": "n-temple", "accessible": True},
            {"from_node": "n-temple", "to_node": "n-main-ent", "accessible": True},
            {"from_node": "n-main-ent", "to_node": "n-east-m", "accessible": True},
            {"from_node": "n-east-m", "to_node": "n-back-gate", "accessible": True},
            {"from_node": "n-west-n", "to_node": "n-ilp", "accessible": True},
            {"from_node": "n-west-n", "to_node": "n-west-m", "accessible": True},
            {"from_node": "n-ilp", "to_node": "n-west-m", "accessible": True},
            {"from_node": "n-ilp", "to_node": "n-c2c", "accessible": True},
            {"from_node": "n-west-m", "to_node": "n-c2c", "accessible": True},
            {"from_node": "n-west-m", "to_node": "n-west-s", "accessible": True},
            {"from_node": "n-c2c", "to_node": "n-aporva", "accessible": True},
            {"from_node": "n-aporva", "to_node": "n-teatime", "accessible": True},
            {"from_node": "n-aporva", "to_node": "n-east-m", "accessible": True},
            {"from_node": "n-west-s", "to_node": "n-south-c", "accessible": True},
            {"from_node": "n-south-c", "to_node": "n-back-gate", "accessible": True},
        ]
        await db.campus_pathways.insert_one(
            {"key": "main", "nodes": nodes, "segments": segments, "updated_at": now}
        )

    # 6. Routes (from CITAR 04.30 PM & 05.10 PM Trip Schedule)
    if await db.routes.count_documents({}) == 0:
        routes_data = [
            {
                "route_id": "ROUTE-10",
                "route_name": "Route No.10 - Retteri via VR Mall (4:30 PM)",
                "description": "Retteri via VR Mall",
                "destination": "Retteri",
                "is_active": True,
                "stops": [
                    {"stop_id": "st-10-1", "name": "CITAR Campus East Lane", "latitude": 12.97091, "longitude": 80.04396, "stop_type": "pickup", "order": 1},
                    {"stop_id": "st-10-2", "name": "Main Entrance", "latitude": 12.97129, "longitude": 80.04419, "stop_type": "both", "order": 2},
                ],
                "created_at": now,
            },
            {
                "route_id": "ROUTE-26",
                "route_name": "Route No.26 - Ambattur OT (4:30 PM)",
                "description": "Ambattur OT via Pattabiram & Avadi check post",
                "destination": "Ambattur OT",
                "is_active": True,
                "stops": [
                    {"stop_id": "st-26-1", "name": "West Hostel Lane", "latitude": 12.96911, "longitude": 80.04210, "stop_type": "pickup", "order": 1},
                    {"stop_id": "st-26-2", "name": "Main Entrance", "latitude": 12.97129, "longitude": 80.04419, "stop_type": "both", "order": 2},
                ],
                "created_at": now,
            },
            {
                "route_id": "ROUTE-84",
                "route_name": "Route No.84 - Vadapalani (4:30 PM)",
                "description": "Vadapalani via Porur & Valasaravakkam",
                "destination": "Vadapalani",
                "is_active": True,
                "stops": [
                    {"stop_id": "st-84-1", "name": "South Ground Lane", "latitude": 12.96881, "longitude": 80.04312, "stop_type": "pickup", "order": 1},
                    {"stop_id": "st-84-2", "name": "Back Gate", "latitude": 12.96871, "longitude": 80.04400, "stop_type": "both", "order": 2},
                ],
                "created_at": now,
            },
            {
                "route_id": "ROUTE-100",
                "route_name": "Route No.100 - Metha Nagar (4:30 PM)",
                "description": "Metha Nagar via Kundrathur",
                "destination": "Metha Nagar",
                "is_active": True,
                "stops": [
                    {"stop_id": "st-100-1", "name": "CITAR North Bus Bay", "latitude": 12.97209, "longitude": 80.04312, "stop_type": "pickup", "order": 1},
                    {"stop_id": "st-100-2", "name": "Gate-III", "latitude": 12.97182, "longitude": 80.04419, "stop_type": "both", "order": 2},
                ],
                "created_at": now,
            },
            {
                "route_id": "ROUTE-112",
                "route_name": "Route No.112 - Vels Pallavaram (4:30 PM)",
                "description": "Vels via Pallavaram, Chromepet & Echangadu signal",
                "destination": "Pallavaram",
                "is_active": True,
                "stops": [
                    {"stop_id": "st-112-1", "name": "CITAR North Bus Bay", "latitude": 12.97194, "longitude": 80.04290, "stop_type": "pickup", "order": 1},
                    {"stop_id": "st-112-2", "name": "Main Entrance", "latitude": 12.97129, "longitude": 80.04419, "stop_type": "both", "order": 2},
                ],
                "created_at": now,
            },
            {
                "route_id": "ROUTE-51",
                "route_name": "Route No.51 - Kilampakkam (4:30 PM)",
                "description": "Kilampakkam via Outer Ring Road",
                "destination": "Kilampakkam",
                "is_active": True,
                "stops": [
                    {"stop_id": "st-51-1", "name": "East Xerox Shop Lane", "latitude": 12.97061, "longitude": 80.04396, "stop_type": "pickup", "order": 1},
                ],
                "created_at": now,
            },
            {
                "route_id": "ROUTE-91",
                "route_name": "Route No.91 - Upto Kundrathur (5:10 PM)",
                "description": "Upto Kundrathur (Note: Use Route No.90 @ 3:15 PM trip)",
                "destination": "Kundrathur",
                "is_active": True,
                "stops": [
                    {"stop_id": "st-91-1", "name": "Main Entrance", "latitude": 12.97129, "longitude": 80.04419, "stop_type": "pickup", "order": 1},
                ],
                "created_at": now,
            },
        ]
        await db.routes.insert_many(routes_data)

        stop_docs = []
        for r in routes_data:
            for s in r["stops"]:
                stop_docs.append({**s, "route_id": r["route_id"]})
        if stop_docs:
            await db.route_stops.insert_many(stop_docs)

    # 7. Buses positioned in their exact CITAR Map bays
    if await db.buses.count_documents({}) == 0:
        buses_data = [
            {
                "bus_id": "BUS-21",
                "bus_number": "BUS-21",
                "route_id": "ROUTE-26",
                "route_name": "Route No.26 - Ambattur OT (4:30 PM)",
                "route_description": "Ambattur OT via Pattabiram & Avadi check post",
                "driver_name": "Rajesh Kumar",
                "driver_contact": "+91 98400 11221",
                "gps_device_id": "GPS-021",
                "parking_zone": "West Hostel Bus Lane (Slot 21)",
                "capacity": 50,
                "is_active": True,
                "current_latitude": 12.96901,
                "current_longitude": 80.04214,
                "last_updated": now,
                "tracking_source": "demo_simulation",
                "is_simulated": True,
                "created_at": now,
            },
            {
                "bus_id": "BUS-100",
                "bus_number": "BUS-100",
                "route_id": "ROUTE-100",
                "route_name": "Route No.100 - Metha Nagar (4:30 PM)",
                "route_description": "Metha Nagar via Kundrathur",
                "driver_name": "Suresh Babu",
                "driver_contact": "+91 98400 11100",
                "gps_device_id": "GPS-100",
                "parking_zone": "CITAR North Bus Bay (Col 45)",
                "capacity": 50,
                "is_active": True,
                "current_latitude": 12.97205,
                "current_longitude": 80.04290,
                "last_updated": now,
                "tracking_source": "demo_simulation",
                "is_simulated": True,
                "created_at": now,
            },
            {
                "bus_id": "BUS-112",
                "bus_number": "BUS-112",
                "route_id": "ROUTE-112",
                "route_name": "Route No.112 - Vels Pallavaram (4:30 PM)",
                "route_description": "Vels via Pallavaram, Chromepet & Echangadu signal",
                "driver_name": "Karthik M",
                "driver_contact": "+91 98400 11112",
                "gps_device_id": "GPS-112",
                "parking_zone": "CITAR North Bus Bay (Col 45)",
                "capacity": 50,
                "is_active": True,
                "current_latitude": 12.97190,
                "current_longitude": 80.04290,
                "last_updated": now,
                "tracking_source": "demo_simulation",
                "is_simulated": True,
                "created_at": now,
            },
            {
                "bus_id": "BUS-34",
                "bus_number": "BUS-34",
                "route_id": "ROUTE-84",
                "route_name": "Route No.84 - Vadapalani (4:30 PM)",
                "route_description": "Vadapalani via Porur & Valasaravakkam",
                "driver_name": "Mani V",
                "driver_contact": "+91 98400 11034",
                "gps_device_id": "GPS-034",
                "parking_zone": "South Ground & Labs Lane (Slot 34)",
                "capacity": 45,
                "is_active": True,
                "current_latitude": 12.96881,
                "current_longitude": 80.04309,
                "last_updated": now,
                "tracking_source": "demo_simulation",
                "is_simulated": True,
                "created_at": now,
            },
            {
                "bus_id": "BUS-35",
                "bus_number": "BUS-35",
                "route_id": "ROUTE-10",
                "route_name": "Route No.10 - Retteri via VR Mall (4:30 PM)",
                "route_description": "Retteri via VR Mall",
                "driver_name": "Praveen S",
                "driver_contact": "+91 98400 11035",
                "gps_device_id": "GPS-035",
                "parking_zone": "East Main Entrance Lane (Slot 35)",
                "capacity": 52,
                "is_active": True,
                "current_latitude": 12.97114,
                "current_longitude": 80.04396,
                "last_updated": now,
                "tracking_source": "demo_simulation",
                "is_simulated": True,
                "created_at": now,
            },
            {
                "bus_id": "BUS-76",
                "bus_number": "BUS-76(AC)",
                "route_id": "ROUTE-51",
                "route_name": "Route No.51 - Kilampakkam (4:30 PM)",
                "route_description": "Kilampakkam via Outer Ring Road",
                "driver_name": "Aravind K",
                "driver_contact": "+91 98400 11076",
                "gps_device_id": "GPS-076",
                "parking_zone": "South Ground & Labs Lane (Slot 76 AC)",
                "capacity": 45,
                "is_active": True,
                "current_latitude": 12.96881,
                "current_longitude": 80.04331,
                "last_updated": now,
                "tracking_source": "demo_simulation",
                "is_simulated": True,
                "created_at": now,
            },
            {
                "bus_id": "BUS-91",
                "bus_number": "BUS-91",
                "route_id": "ROUTE-91",
                "route_name": "Route No.91 - Upto Kundrathur (5:10 PM)",
                "route_description": "5:10 PM trip (Use Route 90 @ 3:15 PM trip)",
                "driver_name": "Velu R",
                "driver_contact": "+91 98400 11091",
                "gps_device_id": "GPS-091",
                "parking_zone": "East Xerox Shop Lane",
                "capacity": 45,
                "is_active": False,
                "current_latitude": None,
                "current_longitude": None,
                "last_updated": None,
                "tracking_source": "none",
                "is_simulated": False,
                "created_at": now,
            },
        ]
        await db.buses.insert_many(buses_data)

        devices_data = [
            {"device_id": b["gps_device_id"], "bus_id": b["bus_id"], "status": "active" if b["is_active"] else "disconnected", "last_seen": b["last_updated"]}
            for b in buses_data
        ]
        await db.gps_devices.insert_many(devices_data)

    # 8. Users (1 Admin, 3 Students)
    if await db.users.count_documents({}) == 0:
        users_data = [
            {
                "id": str(uuid.uuid4()),
                "name": "CITAR Transport Admin",
                "email": "admin@campusgo.edu",
                "password_hash": hash_password("Admin@123"),
                "role": "admin",
                "student_id": None,
                "assigned_bus_id": None,
                "assigned_route_id": None,
                "is_active": True,
                "created_at": now,
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Arjun Mehta",
                "email": "arjun@campusgo.edu",
                "password_hash": hash_password("Student@123"),
                "role": "student",
                "student_id": "STU2026001",
                "assigned_bus_id": "BUS-21",
                "assigned_route_id": "ROUTE-26",
                "is_active": True,
                "created_at": now,
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Priya Nair",
                "email": "priya@campusgo.edu",
                "password_hash": hash_password("Student@123"),
                "role": "student",
                "student_id": "STU2026002",
                "assigned_bus_id": "BUS-100",
                "assigned_route_id": "ROUTE-100",
                "is_active": True,
                "created_at": now,
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Rahul Sharma",
                "email": "rahul@campusgo.edu",
                "password_hash": hash_password("Student@123"),
                "role": "student",
                "student_id": "STU2026003",
                "assigned_bus_id": "BUS-35",
                "assigned_route_id": "ROUTE-10",
                "is_active": True,
                "created_at": now,
            },
        ]
        await db.users.insert_many(users_data)
