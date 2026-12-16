import os
import pytest
from fastapi.testclient import TestClient

os.environ["DB_MODE"] = "true"
os.environ["AUTO_START_SIMULATION"] = "false"
os.environ["SEED_DEMO_DATA"] = "true"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, email: str, password: str) -> str:
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def test_health_and_seed(client: TestClient):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_auth_login_and_rbac(client: TestClient):
    student_token = _login(client, "arjun@campusgo.edu", "Student@123")
    admin_token = _login(client, "admin@campusgo.edu", "Admin@123")

    # Student cannot create a bus
    r = client.post(
        "/api/buses",
        headers={"Authorization": f"Bearer {student_token}"},
        json={"bus_id": "BUS-99", "bus_number": "BUS-99"},
    )
    assert r.status_code == 403

    # Invalid login fails cleanly
    r_bad = client.post("/api/auth/login", json={"email": "arjun@campusgo.edu", "password": "wrong"})
    assert r_bad.status_code == 401

    # Admin can fetch /api/auth/me
    r_me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {admin_token}"})
    assert r_me.status_code == 200
    assert r_me.json()["user"]["role"] == "admin"


def test_student_registration(client: TestClient):
    r = client.post(
        "/api/auth/register",
        json={
            "name": "Test Student",
            "email": "test.student@campusgo.edu",
            "password": "Password123",
            "assigned_bus_id": "BUS-21",
        },
    )
    assert r.status_code == 201
    data = r.json()
    assert data["user"]["role"] == "student"
    assert data["user"]["assigned_bus_id"] == "BUS-21"


def test_bus_search_and_navigation(client: TestClient):
    token = _login(client, "arjun@campusgo.edu", "Student@123")
    headers = {"Authorization": f"Bearer {token}"}

    # Search BUS-21
    r = client.get("/api/buses?q=BUS-21", headers=headers)
    assert r.status_code == 200
    buses = r.json()["buses"]
    assert len(buses) == 1
    assert buses[0]["bus_id"] == "BUS-21"

    # Calculate walking route from Main Gate (12.8378, 80.1534) to BUS-21
    nav = client.post(
        "/api/navigation/route",
        headers=headers,
        json={"origin_lat": 12.8378, "origin_lng": 80.1534, "bus_id": "BUS-21"},
    )
    assert nav.status_code == 200
    nav_data = nav.json()
    assert nav_data["available"] is True
    assert nav_data["distance_meters"] > 100
    assert nav_data["estimated_minutes"] > 0
    assert len(nav_data["coordinates"]) >= 3
    assert len(nav_data["steps"]) >= 2

    # Check navigation history was recorded
    hist = client.get("/api/navigation/history", headers=headers)
    assert hist.status_code == 200
    assert len(hist.json()["history"]) >= 1


def test_gps_ingestion_security_and_live_mode(client: TestClient):
    # Missing API key rejected
    r_unauth = client.post(
        "/api/gps/location",
        json={"bus_id": "BUS-21", "device_id": "GPS-001", "latitude": 12.8410, "longitude": 80.1530},
    )
    assert r_unauth.status_code == 401

    # Wrong device_id for BUS-21 rejected
    r_wrong_dev = client.post(
        "/api/gps/location",
        headers={"X-Device-API-Key": "campusgo-dev-gps-device-key"},
        json={"bus_id": "BUS-21", "device_id": "GPS-999", "latitude": 12.8410, "longitude": 80.1530},
    )
    assert r_wrong_dev.status_code == 403

    # Out-of-region coordinates rejected
    r_oob = client.post(
        "/api/gps/location",
        headers={"X-Device-API-Key": "campusgo-dev-gps-device-key"},
        json={"bus_id": "BUS-21", "device_id": "GPS-001", "latitude": 40.7128, "longitude": -74.0060},
    )
    assert r_oob.status_code == 422

    # Valid hardware GPS ping accepted and marked as live_gps (not simulated)
    r_ok = client.post(
        "/api/gps/location",
        headers={"X-Device-API-Key": "campusgo-dev-gps-device-key"},
        json={"bus_id": "BUS-21", "device_id": "GPS-001", "latitude": 12.8415, "longitude": 80.1535},
    )
    assert r_ok.status_code == 202
    assert r_ok.json()["tracking_source"] == "live_gps"


def test_admin_crud_and_simulation_toggle(client: TestClient):
    admin_token = _login(client, "admin@campusgo.edu", "Admin@123")
    headers = {"Authorization": f"Bearer {admin_token}"}

    # Create bus
    r_create = client.post(
        "/api/buses",
        headers=headers,
        json={
            "bus_id": "BUS-88",
            "bus_number": "BUS-88",
            "route_id": "ROUTE-A",
            "driver_name": "Vikram",
            "gps_device_id": "GPS-088",
            "parking_zone": "Zone A - North Bus Bay",
        },
    )
    assert r_create.status_code == 201

    # Update bus
    r_upd = client.put("/api/buses/BUS-88", headers=headers, json={"driver_name": "Vikram R"})
    assert r_upd.status_code == 200
    assert r_upd.json()["bus"]["driver_name"] == "Vikram R"

    # Delete bus
    r_del = client.delete("/api/buses/BUS-88", headers=headers)
    assert r_del.status_code == 200

    # Simulation start & stop
    r_start = client.post("/api/gps/simulation/start", headers=headers)
    assert r_start.status_code == 200
    assert r_start.json()["simulation_running"] is True

    r_stop = client.post("/api/gps/simulation/stop", headers=headers)
    assert r_stop.status_code == 200
    assert r_stop.json()["simulation_running"] is False


def test_websocket_connection(client: TestClient):
    with client.websocket_connect("/ws/buses") as ws:
        # Trigger a live GPS update and verify WebSocket receives it
        r_ok = client.post(
            "/api/gps/location",
            headers={"X-Device-API-Key": "campusgo-dev-gps-device-key"},
            json={"bus_id": "BUS-07", "device_id": "GPS-002", "latitude": 12.8409, "longitude": 80.1559},
        )
        assert r_ok.status_code == 202
        msg = ws.receive_json()
        assert msg["bus_id"] == "BUS-07"
        assert msg["tracking_source"] == "live_gps"
