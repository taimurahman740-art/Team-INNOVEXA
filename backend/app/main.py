import os
from contextlib import asynccontextmanager
from sqlalchemy import inspect, text
from sqlalchemy.exc import SQLAlchemyError
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from .database import Base, engine
from . import models
from .routes import router
from .account_routes import router as account_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with engine.begin() as connection:
        columns = {column["name"] for column in inspect(engine).get_columns("issues")}
        if "tracking_code" not in columns:
            connection.execute(text("ALTER TABLE issues ADD COLUMN tracking_code VARCHAR(32)"))
        rows = connection.execute(text("SELECT id FROM issues WHERE tracking_code IS NULL")).scalars().all()
        for issue_id in rows:
            connection.execute(
                text("UPDATE issues SET tracking_code = :code WHERE id = :issue_id"),
                {"code": models.generate_tracking_code(), "issue_id": issue_id},
            )
        connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_issues_tracking_code ON issues (tracking_code)"))
        if "assigned_staff_id" not in columns:
            connection.execute(text("ALTER TABLE issues ADD COLUMN assigned_staff_id INTEGER"))
        connection.execute(text("CREATE INDEX IF NOT EXISTS ix_issues_assigned_staff_id ON issues (assigned_staff_id)"))
        for name, definition in [("image_data","TEXT"),("classification_confidence","FLOAT"),("risk_score","INTEGER NOT NULL DEFAULT 0"),("risk_level","VARCHAR(20) NOT NULL DEFAULT 'Low'"),("risk_reasons","JSON NOT NULL DEFAULT '[]'"),("building","VARCHAR(80)"),("ai_analysis","JSON"),("equipment","VARCHAR(80)"),("resolution_note","TEXT"),("is_hidden","BOOLEAN NOT NULL DEFAULT FALSE"),("resolution_image","TEXT")]:
            if name not in columns:
                connection.execute(text(f"ALTER TABLE issues ADD COLUMN {name} {definition}"))
    # Default response targets (feature 2): inserted only when a priority has none.
    from .database import SessionLocal
    from .escalation import ensure_default_targets
    with SessionLocal() as db:
        ensure_default_targets(db)
    # Train the small priority model once at startup so the first report is not slowed down.
    from .priority_model import get_model, retrain
    try:
        with SessionLocal() as db:
            retrain(db)  # sample data + staff-confirmed reports + resolution history
    except Exception:
        get_model()  # database not ready: train on the sample data only
    yield

app = FastAPI(title="INNOVEXA Smart Campus API", version="0.4.0", lifespan=lifespan)
origins = [x.strip() for x in os.getenv("FRONTEND_ORIGINS", "*").split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False, allow_methods=["GET","POST","PATCH","DELETE","OPTIONS"], allow_headers=["Content-Type","Authorization"])
app.include_router(router)
app.include_router(account_router)

@app.get("/")
def root():
    return {"message":"INNOVEXA Smart Campus API","docs":"/docs"}

@app.get("/health")
def health():
    """Is the server up? Answers without touching the database.

    Uptime monitors and Render's own health check call this often. A database query here
    kept the free Neon database awake around the clock and used up its monthly compute
    hours, which then took the database (and the app) offline. Use /health/db to check the
    database connection itself.
    """
    return {"status": "ok"}


@app.get("/health/db")
def health_db():
    """Can the server reach the database? Runs one small query (wakes Neon if it is asleep)."""
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    return {"status":"ok","database":"connected"}
