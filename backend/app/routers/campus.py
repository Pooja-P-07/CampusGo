import uuid
from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.database import get_db
from app.core.security import get_current_user, require_admin
from app.models.schemas import (
    CampusConfigUpdate,
    LandmarkCreate,
    LandmarkUpdate,
    ParkingZoneCreate,
    PathwaysUpdate,
    RestrictedAreaCreate,
)

router = APIRouter(prefix="/api/campus", tags=["Campus Configuration"])


@router.get("/config")
async def get_campus_config():
    """Public/authenticated endpoint to fetch campus center, bounds, and name."""
    db = get_db()
    cfg = await db.campus_config.find_one({"key": "main"})
    if not cfg:
        return {
            "config": {
                "campus_name": "CampusGo Campus",
                "center_lat": 12.8406,
                "center_lng": 80.1534,
                "default_zoom": 17,
                "bounds": {"north": 12.8445, "south": 12.8365, "east": 80.1575, "west": 80.1490},
            }
        }
    cfg.pop("_id", None)
    return {"config": cfg}


@router.put("/config")
async def update_campus_config(
    payload: CampusConfigUpdate,
    _: Dict[str, Any] = Depends(require_admin),
):
    """Admin: Update campus name, center, zoom, and geographical bounds."""
    db = get_db()
    updates: Dict[str, Any] = {"updated_at": datetime.now(timezone.utc)}
    if payload.campus_name is not None:
        updates["campus_name"] = payload.campus_name.strip()
    if payload.center_lat is not None:
        updates["center_lat"] = payload.center_lat
    if payload.center_lng is not None:
        updates["center_lng"] = payload.center_lng
    if payload.default_zoom is not None:
        updates["default_zoom"] = payload.default_zoom
    if payload.bounds is not None:
        updates["bounds"] = payload.bounds.model_dump()

    await db.campus_config.update_one({"key": "main"}, {"$set": updates}, upsert=True)
    cfg = await db.campus_config.find_one({"key": "main"})
    cfg.pop("_id", None)
    return {"config": cfg}


@router.get("/landmarks")
async def list_landmarks():
    """List all campus landmarks."""
    db = get_db()
    items = await db.campus_landmarks.find({}).sort("name", 1).to_list(length=300)
    for item in items:
        item.pop("_id", None)
    return {"landmarks": items}


@router.post("/landmarks", status_code=status.HTTP_201_CREATED)
async def create_landmark(payload: LandmarkCreate, _: Dict[str, Any] = Depends(require_admin)):
    """Admin: Add a campus landmark."""
    db = get_db()
    doc = {"id": f"lm-{uuid.uuid4().hex[:8]}", **payload.model_dump()}
    await db.campus_landmarks.insert_one(doc)
    doc.pop("_id", None)
    return {"landmark": doc}


@router.put("/landmarks/{landmark_id}")
async def update_landmark(
    landmark_id: str,
    payload: LandmarkUpdate,
    _: Dict[str, Any] = Depends(require_admin),
):
    db = get_db()
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    res = await db.campus_landmarks.update_one({"id": landmark_id}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Landmark not found.")
    doc = await db.campus_landmarks.find_one({"id": landmark_id})
    doc.pop("_id", None)
    return {"landmark": doc}


@router.delete("/landmarks/{landmark_id}")
async def delete_landmark(landmark_id: str, _: Dict[str, Any] = Depends(require_admin)):
    db = get_db()
    res = await db.campus_landmarks.delete_one({"id": landmark_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Landmark not found.")
    return {"message": "Landmark deleted."}


@router.get("/parking-zones")
async def list_parking_zones():
    db = get_db()
    zones = await db.parking_zones.find({}).sort("code", 1).to_list(length=100)
    for z in zones:
        z.pop("_id", None)
    return {"parking_zones": zones}


@router.post("/parking-zones", status_code=status.HTTP_201_CREATED)
async def create_parking_zone(payload: ParkingZoneCreate, _: Dict[str, Any] = Depends(require_admin)):
    db = get_db()
    doc = {"id": f"pz-{uuid.uuid4().hex[:6]}", **payload.model_dump()}
    await db.parking_zones.insert_one(doc)
    doc.pop("_id", None)
    return {"parking_zone": doc}


@router.delete("/parking-zones/{zone_id}")
async def delete_parking_zone(zone_id: str, _: Dict[str, Any] = Depends(require_admin)):
    db = get_db()
    res = await db.parking_zones.delete_one({"id": zone_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Parking zone not found.")
    return {"message": "Parking zone deleted."}


@router.get("/restricted-areas")
async def list_restricted_areas():
    db = get_db()
    items = await db.restricted_areas.find({}).to_list(length=100)
    for item in items:
        item.pop("_id", None)
    return {"restricted_areas": items}


@router.post("/restricted-areas", status_code=status.HTTP_201_CREATED)
async def create_restricted_area(
    payload: RestrictedAreaCreate,
    _: Dict[str, Any] = Depends(require_admin),
):
    db = get_db()
    doc = {"id": f"ra-{uuid.uuid4().hex[:6]}", **payload.model_dump()}
    await db.restricted_areas.insert_one(doc)
    doc.pop("_id", None)
    return {"restricted_area": doc}


@router.delete("/restricted-areas/{area_id}")
async def delete_restricted_area(area_id: str, _: Dict[str, Any] = Depends(require_admin)):
    db = get_db()
    res = await db.restricted_areas.delete_one({"id": area_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Restricted area not found.")
    return {"message": "Restricted area deleted."}


@router.get("/pathways")
async def get_pathways(_: Dict[str, Any] = Depends(get_current_user)):
    db = get_db()
    doc = await db.campus_pathways.find_one({"key": "main"})
    if not doc:
        return {"nodes": [], "segments": []}
    return {"nodes": doc.get("nodes", []), "segments": doc.get("segments", [])}


@router.put("/pathways")
async def update_pathways(
    payload: PathwaysUpdate,
    _: Dict[str, Any] = Depends(require_admin),
):
    db = get_db()
    await db.campus_pathways.update_one(
        {"key": "main"},
        {
            "$set": {
                "nodes": [n.model_dump() for n in payload.nodes],
                "segments": [s.model_dump() for s in payload.segments],
                "updated_at": datetime.now(timezone.utc),
            }
        },
        upsert=True,
    )
    return {"message": "Campus pedestrian pathways updated.", "node_count": len(payload.nodes), "segment_count": len(payload.segments)}
