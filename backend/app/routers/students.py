import uuid
from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.database import get_db
from app.core.security import hash_password, require_admin
from app.models.schemas import StudentCreateRequest, StudentUpdateRequest

router = APIRouter(prefix="/api/students", tags=["Students"])


def _serialize_student(u: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": u["id"],
        "name": u["name"],
        "email": u["email"],
        "student_id": u.get("student_id"),
        "assigned_bus_id": u.get("assigned_bus_id"),
        "assigned_route_id": u.get("assigned_route_id"),
        "is_active": u.get("is_active", True),
        "created_at": u["created_at"].isoformat() if u.get("created_at") else None,
    }


@router.get("")
async def list_students(_: Dict[str, Any] = Depends(require_admin)):
    """Admin: List all registered students."""
    db = get_db()
    students = await db.users.find({"role": "student"}).sort("name", 1).to_list(length=500)
    return {"students": [_serialize_student(s) for s in students], "total": len(students)}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_student(payload: StudentCreateRequest, _: Dict[str, Any] = Depends(require_admin)):
    """Admin: Create a new student account."""
    db = get_db()
    email_lower = payload.email.lower().strip()
    if await db.users.find_one({"email": email_lower}):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered.")

    assigned_route_id = payload.assigned_route_id
    if payload.assigned_bus_id and not assigned_route_id:
        bus = await db.buses.find_one({"bus_id": payload.assigned_bus_id})
        if bus:
            assigned_route_id = bus.get("route_id")

    doc = {
        "id": str(uuid.uuid4()),
        "name": payload.name.strip(),
        "email": email_lower,
        "password_hash": hash_password(payload.password),
        "role": "student",
        "student_id": payload.student_id or f"STU{uuid.uuid4().hex[:6].upper()}",
        "assigned_bus_id": payload.assigned_bus_id,
        "assigned_route_id": assigned_route_id,
        "is_active": payload.is_active,
        "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(doc)
    return {"student": _serialize_student(doc)}


@router.put("/{student_id}")
async def update_student(
    student_id: str,
    payload: StudentUpdateRequest,
    _: Dict[str, Any] = Depends(require_admin),
):
    """Admin: Update student info, bus/route assignment, or active status."""
    db = get_db()
    existing = await db.users.find_one({"id": student_id, "role": "student"})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")

    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
    if "assigned_bus_id" in updates and updates["assigned_bus_id"] and "assigned_route_id" not in updates:
        bus = await db.buses.find_one({"bus_id": updates["assigned_bus_id"]})
        if bus:
            updates["assigned_route_id"] = bus.get("route_id")

    if updates:
        await db.users.update_one({"id": student_id}, {"$set": updates})
    updated = await db.users.find_one({"id": student_id})
    return {"student": _serialize_student(updated)}


@router.delete("/{student_id}")
async def delete_student(student_id: str, _: Dict[str, Any] = Depends(require_admin)):
    """Admin: Delete a student account."""
    db = get_db()
    res = await db.users.delete_one({"id": student_id, "role": "student"})
    if res.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    return {"message": "Student account deleted."}
