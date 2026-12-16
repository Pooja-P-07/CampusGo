import logging
from typing import Any, Optional

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from mongomock_motor import AsyncMongoMockClient

from app.core.config import settings

logger = logging.getLogger("campusgo.database")


class DatabaseManager:
    """Manages MongoDB connectivity with optional in-memory fallback for local development/tests."""

    def __init__(self) -> None:
        self.client: Optional[Any] = None
        self.db: Optional[AsyncIOMotorDatabase] = None
        self.is_in_memory: bool = False

    async def connect(self) -> None:
        mode = settings.DB_MODE.lower().strip()
        if mode == "true":
            logger.info("DB_MODE=true: Using in-memory MongoDB (mongomock-motor).")
            self.client = AsyncMongoMockClient()
            self.db = self.client[settings.MONGODB_DB_NAME]
            self.is_in_memory = True
            await self._ensure_indexes()
            return

        try:
            client = AsyncIOMotorClient(
                settings.MONGODB_URI,
                serverSelectionTimeoutMS=2500,
            )
            await client.admin.command("ping")
            self.client = client
            self.db = client[settings.MONGODB_DB_NAME]
            self.is_in_memory = False
            logger.info("Connected to MongoDB at %s (db=%s)", settings.MONGODB_URI, settings.MONGODB_DB_NAME)
        except Exception as exc:
            if mode == "false":
                logger.error("Failed to connect to MongoDB and DB_MODE=false: %s", exc)
                raise
            logger.warning(
                "MongoDB unreachable (%s). Falling back to in-memory mongomock-motor for local/demo use.",
                exc,
            )
            self.client = AsyncMongoMockClient()
            self.db = self.client[settings.MONGODB_DB_NAME]
            self.is_in_memory = True

        await self._ensure_indexes()

    async def disconnect(self) -> None:
        if self.client is not None and not self.is_in_memory:
            self.client.close()
        self.client = None
        self.db = None

    async def _ensure_indexes(self) -> None:
        if self.db is None:
            return
        try:
            await self.db.users.create_index("email", unique=True)
            await self.db.users.create_index("id", unique=True)
            await self.db.buses.create_index("bus_id", unique=True)
            await self.db.buses.create_index("bus_number", unique=True)
            await self.db.routes.create_index("route_id", unique=True)
            await self.db.route_stops.create_index("route_id")
            await self.db.gps_devices.create_index("device_id", unique=True)
            await self.db.bus_locations.create_index([("bus_id", 1), ("timestamp", -1)])
            await self.db.campus_landmarks.create_index("id", unique=True)
            await self.db.parking_zones.create_index("id", unique=True)
            await self.db.navigation_history.create_index([("user_id", 1), ("created_at", -1)])
        except Exception as exc:
            logger.warning("Index creation warning: %s", exc)


db_manager = DatabaseManager()


def get_db() -> Any:
    """Return the active database handle."""
    if db_manager.db is None:
        raise RuntimeError("Database is not initialized.")
    return db_manager.db
