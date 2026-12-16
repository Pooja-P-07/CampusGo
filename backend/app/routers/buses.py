from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user, require_admin
from app.models.schemas import BusCreate, BusUpdate

router = APIRouter(prefix="/api/buses", tags=["Buses"])


def compute_bus_tracking_meta(bus: Dict[str, Any]) -> Dict[str, Any]:
    """Compute human-readable tracking status and GPS update age."""
    now = datetime.now(timezone.utc)
    last_updated = bus.get("last_updated")
    age_seconds: Optional[int] = None
    if last_updated:
        if isinstance(last_updated, str):
            try:
                last_updated = datetime.fromisoformat(last_updated.replace("Z", "+00:00"))
            except ValueError:
                last_updated = None
        if last_updated is not None:
            if last_updated.tzinfo is None:
                last_updated = last_updated.replace(tzinfo=timezone.utc)
            age_seconds = max(0, int((now - last_updated).total_seconds()))

    if not bus.get("is_active", True):
        tracking_status = "inactive"
    elif bus.get("current_latitude") is None or bus.get("current_longitude") is None or age_seconds is None:
        tracking_status = "disconnected"
    elif bus.get("tracking_source") == "demo_simulation" or bus.get("is_simulated"):
        if age_seconds <= settings.GPS_STALE_THRESHOLD_SECONDS:
            tracking_status = "demo_simulation"
        else:
            tracking_status = "stale"
    elif age_seconds <= settings.GPS_ACTIVE_THRESHOLD_SECONDS:
        tracking_status = "active"
    elif age_seconds <= settings.GPS_STALE_THRESHOLD_SECONDS:
        tracking_status = "stale"
    else:
        tracking_status = "disconnected"

    return {
        "tracking_status": tracking_status,
        "last_updated_age_seconds": age_seconds,
        "last_updated_iso": last_updated.isoformat() if last_updated else None,
    }


def serialize_bus(bus: Dict[str, Any], include_sensitive: bool = False) -> Dict[str, Any]:
    meta = compute_bus_tracking_meta(bus)
    data = {
        "bus_id": bus["bus_id"],
        "bus_number": bus["bus_number"],
        "route_id": bus.get("route_id"),
        "route_name": bus.get("route_name"),
        "route_description": bus.get("route_description"),
        "driver_name": bus.get("driver_name"),
        "driver_contact": bus.get("driver_contact") if include_sensitive else None,
        "gps_device_id": bus.get("gps_device_id") if include_sensitive else None,
        "parking_zone": bus.get("parking_zone"),
        "capacity": bus.get("capacity", 45),
        "is_active": bus.get("is_active", True),
        "current_latitude": bus.get("current_latitude"),
        "current_longitude": bus.get("current_longitude"),
        "tracking_source": bus.get("tracking_source", "none"),
        "is_simulated": bool(bus.get("is_simulated", False)),
        "last_updated": meta["last_updated_iso"],
        "last_updated_age_seconds": meta["last_updated_age_seconds"],
        "tracking_status": meta["tracking_status"],
    }
    return data


