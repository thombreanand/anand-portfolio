import os
import re
import sqlite3
import time
import asyncio
from collections import deque
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator
from dotenv import load_dotenv

from app import ai_service, email_service
from app.database import connect, initialize_database

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

RATE_LIMITS: dict[str, deque[float]] = {}


def clean_text(value: str) -> str:
    return value.strip()


def validate_email(value: str) -> str:
    email = value.strip()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise ValueError("Enter a valid email address.")
    return email


def enforce_rate_limit(
    request: Request,
    action: str,
    max_requests: int,
    window_seconds: int = 60,
) -> None:
    client_host = request.client.host if request.client else "unknown"
    bucket_key = f"{action}:{client_host}"
    now = time.monotonic()
    events = RATE_LIMITS.setdefault(bucket_key, deque())
    while events and now - events[0] >= window_seconds:
        events.popleft()
    if len(RATE_LIMITS) > 2048:
        stale_buckets = [
            key
            for key, timestamps in RATE_LIMITS.items()
            if not timestamps or now - timestamps[-1] >= window_seconds
        ]
        for key in stale_buckets:
            del RATE_LIMITS[key]
    if len(events) >= max_requests:
        retry_after = max(1, int(window_seconds - (now - events[0])))
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please wait a moment and try again.",
            headers={"Retry-After": str(retry_after)},
        )
    events.append(now)


class ReviewSubmission(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    message: str = Field(min_length=10, max_length=1500)
    rating: int = Field(ge=1, le=5)
    website: str = Field(default="", max_length=200)

    @field_validator("name", "message")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = clean_text(value)
        if not value:
            raise ValueError("This field cannot be blank.")
        return value


class SuggestionSubmission(BaseModel):
    name: str = Field(default="", max_length=80)
    email: str = Field(default="", max_length=254)
    message: str = Field(min_length=10, max_length=2000)
    website: str = Field(default="", max_length=200)

    @field_validator("name", "message")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return clean_text(value)

    @field_validator("email")
    @classmethod
    def validate_optional_email(cls, value: str) -> str:
        return validate_email(value) if value.strip() else ""


class ContactSubmission(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(max_length=254)
    message: str = Field(min_length=10, max_length=3000)
    website: str = Field(default="", max_length=200)

    @field_validator("name", "message")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = clean_text(value)
        if not value:
            raise ValueError("This field cannot be blank.")
        return value

    @field_validator("email")
    @classmethod
    def validate_contact_email(cls, value: str) -> str:
        return validate_email(value)


class AssistantQuestion(BaseModel):
    question: str = Field(min_length=2, max_length=1500)

    @field_validator("question")
    @classmethod
    def strip_question(cls, value: str) -> str:
        question = value.strip()
        if len(question) < 2:
            raise ValueError("Enter a question with at least two characters.")
        return question


def save_submission(
    table: str,
    columns: tuple[str, ...],
    values: tuple[object, ...],
) -> None:
    allowed_tables = {"reviews", "suggestions", "contact_messages"}
    if table not in allowed_tables:
        raise ValueError("Unsupported submission table.")
    column_names = ", ".join(columns)
    placeholders = ", ".join("?" for _ in values)
    with connect() as connection:
        connection.execute(
            f"INSERT INTO {table} ({column_names}) VALUES ({placeholders})",
            values,
        )


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_database()
    yield


app = FastAPI(
    title="Anand Thombre Portfolio API",
    version="0.2.0",
    lifespan=lifespan,
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGINS",
        os.getenv("FRONTEND_ORIGIN", "http://localhost:3000"),
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=[
        "Content-Type",
        "X-Audio-Consent",
        "X-Audio-Duration",
        "X-Practice-Mode",
    ],
)


@app.get("/api/health")
async def health_check():
    return {
        "status": "ok",
        "ai_configured": ai_service.is_configured(),
        "assistant_chat_available": True,
    }


@app.post("/api/assistant/chat")
async def chat_with_assistant(request: Request, submission: AssistantQuestion):
    enforce_rate_limit(request, "assistant", max_requests=10)
    try:
        answer = await ai_service.answer_portfolio_question(submission.question)
    except ai_service.AIServiceError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=error.message,
        ) from error
    return {"answer": answer}


@app.post("/api/coach/analyze")
async def analyze_coaching_audio(request: Request):
    if request.headers.get("X-Audio-Consent", "").lower() != "true":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Confirm audio-sharing consent before submitting this recording.",
        )

    content_type = request.headers.get("Content-Type", "").split(";", 1)[0].lower()
    supported_types = {
        "audio/aac",
        "audio/mp3",
        "audio/mpeg",
        "audio/mp4",
        "audio/ogg",
        "audio/wav",
        "audio/webm",
        "audio/x-wav",
    }
    if content_type not in supported_types:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Use a supported audio recording format.",
        )

    try:
        duration_seconds = int(request.headers.get("X-Audio-Duration", "0"))
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The recording duration is invalid.",
        ) from error
    if not 1 <= duration_seconds <= 300:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Recording duration must be between 1 and 300 seconds.",
        )

    practice_mode = request.headers.get("X-Practice-Mode", "general")
    allowed_modes = {
        "hr",
        "technical",
        "java",
        "full_stack",
        "self_introduction",
        "project_explanation",
        "general",
        "presentation",
        "random_topic",
        "workplace",
    }
    if practice_mode not in allowed_modes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Choose a valid speaking-practice style.",
        )

    enforce_rate_limit(request, "coach", max_requests=3)
    content_length = request.headers.get("Content-Length")
    if content_length:
        try:
            declared_size = int(content_length)
        except ValueError as error:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The recording size is invalid.",
            ) from error
        if declared_size > 20 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="The recording must be no larger than 20 MB.",
            )

    audio = await request.body()
    if not audio:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The recording is empty.",
        )
    if len(audio) > 20 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="The recording must be no larger than 20 MB.",
        )

    try:
        return await ai_service.analyze_speaking(
            audio,
            content_type,
            duration_seconds,
            practice_mode,
        )
    except ai_service.AIServiceError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=error.message,
        ) from error


