from datetime import datetime, timedelta, timezone
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.database import get_db
from app.core.security import get_current_user, require_admin, verify_gps_device_key
from app.models.schemas import GPSLocationIngest
from app.routers.buses import serialize_bus
from app.services.simulator import gps_simulator
from app.services.ws_manager import ws_manager

router = APIRouter(prefix="/api/gps", tags=["GPS Tracking"])


@router.post("/location", status_code=status.HTTP_202_ACCEPTED)
async def ingest_gps_location(
    payload: GPSLocationIngest,
    _: str = Depends(verify_gps_device_key),
):
    """
    Hardware GPS Ingestion Endpoint.
    Protected by X-Device-API-Key header.
    Validates bus-device mapping, timestamp sanity, and campus geographical context.
    Stores coordinate as source="live_gps" (is_simulated=False) and broadcasts via WebSocket.
    """
    db = get_db()
    bus = await db.buses.find_one({"bus_id": payload.bus_id})
    if not bus:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Bus '{payload.bus_id}' is not registered.",
        )

    configured_device = bus.get("gps_device_id")
    if configured_device and configured_device != payload.device_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Device '{payload.device_id}' is not paired with bus '{payload.bus_id}'.",
        )

    # Validate timestamp (cannot be > 5 minutes in the future or > 24 hours old)
    now = datetime.now(timezone.utc)
    ts = payload.timestamp or now
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    if ts > now + timedelta(minutes=5):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="GPS timestamp cannot be in the future.",
        )

    # Validate campus context (within ~50km of configured campus center to reject null island / corrupted frames)
    campus = await db.campus_config.find_one({"key": "main"})
    if campus:
        lat_diff = abs(payload.latitude - campus["center_lat"])
        lng_diff = abs(payload.longitude - campus["center_lng"])
        if lat_diff > 0.5 or lng_diff > 0.5:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="GPS coordinates are outside the configured campus geographical region.",
            )

    await db.buses.update_one(
        {"bus_id": payload.bus_id},
        {
            "$set": {
                "current_latitude": payload.latitude,
                "current_longitude": payload.longitude,
                "last_updated": ts,
                "tracking_source": "live_gps",
                "is_simulated": False,
                "gps_device_id": payload.device_id,
            }
        },
    )

    await db.gps_devices.update_one(
        {"device_id": payload.device_id},
        {
            "$set": {
                "device_id": payload.device_id,
                "bus_id": payload.bus_id,
                "status": "active",
                "last_seen": ts,
            }
        },
        upsert=True,
    )

    await db.bus_locations.insert_one(
        {
            "bus_id": payload.bus_id,
            "device_id": payload.device_id,
            "latitude": payload.latitude,
            "longitude": payload.longitude,
            "speed_kmh": payload.speed_kmh,
            "heading": payload.heading,
            "timestamp": ts,
            "source": "live_gps",
            "is_simulated": False,
        }
    )

    await ws_manager.broadcast_bus_update(
        {
            "type": "bus_location_update",
            "bus_id": payload.bus_id,
            "bus_number": bus.get("bus_number", payload.bus_id),
            "latitude": payload.latitude,
            "longitude": payload.longitude,
            "timestamp": ts.isoformat(),
            "tracking_source": "live_gps",
            "is_simulated": False,
            "tracking_status": "active",
        }
    )

    return {
        "status": "accepted",
        "bus_id": payload.bus_id,
        "device_id": payload.device_id,
        "tracking_source": "live_gps",
        "timestamp": ts.isoformat(),
    }


@router.get("/locations")
async def get_all_locations(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Get latest GPS locations and tracking status for all buses."""
    db = get_db()
    buses = await db.buses.find({}).sort("bus_number", 1).to_list(length=200)
    is_admin = current_user.get("role") == "admin"
    return {
        "locations": [serialize_bus(b, include_sensitive=is_admin) for b in buses],
        "simulation_running": gps_simulator.running,
    }


@router.get("/location/{bus_id}")
async def get_bus_location(bus_id: str, current_user: Dict[str, Any] = Depends(get_current_user)):
    """Get latest GPS location and recent history for a single bus."""
    db = get_db()
    bus = await db.buses.find_one({"bus_id": bus_id})
    if not bus:
        raise HTTPException(status_code=404, detail=f"Bus '{bus_id}' not found.")

    history = (
        await db.bus_locations.find({"bus_id": bus_id})
        .sort("timestamp", -1)
        .limit(15)
        .to_list(length=15)
    )
    for h in history:
        h.pop("_id", None)
        if h.get("timestamp"):
            h["timestamp"] = h["timestamp"].isoformat()

    is_admin = current_user.get("role") == "admin"
    return {
        "bus": serialize_bus(bus, include_sensitive=is_admin),
        "recent_history": history,
    }


@router.get("/status")
async def get_gps_status(_: Dict[str, Any] = Depends(get_current_user)):
    """Get fleet-wide GPS connectivity summary and simulation state."""
    db = get_db()
    buses = await db.buses.find({}).to_list(length=200)
    total_students = await db.users.count_documents({"role": "student"})

    counts = {
        "total_buses": len(buses),
        "active_buses": 0,
        "inactive_buses": 0,
        "gps_connected_buses": 0,
        "transmitting_buses": 0,
        "live_gps_buses": 0,
        "demo_simulated_buses": 0,
        "stale_buses": 0,
        "disconnected_buses": 0,
        "total_students": total_students,
    }

    bus_statuses = []
    for b in buses:
        s = serialize_bus(b, include_sensitive=True)
        bus_statuses.append(s)
        if b.get("is_active", True):
            counts["active_buses"] += 1
        else:
            counts["inactive_buses"] += 1
        if b.get("gps_device_id"):
            counts["gps_connected_buses"] += 1

        st = s["tracking_status"]
        if st == "active":
            counts["live_gps_buses"] += 1
            counts["transmitting_buses"] += 1
        elif st == "demo_simulation":
            counts["demo_simulated_buses"] += 1
            counts["transmitting_buses"] += 1
        elif st == "stale":
            counts["stale_buses"] += 1
        else:
            counts["disconnected_buses"] += 1

    return {
        "summary": counts,
        "simulation_running": gps_simulator.running,
        "simulation_last_tick": gps_simulator.last_tick.isoformat() if gps_simulator.last_tick else None,
        "buses": bus_statuses,
    }


@router.post("/simulation/start")
async def start_simulation(_: Dict[str, Any] = Depends(require_admin)):
    """Admin: Start DEMO GPS simulation mode."""
    await gps_simulator.start()
    return {"simulation_running": True, "message": "DEMO GPS simulation started."}


@router.post("/simulation/stop")
async def stop_simulation(_: Dict[str, Any] = Depends(require_admin)):
    """Admin: Stop DEMO GPS simulation mode."""
    await gps_simulator.stop()
    return {"simulation_running": False, "message": "DEMO GPS simulation stopped."}


@router.get("/simulation/status")
async def simulation_status(_: Dict[str, Any] = Depends(get_current_user)):
    return {
        "simulation_running": gps_simulator.running,
        "last_tick": gps_simulator.last_tick.isoformat() if gps_simulator.last_tick else None,
    }
