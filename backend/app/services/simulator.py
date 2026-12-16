import asyncio
import logging
from datetime import datetime, timezone
from typing import Dict, List, Optional

from app.core.config import settings
from app.core.database import get_db
from app.services.ws_manager import ws_manager

logger = logging.getLogger("campusgo.simulator")

# Predefined realistic CITAR Campus bus movement loops (DEMO SIMULATION ONLY)
SIMULATION_PATHS: Dict[str, List[List[float]]] = {
    "BUS-21": [
        [12.96901, 80.04214],
        [12.96951, 80.04214],
        [12.97057, 80.04210],
        [12.96951, 80.04214],
        [12.96901, 80.04214],
    ],
    "BUS-100": [
        [12.97205, 80.04290],
        [12.97205, 80.04309],
        [12.97205, 80.04328],
        [12.97205, 80.04309],
        [12.97205, 80.04290],
    ],
    "BUS-112": [
        [12.97190, 80.04290],
        [12.97190, 80.04312],
        [12.97194, 80.04328],
        [12.97190, 80.04290],
    ],
    "BUS-34": [
        [12.96881, 80.04309],
        [12.96881, 80.04324],
        [12.96881, 80.04297],
        [12.96881, 80.04309],
    ],
    "BUS-35": [
        [12.97114, 80.04396],
        [12.97099, 80.04396],
        [12.97083, 80.04396],
        [12.97102, 80.04396],
        [12.97114, 80.04396],
    ],
    "BUS-76": [
        [12.96881, 80.04331],
        [12.96881, 80.04347],
        [12.96881, 80.04358],
        [12.96881, 80.04331],
    ],
}


class GPSSimulator:
    """
    Demo GPS Simulation Engine.
    Strictly labels all emitted coordinates with tracking_source="demo_simulation"
    and is_simulated=True, never overwriting buses currently receiving live_gps updates.
    """

    def __init__(self) -> None:
        self.running: bool = False
        self._task: Optional[asyncio.Task] = None
        self._step_index: Dict[str, int] = {k: 0 for k in SIMULATION_PATHS}
        self.last_tick: Optional[datetime] = None

    async def start(self) -> None:
        if self.running:
            return
        self.running = True
        self._task = asyncio.create_task(self._run_loop())
        logger.info("DEMO GPS Simulation started.")

    async def stop(self) -> None:
        self.running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        logger.info("DEMO GPS Simulation stopped.")

    async def _run_loop(self) -> None:
        while self.running:
            try:
                await self._tick()
            except asyncio.CancelledError:
                break
            except Exception as exc:
                logger.warning("Simulator tick error: %s", exc)
            await asyncio.sleep(settings.SIMULATION_INTERVAL_SECONDS)

    async def _tick(self) -> None:
        db = get_db()
        now = datetime.now(timezone.utc)
        self.last_tick = now

        buses = await db.buses.find({"is_active": True}).to_list(length=100)
        for bus in buses:
            bus_id = bus["bus_id"]
            if bus.get("tracking_source") == "live_gps" and bus.get("last_updated"):
                last_upd = bus["last_updated"]
                if last_upd.tzinfo is None:
                    last_upd = last_upd.replace(tzinfo=timezone.utc)
                if (now - last_upd).total_seconds() < settings.GPS_ACTIVE_THRESHOLD_SECONDS:
                    continue

            path = SIMULATION_PATHS.get(bus_id)
            if not path:
                lat = bus.get("current_latitude")
                lng = bus.get("current_longitude")
                if lat is None or lng is None:
                    continue
                idx = self._step_index.get(bus_id, 0)
                offset = 0.00005 if idx % 2 == 0 else -0.00005
                new_lat, new_lng = lat + offset, lng + offset
                self._step_index[bus_id] = idx + 1
            else:
                idx = self._step_index.get(bus_id, 0) % len(path)
                new_lat, new_lng = path[idx]
                self._step_index[bus_id] = (idx + 1) % len(path)

            await db.buses.update_one(
                {"bus_id": bus_id},
                {
                    "$set": {
                        "current_latitude": new_lat,
                        "current_longitude": new_lng,
                        "last_updated": now,
                        "tracking_source": "demo_simulation",
                        "is_simulated": True,
                    }
                },
            )
            await db.bus_locations.insert_one(
                {
                    "bus_id": bus_id,
                    "device_id": bus.get("gps_device_id") or f"SIM-{bus_id}",
                    "latitude": new_lat,
                    "longitude": new_lng,
                    "timestamp": now,
                    "source": "demo_simulation",
                    "is_simulated": True,
                }
            )
            await ws_manager.broadcast_bus_update(
                {
                    "type": "bus_location_update",
                    "bus_id": bus_id,
                    "bus_number": bus.get("bus_number", bus_id),
                    "latitude": new_lat,
                    "longitude": new_lng,
                    "timestamp": now.isoformat(),
                    "tracking_source": "demo_simulation",
                    "is_simulated": True,
                    "tracking_status": "demo_simulation",
                }
            )


gps_simulator = GPSSimulator()
