import base64
import json
import os
import re
from typing import Any
from urllib.parse import quote

import httpx
from pydantic import BaseModel, Field, ValidationError

GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models"
DEFAULT_MODEL = "gemini-2.0-flash"

PORTFOLIO_FACTS = """
Name: Anand Thombre.
Education: Bachelor of Engineering in Information Technology, 2022-2025,
CGPA 8.62, at Pune Vidyarthi Griha's College of Engineering & S. S. Dhamankar
Institute of Management, Nashik.
Skills: Java, C, C++, Python, Core Java, Advanced Java, JDBC, Servlets, JSP,
Spring, Spring Boot, HTML, CSS, JavaScript, Bootstrap, React, Oracle SQL,
PL/SQL, Visual Studio Code, Eclipse, Git, GitHub, data structures and algorithms,
object-oriented programming, and DBMS.
Projects listed: Employee Leave Management System, Weather Forecast, and Bank
Account Management Dashboard. The portfolio links to their GitHub repositories
but does not document detailed implementation features.
Experience: Web Development Intern at Slash Mark (January-April 2024) and an
internship program with AICTE and _VOIS (February-March 2024).
Certificates: Google Cybersecurity (Coursera), Campus to Technical Career
Program (TNS India Foundation), Java Full Stack (Naresh i Technologies), and
LiDAR Data Processing (ISRO).
Contact: thombreanand101@gmail.com, phone +91 9356996421.
"""

SCORE_NAMES = (
    "pronunciation",
    "clarity",
    "fluency",
    "grammar",
    "vocabulary",
    "answer_structure",
    "speaking_pace",
)


class AIServiceError(Exception):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class Correction(BaseModel):
    original: str
    improved: str
    explanation: str


class CoachFeedback(BaseModel):
    overall_feedback: str
    scores: dict[str, int | None]
    strengths: list[str]
    improvements: list[str]
    corrections: list[Correction]
    suggested_exercises: list[str]
    next_practice: str


class CoachModelResponse(BaseModel):
    transcript: str
    feedback: CoachFeedback


def is_configured() -> bool:
    return bool(os.getenv("GEMINI_API_KEY   ", "").strip())


def _model_name() -> str:
    model = os.getenv("GEMINI_MODEL", DEFAULT_MODEL).strip()
    if not re.fullmatch(r"[A-Za-z0-9._-]{1,100}", model):
        raise AIServiceError("GEMINI_MODEL contains an invalid model name.", 500)
    return model


async def _generate_content(
    contents: list[dict[str, Any]],
    system_instruction: str,
    *,
    response_mime_type: str | None = None,
) -> str:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise AIServiceError(
            "AI features are not configured. Add GEMINI_API_KEY to the backend environment.",
            503,
        )

    url = f"{GEMINI_ENDPOINT}/{quote(_model_name(), safe='')}:generateContent"
    generation_config: dict[str, Any] = {"temperature": 0.4, "maxOutputTokens": 2048}
    if response_mime_type:
        generation_config["responseMimeType"] = response_mime_type
    request_body = {
        "systemInstruction": {"parts": [{"text": system_instruction}]},
        "contents": contents,
        "generationConfig": generation_config,
    }

    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(60.0, connect=10.0)
        ) as client:
            response = await client.post(
                url,
                headers={"x-goog-api-key": api_key},
                json=request_body,
            )
    except httpx.RequestError as error:
        raise AIServiceError("Could not connect to Google Gemini.") from error

    if response.status_code >= 400:
        if response.status_code == 429:
            raise AIServiceError("The AI provider is busy. Please try again shortly.", 503)
        if response.status_code in (400, 401, 403):
            raise AIServiceError(
                "The Gemini API key is invalid, expired, revoked, or not authorized "
                "for this API. Replace GEMINI_API_KEY and restart the backend.",
                503,
            )
        if response.status_code == 404:
            raise AIServiceError(
                "The configured GEMINI_MODEL is unavailable. Check the model name "
                "in backend/.env and restart the backend.",
                503,
            )
        raise AIServiceError("The AI provider could not complete this request.", 502)

    try:
        payload = response.json()
    except ValueError as error:
        raise AIServiceError("The AI provider returned an invalid response.") from error

    try:
        text = payload["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError, TypeError) as error:
        raise AIServiceError("The AI provider returned no usable answer.") from error
    if not isinstance(text, str) or not text.strip():
        raise AIServiceError("The AI provider returned no usable answer.")
    return text.strip()


async def answer_portfolio_question(question: str) -> str:
    return await _generate_content(
        [{"role": "user", "parts": [{"text": question}]}],
        "You are a helpful general-purpose assistant. Answer the user's question "
        "directly and accurately, including general-knowledge questions on any topic. "
        "When asked about Anand Thombre or this portfolio, use only the portfolio "
        "facts below. If a portfolio detail is not listed, say you do not have that "
        "information; never invent experience or project features. Do not redirect "
        "general questions back to the portfolio. Keep responses concise.\n\n"
        f"PORTFOLIO FACTS:\n{PORTFOLIO_FACTS}",
    )


async def analyze_speaking(
    audio: bytes,
    mime_type: str,
    duration_seconds: int,
    practice_mode: str,
) -> dict[str, Any]:
    encoded_audio = base64.b64encode(audio).decode("ascii")
    response_text = await _generate_content(
        [
            {
                "role": "user",
                "parts": [
                    {
                        "inlineData": {
                            "mimeType": mime_type,
                            "data": encoded_audio,
                        }
                    },
                    {
                        "text": (
                            "Transcribe this speaking-practice recording and return "
                            "a JSON object with fields transcript and feedback. "
                            "feedback must contain overall_feedback, scores "
                            "(pronunciation, clarity, fluency, grammar, vocabulary, "
                            "answer_structure, speaking_pace; each score is 1-10 or "
                            "null), strengths (string array), improvements (string "
                            "array), corrections (array of original, improved, "
                            "explanation objects), suggested_exercises (string array), "
                            "and next_practice. Be encouraging and specific. Do not "
                            "claim pronunciation was assessed if the audio is unclear. "
                            f"Practice style: {practice_mode}."
                        )
                    },
                ],
            }
        ],
        "Analyze only the submitted speaking-practice recording. Provide a faithful "
        "transcript; do not add words the speaker did not say. Give constructive "
        "language feedback and never infer personal attributes.",
        response_mime_type="application/json",
    )

    try:
        parsed = json.loads(response_text)
        result = CoachModelResponse.model_validate(parsed)
    except (json.JSONDecodeError, ValidationError) as error:
        raise AIServiceError("The AI provider returned an invalid coaching report.") from error

    feedback = result.feedback.model_dump()
    scores = feedback["scores"]
    for score_name in SCORE_NAMES:
        score = scores.get(score_name)
        if score_name not in scores:
            scores[score_name] = None
        if score is not None and not 1 <= score <= 10:
            scores[score_name] = None

    words = re.findall(r"\b[\w'-]+\b", result.transcript)
    filler_pattern = re.compile(
        r"\b(?:um+|uh+|erm+|like|you know|i mean|basically|actually)\b",
        re.IGNORECASE,
    )
    filler_count = sum(1 for _ in filler_pattern.finditer(result.transcript))
    return {
        "practice_mode": practice_mode,
        "transcript": result.transcript,
        "duration_seconds": duration_seconds,
        "word_count": len(words),
        "words_per_minute": round(len(words) * 60 / duration_seconds),
        "filler_word_count": filler_count,
        "feedback": feedback,
    }
