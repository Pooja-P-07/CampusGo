import uuid
from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.database import get_db
from app.core.security import get_current_user, require_admin
from app.models.schemas import RouteCreate, RouteUpdate

router = APIRouter(prefix="/api/routes", tags=["Routes"])


@router.get("")
async def list_routes(_: Dict[str, Any] = Depends(get_current_user)):
    """List all configured bus routes with their stops."""
    db = get_db()
    routes = await db.routes.find({}).sort("route_name", 1).to_list(length=200)
    for r in routes:
        r.pop("_id", None)
    return {"routes": routes, "total": len(routes)}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_route(payload: RouteCreate, _: Dict[str, Any] = Depends(require_admin)):
    """Admin: Create a new bus route."""
    db = get_db()
    route_id = (payload.route_id or f"ROUTE-{uuid.uuid4().hex[:5].upper()}").strip().upper()
    if await db.routes.find_one({"route_id": route_id}):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Route ID already exists.")

    stops_list = []
    for idx, st in enumerate(payload.stops):
        st_dict = st.model_dump()
        st_dict["stop_id"] = st_dict.get("stop_id") or f"st-{uuid.uuid4().hex[:6]}"
        st_dict["order"] = st_dict.get("order") or (idx + 1)
        stops_list.append(st_dict)

    doc = {
        "route_id": route_id,
        "route_name": payload.route_name.strip(),
        "description": payload.description,
        "destination": payload.destination,
        "stops": stops_list,
        "is_active": payload.is_active,
        "created_at": datetime.now(timezone.utc),
    }
    await db.routes.insert_one(doc)
    if stops_list:
        await db.route_stops.insert_many([{**s, "route_id": route_id} for s in stops_list])
    doc.pop("_id", None)
    return {"route": doc}


@router.put("/{route_id}")
async def update_route(
    route_id: str,
    payload: RouteUpdate,
    _: Dict[str, Any] = Depends(require_admin),
):
    """Admin: Update a bus route and its stops."""
    db = get_db()
    existing = await db.routes.find_one({"route_id": route_id})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Route not found.")

    updates: Dict[str, Any] = {}
    if payload.route_name is not None:
        updates["route_name"] = payload.route_name.strip()
    if payload.description is not None:
        updates["description"] = payload.description
    if payload.destination is not None:
        updates["destination"] = payload.destination
    if payload.is_active is not None:
        updates["is_active"] = payload.is_active
    if payload.stops is not None:
        stops_list = []
        for idx, st in enumerate(payload.stops):
            st_dict = st.model_dump()
            st_dict["stop_id"] = st_dict.get("stop_id") or f"st-{uuid.uuid4().hex[:6]}"
            st_dict["order"] = st_dict.get("order") or (idx + 1)
            stops_list.append(st_dict)
        updates["stops"] = stops_list
        await db.route_stops.delete_many({"route_id": route_id})
        if stops_list:
            await db.route_stops.insert_many([{**s, "route_id": route_id} for s in stops_list])

    if updates:
        await db.routes.update_one({"route_id": route_id}, {"$set": updates})
        if "route_name" in updates:
            await db.buses.update_many(
                {"route_id": route_id},
                {"$set": {"route_name": updates["route_name"]}},
            )

    updated = await db.routes.find_one({"route_id": route_id})
    updated.pop("_id", None)
    return {"route": updated}


@router.delete("/{route_id}")
async def delete_route(route_id: str, _: Dict[str, Any] = Depends(require_admin)):
    """Admin: Delete a route."""
    db = get_db()
    res = await db.routes.delete_one({"route_id": route_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Route not found.")
    await db.route_stops.delete_many({"route_id": route_id})
    return {"message": f"Route '{route_id}' deleted."}