@app.get("/api/reviews")
async def get_approved_reviews(limit: Annotated[int, Query(ge=1, le=50)] = 20):
    try:
        with connect() as connection:
            rows = connection.execute(
                """
                SELECT id, name, message, rating, created_at
                FROM reviews
                WHERE approved = 1
                ORDER BY created_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
    except sqlite3.Error as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Reviews are temporarily unavailable.",
        ) from error
    return [dict(row) for row in rows]


@app.post("/api/reviews", status_code=status.HTTP_201_CREATED)
async def submit_review(request: Request, submission: ReviewSubmission):
    enforce_rate_limit(request, "review", max_requests=5)
    if submission.website:
        return {"message": "Review submitted for moderation."}
    try:
        save_submission(
            "reviews",
            ("name", "message", "rating"),
            (submission.name, submission.message, submission.rating),
        )
    except sqlite3.Error as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not save your review. Please try again later.",
        ) from error
    return {"message": "Review submitted for moderation."}


@app.post("/api/suggestions", status_code=status.HTTP_201_CREATED)
async def submit_suggestion(request: Request, submission: SuggestionSubmission):
    enforce_rate_limit(request, "suggestion", max_requests=5)
    if submission.website:
        return {"message": "Suggestion received."}
    try:
        save_submission(
            "suggestions",
            ("name", "email", "message"),
            (submission.name, submission.email, submission.message),
        )
    except sqlite3.Error as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not save your suggestion. Please try again later.",
        ) from error
    return {"message": "Suggestion received."}


@app.post("/api/contact", status_code=status.HTTP_201_CREATED)
async def submit_contact_message(request: Request, submission: ContactSubmission):
    enforce_rate_limit(request, "contact", max_requests=5)
    if submission.website:
        return {"message": "Message received."}
    try:
        save_submission(
            "contact_messages",
            ("name", "email", "message"),
            (submission.name, submission.email, submission.message),
        )
    except sqlite3.Error as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not save your message. Please try again later.",
        ) from error
    try:
        await asyncio.to_thread(
            email_service.send_contact_email,
            submission.name,
            submission.email,
            submission.message,
        )
    except email_service.EmailDeliveryError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Your message was saved, but could not be emailed. {error}",
        ) from error
    return {"message": "Message received."}


