export type UserRole = "student" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  student_id?: string | null;
  assigned_bus_id?: string | null;
  assigned_route_id?: string | null;
  is_active: boolean;
}

export type TrackingStatus =
  | "active"
  | "demo_simulation"
  | "stale"
  | "disconnected"
  | "inactive";

export interface RouteStop {
  stop_id?: string;
  name: string;
  latitude: number;
  longitude: number;
  stop_type: "pickup" | "dropoff" | "both";
  order: number;
}

export interface BusRoute {
  route_id: string;
  route_name: string;
  description?: string | null;
  destination?: string | null;
  stops: RouteStop[];
  is_active: boolean;
}

export interface Bus {
  bus_id: string;
  bus_number: string;
  route_id?: string | null;
  route_name?: string | null;
  route_description?: string | null;
  destination?: string | null;
  driver_name?: string | null;
  driver_contact?: string | null;
  gps_device_id?: string | null;
  parking_zone?: string | null;
  capacity: number;
  is_active: boolean;
  current_latitude?: number | null;
  current_longitude?: number | null;
  tracking_source: string;
  is_simulated: boolean;
  last_updated?: string | null;
  last_updated_age_seconds?: number | null;
  tracking_status: TrackingStatus;
  route?: BusRoute | null;
}

export interface CampusConfig {
  campus_name: string;
  center_lat: number;
  center_lng: number;
  default_zoom: number;
  bounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
}

export interface Landmark {
  id: string;
  name: string;
  category: string;
  latitude: number;
  longitude: number;
  description?: string | null;
}

export interface ParkingZone {
  id: string;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  capacity: number;
  description?: string | null;
}

export interface RestrictedArea {
  id: string;
  name: string;
  reason?: string | null;
  polygon: [number, number][];
}

export interface PathwayNode {
  id: string;
  lat: number;
  lng: number;
  label?: string | null;
}

export interface PathwaySegment {
  from_node: string;
  to_node: string;
  accessible: boolean;
}

export interface NavigationStep {
  instruction: string;
  distance_meters: number;
  duration_seconds: number;
}

export interface NavigationRoute {
  available: boolean;
  routing_engine: string;
  coordinates: [number, number][];
  distance_meters: number | null;
  estimated_minutes: number | null;
  estimated_seconds: number | null;
  steps: NavigationStep[];
  message: string;
}

export interface NavigationHistoryItem {
  id: string;
  action_type: "search" | "view" | "navigate";
  bus_id: string;
  bus_number?: string | null;
  route_name?: string | null;
  distance_meters?: number | null;
  estimated_minutes?: number | null;
  created_at: string;
}

export interface StudentAccount {
  id: string;
  name: string;
  email: string;
  student_id?: string | null;
  assigned_bus_id?: string | null;
  assigned_route_id?: string | null;
  is_active: boolean;
  created_at?: string | null;
}

export interface GPSSummary {
  total_buses: number;
  active_buses: number;
  inactive_buses: number;
  gps_connected_buses: number;
  transmitting_buses: number;
  live_gps_buses: number;
  demo_simulated_buses: number;
  stale_buses: number;
  disconnected_buses: number;
  total_students: number;
}
