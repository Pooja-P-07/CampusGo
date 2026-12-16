import uuid
from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.models.schemas import (
    AdminInitRequest,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _serialize_user(user: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "student_id": user.get("student_id"),
        "assigned_bus_id": user.get("assigned_bus_id"),
        "assigned_route_id": user.get("assigned_route_id"),
        "is_active": user.get("is_active", True),
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register_student(payload: RegisterRequest):
    """Public student registration endpoint (never creates admin accounts)."""
    db = get_db()
    email_lower = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email_lower})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    assigned_route_id = payload.assigned_route_id
    if payload.assigned_bus_id and not assigned_route_id:
        bus = await db.buses.find_one({"bus_id": payload.assigned_bus_id})
        if bus:
            assigned_route_id = bus.get("route_id")

    user_doc = {
        "id": str(uuid.uuid4()),
        "name": payload.name.strip(),
        "email": email_lower,
        "password_hash": hash_password(payload.password),
        "role": "student",
        "student_id": payload.student_id or f"STU{uuid.uuid4().hex[:6].upper()}",
        "assigned_bus_id": payload.assigned_bus_id,
        "assigned_route_id": assigned_route_id,
        "is_active": True,
        "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(user_doc)
    token = create_access_token({"sub": user_doc["id"], "role": "student"})
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user_doc)}


@router.post("/login")
async def login(payload: LoginRequest):
    """Unified login for students and administrators."""
    db = get_db()
    email_lower = payload.email.lower().strip()
    user = await db.users.find_one({"email": email_lower})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Please contact the transport administrator.",
        )
    token = create_access_token({"sub": user["id"], "role": user["role"]})
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/init-admin", status_code=status.HTTP_201_CREATED)
async def initialize_admin(payload: AdminInitRequest):
    """Secure administrator initialization endpoint protected by ADMIN_INIT_SECRET."""
    if payload.init_secret != settings.ADMIN_INIT_SECRET:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid administrator initialization secret.",
        )
    db = get_db()
    email_lower = payload.email.lower().strip()
    if await db.users.find_one({"email": email_lower}):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Account with this email already exists.",
        )
    admin_doc = {
        "id": str(uuid.uuid4()),
        "name": payload.name.strip(),
        "email": email_lower,
        "password_hash": hash_password(payload.password),
        "role": "admin",
        "student_id": None,
        "assigned_bus_id": None,
        "assigned_route_id": None,
        "is_active": True,
        "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(admin_doc)
    token = create_access_token({"sub": admin_doc["id"], "role": "admin"})
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(admin_doc)}


@router.get("/me")
async def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Return the authenticated user's profile."""
    return {"user": _serialize_user(current_user)}


@router.put("/profile")
async def update_profile(
    payload: ProfileUpdateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Allow an authenticated user to update their name or assigned bus."""
    db = get_db()
    updates: Dict[str, Any] = {}
    if payload.name is not None:
        updates["name"] = payload.name.strip()
    if payload.assigned_bus_id is not None:
        bus = await db.buses.find_one({"bus_id": payload.assigned_bus_id})
        if not bus:
            raise HTTPException(status_code=404, detail="Selected bus not found.")
        updates["assigned_bus_id"] = bus["bus_id"]
        updates["assigned_route_id"] = bus.get("route_id")

    if updates:
        await db.users.update_one({"id": current_user["id"]}, {"$set": updates})
    updated = await db.users.find_one({"id": current_user["id"]})
    return {"user": _serialize_user(updated)}
