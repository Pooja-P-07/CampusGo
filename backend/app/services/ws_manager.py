import logging
from typing import Any, Dict, List, Set

from fastapi import WebSocket

logger = logging.getLogger("campusgo.ws")


class BusWebSocketManager:
    """Manages WebSocket subscriptions for all-bus feeds and individual-bus feeds."""

    def __init__(self) -> None:
        self.all_connections: Set[WebSocket] = set()
        self.bus_connections: Dict[str, Set[WebSocket]] = {}

    async def connect_all(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.all_connections.add(websocket)

    def disconnect_all(self, websocket: WebSocket) -> None:
        self.all_connections.discard(websocket)

    async def connect_bus(self, bus_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.bus_connections.setdefault(bus_id, set()).add(websocket)

    def disconnect_bus(self, bus_id: str, websocket: WebSocket) -> None:
        if bus_id in self.bus_connections:
            self.bus_connections[bus_id].discard(websocket)
            if not self.bus_connections[bus_id]:
                del self.bus_connections[bus_id]

    async def broadcast_bus_update(self, payload: Dict[str, Any]) -> None:
        """Broadcast a bus GPS update to both global subscribers and bus-specific subscribers."""
        bus_id = payload.get("bus_id")
        dead_all: List[WebSocket] = []
        for ws in list(self.all_connections):
            try:
                await ws.send_json(payload)
            except Exception:
                dead_all.append(ws)
        for ws in dead_all:
            self.disconnect_all(ws)

        if bus_id and bus_id in self.bus_connections:
            dead_bus: List[WebSocket] = []
            for ws in list(self.bus_connections[bus_id]):
                try:
                    await ws.send_json(payload)
                except Exception:
                    dead_bus.append(ws)
            for ws in dead_bus:
                self.disconnect_bus(bus_id, ws)


ws_manager = BusWebSocketManager()
