from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.services.ws_manager import ws_manager

router = APIRouter(tags=["WebSockets"])


@router.websocket("/ws/buses")
async def websocket_all_buses(websocket: WebSocket):
    """Stream real-time GPS location updates for all buses."""
    await ws_manager.connect_all(websocket)
    try:
        while True:
            # Keep connection alive; ignore client pings/messages
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect_all(websocket)
    except Exception:
        ws_manager.disconnect_all(websocket)


@router.websocket("/ws/buses/{bus_id}")
async def websocket_single_bus(websocket: WebSocket, bus_id: str):
    """Stream real-time GPS location updates for a specific bus."""
    await ws_manager.connect_bus(bus_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect_bus(bus_id, websocket)
    except Exception:
        ws_manager.disconnect_bus(bus_id, websocket)
