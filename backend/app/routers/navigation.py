import uuid
from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.schemas import NavigationHistoryCreate, NavigationRouteRequest
from app.services.routing import calculate_campus_walking_route

router = APIRouter(prefix="/api/navigation", tags=["Navigation"])


@router.post("/route")
async def get_walking_route(
    payload: NavigationRouteRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Calculate a walkable pedestrian route from student's location to a target bus or coordinate.
    Logs navigation session to navigation_history if bus_id is provided and route is available.
    """
    db = get_db()
    dest_lat = payload.dest_lat
    dest_lng = payload.dest_lng
    dest_label = "Destination"
    bus_doc = None

    if payload.bus_id:
        bus_doc = await db.buses.find_one({"bus_id": payload.bus_id})
        if not bus_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Bus '{payload.bus_id}' not found.",
            )
        if bus_doc.get("current_latitude") is None or bus_doc.get("current_longitude") is None:
            return {
                "available": False,
                "routing_engine": "unavailable",
                "coordinates": [],
                "distance_meters": None,
                "estimated_minutes": None,
                "estimated_seconds": None,
                "steps": [],
                "message": f"GPS coordinates for {bus_doc.get('bus_number', payload.bus_id)} are currently unavailable.",
            }
        dest_lat = bus_doc["current_latitude"]
        dest_lng = bus_doc["current_longitude"]
        dest_label = bus_doc.get("bus_number", payload.bus_id)

    if dest_lat is None or dest_lng is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide either bus_id or dest_lat/dest_lng.",
        )

    route_result = await calculate_campus_walking_route(
        db=db,
        origin_lat=payload.origin_lat,
        origin_lng=payload.origin_lng,
        dest_lat=dest_lat,
        dest_lng=dest_lng,
        dest_label=dest_label,
    )

    if bus_doc and route_result.get("available"):
        await db.navigation_history.insert_one(
            {
                "id": str(uuid.uuid4()),
                "user_id": current_user["id"],
                "action_type": "navigate",
                "bus_id": bus_doc["bus_id"],
                "bus_number": bus_doc.get("bus_number"),
                "route_name": bus_doc.get("route_name"),
                "distance_meters": route_result.get("distance_meters"),
                "estimated_minutes": route_result.get("estimated_minutes"),
                "created_at": datetime.now(timezone.utc),
            }
        )

    return route_result


@router.get("/history")
async def get_navigation_history(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Get recent searches, viewed buses, and navigation sessions for the current user."""
    db = get_db()
    items = (
        await db.navigation_history.find({"user_id": current_user["id"]})
        .sort("created_at", -1)
        .limit(30)
        .to_list(length=30)
    )
    for item in items:
        item.pop("_id", None)
        if item.get("created_at"):
            item["created_at"] = item["created_at"].isoformat()
    return {"history": items}


@router.post("/history", status_code=status.HTTP_201_CREATED)
async def add_navigation_history(
    payload: NavigationHistoryCreate,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Record a bus search or view event in tracking history."""
    db = get_db()
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        **payload.model_dump(),
        "created_at": datetime.now(timezone.utc),
    }
    await db.navigation_history.insert_one(doc)
    doc.pop("_id", None)
    doc["created_at"] = doc["created_at"].isoformat()
    return {"entry": doc}
