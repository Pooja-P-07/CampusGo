from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, EmailStr, Field


# -------------------- Auth & Users --------------------

class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    student_id: Optional[str] = Field(default=None, max_length=40)
    assigned_bus_id: Optional[str] = None
    assigned_route_id: Optional[str] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AdminInitRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    init_secret: str


class StudentCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    student_id: Optional[str] = None
    assigned_bus_id: Optional[str] = None
    assigned_route_id: Optional[str] = None
    is_active: bool = True


class StudentUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    student_id: Optional[str] = None
    assigned_bus_id: Optional[str] = None
    assigned_route_id: Optional[str] = None
    is_active: Optional[bool] = None


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    assigned_bus_id: Optional[str] = None


# -------------------- Buses --------------------

class BusCreate(BaseModel):
    bus_id: str = Field(..., min_length=2, max_length=30)
    bus_number: str = Field(..., min_length=2, max_length=30)
    route_id: Optional[str] = None
    route_name: Optional[str] = None
    route_description: Optional[str] = None
    driver_name: Optional[str] = None
    driver_contact: Optional[str] = None
    gps_device_id: Optional[str] = None
    parking_zone: Optional[str] = None
    capacity: int = Field(default=45, ge=1, le=120)
    is_active: bool = True
    current_latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    current_longitude: Optional[float] = Field(default=None, ge=-180, le=180)


class BusUpdate(BaseModel):
    bus_number: Optional[str] = None
    route_id: Optional[str] = None
    route_name: Optional[str] = None
    route_description: Optional[str] = None
    driver_name: Optional[str] = None
    driver_contact: Optional[str] = None
    gps_device_id: Optional[str] = None
    parking_zone: Optional[str] = None
    capacity: Optional[int] = Field(default=None, ge=1, le=120)
    is_active: Optional[bool] = None
    current_latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    current_longitude: Optional[float] = Field(default=None, ge=-180, le=180)


# -------------------- Routes & Stops --------------------

class RouteStopItem(BaseModel):
    stop_id: Optional[str] = None
    name: str
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    stop_type: Literal["pickup", "dropoff", "both"] = "both"
    order: int = 0


class RouteCreate(BaseModel):
    route_id: Optional[str] = None
    route_name: str = Field(..., min_length=2, max_length=100)
    description: Optional[str] = None
    destination: Optional[str] = None
    stops: List[RouteStopItem] = Field(default_factory=list)
    is_active: bool = True


class RouteUpdate(BaseModel):
    route_name: Optional[str] = None
    description: Optional[str] = None
    destination: Optional[str] = None
    stops: Optional[List[RouteStopItem]] = None
    is_active: Optional[bool] = None


# -------------------- GPS Ingestion --------------------

class GPSLocationIngest(BaseModel):
    bus_id: str = Field(..., min_length=1, max_length=30)
    device_id: str = Field(..., min_length=1, max_length=50)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    timestamp: Optional[datetime] = None
    speed_kmh: Optional[float] = Field(default=0.0, ge=0, le=200)
    heading: Optional[float] = Field(default=0.0, ge=0, le=360)


# -------------------- Campus Configuration --------------------

class CampusBounds(BaseModel):
    north: float
    south: float
    east: float
    west: float


class CampusConfigUpdate(BaseModel):
    campus_name: Optional[str] = None
    center_lat: Optional[float] = Field(default=None, ge=-90, le=90)
    center_lng: Optional[float] = Field(default=None, ge=-180, le=180)
    default_zoom: Optional[int] = Field(default=None, ge=10, le=20)
    bounds: Optional[CampusBounds] = None


class LandmarkCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    category: Literal[
        "academic", "library", "cafeteria", "auditorium",
        "gate", "parking", "sports", "admin", "hostel", "other"
    ] = "academic"
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    description: Optional[str] = None


class LandmarkUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    description: Optional[str] = None


class ParkingZoneCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    code: str = Field(..., min_length=2, max_length=20)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    capacity: int = Field(default=10, ge=1, le=200)
    description: Optional[str] = None


class RestrictedAreaCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    reason: Optional[str] = None
    polygon: List[List[float]] = Field(..., min_length=3)  # [[lat, lng], ...]


class PathwayNode(BaseModel):
    id: str
    lat: float
    lng: float
    label: Optional[str] = None


class PathwaySegment(BaseModel):
    from_node: str
    to_node: str
    accessible: bool = True


class PathwaysUpdate(BaseModel):
    nodes: List[PathwayNode]
    segments: List[PathwaySegment]


# -------------------- Navigation --------------------

class NavigationRouteRequest(BaseModel):
    origin_lat: float = Field(..., ge=-90, le=90)
    origin_lng: float = Field(..., ge=-180, le=180)
    bus_id: Optional[str] = None
    dest_lat: Optional[float] = Field(default=None, ge=-90, le=90)
    dest_lng: Optional[float] = Field(default=None, ge=-180, le=180)


class NavigationHistoryCreate(BaseModel):
    action_type: Literal["search", "view", "navigate"] = "view"
    bus_id: str
    bus_number: Optional[str] = None
    route_name: Optional[str] = None
    distance_meters: Optional[float] = None
    estimated_minutes: Optional[float] = None
    details: Optional[Dict[str, Any]] = None
