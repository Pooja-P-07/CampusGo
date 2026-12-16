import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import db_manager, get_db
from app.routers import auth, buses, campus, gps, navigation, routes, students, ws
from app.services.seed import seed_database
from app.services.simulator import gps_simulator

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("campusgo")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db_manager.connect()
    db = get_db()
    if settings.SEED_DEMO_DATA:
        await seed_database(db)
        logger.info("Demo seed check completed.")
    if settings.AUTO_START_SIMULATION:
        await gps_simulator.start()
    yield
    await gps_simulator.stop()
    await db_manager.disconnect()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="CampusGo – Smart Campus Bus Locator & Navigation System API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(buses.router)
app.include_router(routes.router)
app.include_router(students.router)
app.include_router(gps.router)
app.include_router(campus.router)
app.include_router(navigation.router)
app.include_router(ws.router)


@app.get("/api/health")
async def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "db_mode": "in_memory" if db_manager.is_in_memory else "mongodb",
        "simulation_running": gps_simulator.running,
    }