@router.get("")
async def list_buses(
    q: Optional[str] = Query(default=None, description="Search by bus number, route name, or destination"),
    active_only: bool = Query(default=False),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """List all buses or filter by search query."""
    db = get_db()
    query: Dict[str, Any] = {}
    if active_only:
        query["is_active"] = True

    buses = await db.buses.find(query).sort("bus_number", 1).to_list(length=200)
    routes = await db.routes.find({}).to_list(length=200)
    route_dest_map = {r["route_id"]: r.get("destination", "") for r in routes}

    if q:
        needle = q.strip().lower()
        filtered = []
        for b in buses:
            dest = route_dest_map.get(b.get("route_id", ""), "")
            haystack = " ".join(
                [
                    str(b.get("bus_id", "")),
                    str(b.get("bus_number", "")),
                    str(b.get("route_name", "")),
                    str(b.get("route_description", "")),
                    str(dest),
                ]
            ).lower()
            if needle in haystack:
                filtered.append(b)
        buses = filtered

    is_admin = current_user.get("role") == "admin"
    # Students can see driver contact for their own assigned bus, or admins see all
    result = []
    for b in buses:
        can_see_contact = is_admin or (current_user.get("assigned_bus_id") == b["bus_id"])
        item = serialize_bus(b, include_sensitive=can_see_contact)
        item["destination"] = route_dest_map.get(b.get("route_id", ""))
        result.append(item)

    return {"buses": result, "total": len(result)}


@router.get("/{bus_id}")
async def get_bus(bus_id: str, current_user: Dict[str, Any] = Depends(get_current_user)):
    """Get detailed information for a specific bus."""
    db = get_db()
    bus = await db.buses.find_one({"$or": [{"bus_id": bus_id}, {"bus_number": bus_id}]})
    if not bus:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Bus '{bus_id}' not found.")

    route = None
    if bus.get("route_id"):
        route = await db.routes.find_one({"route_id": bus["route_id"]})
        if route:
            route.pop("_id", None)

    is_admin = current_user.get("role") == "admin"
    can_see_contact = is_admin or (current_user.get("assigned_bus_id") == bus["bus_id"])
    bus_data = serialize_bus(bus, include_sensitive=can_see_contact)
    bus_data["route"] = route
    return {"bus": bus_data}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_bus(payload: BusCreate, _: Dict[str, Any] = Depends(require_admin)):
    """Admin: Register a new bus."""
    db = get_db()
    if await db.buses.find_one({"$or": [{"bus_id": payload.bus_id}, {"bus_number": payload.bus_number}]}):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A bus with this ID or number already exists.",
        )

    route_name = payload.route_name
    route_desc = payload.route_description
    if payload.route_id and not route_name:
        route = await db.routes.find_one({"route_id": payload.route_id})
        if route:
            route_name = route.get("route_name")
            route_desc = route_desc or route.get("description")

    now = datetime.now(timezone.utc)
    bus_doc = {
        "bus_id": payload.bus_id.strip().upper(),
        "bus_number": payload.bus_number.strip().upper(),
        "route_id": payload.route_id,
        "route_name": route_name,
        "route_description": route_desc,
        "driver_name": payload.driver_name,
        "driver_contact": payload.driver_contact,
        "gps_device_id": payload.gps_device_id,
        "parking_zone": payload.parking_zone,
        "capacity": payload.capacity,
        "is_active": payload.is_active,
        "current_latitude": payload.current_latitude,
        "current_longitude": payload.current_longitude,
        "last_updated": now if payload.current_latitude is not None else None,
        "tracking_source": "none",
        "is_simulated": False,
        "created_at": now,
    }
    await db.buses.insert_one(bus_doc)

    if payload.gps_device_id:
        await db.gps_devices.update_one(
            {"device_id": payload.gps_device_id},
            {"$set": {"device_id": payload.gps_device_id, "bus_id": bus_doc["bus_id"], "status": "disconnected"}},
            upsert=True,
        )

    return {"bus": serialize_bus(bus_doc, include_sensitive=True)}


@router.put("/{bus_id}")
async def update_bus(
    bus_id: str,
    payload: BusUpdate,
    _: Dict[str, Any] = Depends(require_admin),
):
    """Admin: Update bus details."""
    db = get_db()
    existing = await db.buses.find_one({"bus_id": bus_id})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Bus '{bus_id}' not found.")

    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if "route_id" in updates and "route_name" not in updates:
        route = await db.routes.find_one({"route_id": updates["route_id"]})
        if route:
            updates["route_name"] = route.get("route_name")
    if "current_latitude" in updates and "current_longitude" in updates:
        updates["last_updated"] = datetime.now(timezone.utc)

    if updates:
        await db.buses.update_one({"bus_id": bus_id}, {"$set": updates})
        if "gps_device_id" in updates and updates["gps_device_id"]:
            await db.gps_devices.update_one(
                {"device_id": updates["gps_device_id"]},
                {"$set": {"device_id": updates["gps_device_id"], "bus_id": bus_id}},
                upsert=True,
            )

    updated = await db.buses.find_one({"bus_id": bus_id})
    return {"bus": serialize_bus(updated, include_sensitive=True)}


@router.delete("/{bus_id}")
async def delete_bus(bus_id: str, _: Dict[str, Any] = Depends(require_admin)):
    """Admin: Delete a bus."""
    db = get_db()
    res = await db.buses.delete_one({"bus_id": bus_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Bus '{bus_id}' not found.")
    await db.gps_devices.delete_many({"bus_id": bus_id})
    return {"message": f"Bus '{bus_id}' deleted."}
