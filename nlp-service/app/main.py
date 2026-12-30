from datetime import date, timedelta
import re
from typing import Any

from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="Auditor Management NLP Service", version="1.0.0")


class Person(BaseModel):
    id: str
    name: str


class AssignmentRequest(BaseModel):
    text: str = Field(min_length=5, max_length=2000)
    auditors: list[Person] = Field(default_factory=list)


class ChatRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1000)


def normalize(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def parse_date(text: str) -> str | None:
    today = date.today()
    lowered = text.lower()
    if re.search(r"\bday after tomorrow\b", lowered):
        return (today + timedelta(days=2)).isoformat()
    if re.search(r"\btomorrow\b", lowered):
        return (today + timedelta(days=1)).isoformat()
    if re.search(r"\btoday\b", lowered):
        return today.isoformat()

    match = re.search(r"\b(\d{4}-\d{2}-\d{2})\b", lowered)
    if match:
        try:
            return date.fromisoformat(match.group(1)).isoformat()
        except ValueError:
            return None

    match = re.search(r"\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b", lowered)
    if not match:
        return None
    first, second, year = map(int, match.groups())
    month, day = (second, first) if first > 12 else (first, second)
    try:
        return date(year, month, day).isoformat()
    except ValueError:
        return None


def parse_time(text: str) -> str | None:
    match = re.search(r"\b(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b", text, re.I)
    if match:
        hour = int(match.group(1))
        minute = int(match.group(2) or 0)
        meridiem = match.group(3).lower()
        if not 1 <= hour <= 12 or minute > 59:
            return None
        hour = hour % 12 + (12 if meridiem == "pm" else 0)
        return f"{hour:02d}:{minute:02d}"

    match = re.search(r"\b(?:at\s*)?([01]?\d|2[0-3]):([0-5]\d)\b", text)
    if match:
        return f"{int(match.group(1)):02d}:{match.group(2)}"
    return None


def find_auditor(text: str, auditors: list[Person]) -> Person | None:
    for auditor in sorted(auditors, key=lambda item: len(item.name), reverse=True):
        name_parts = auditor.name.split()
        if not name_parts:
            continue
        pattern = r"(?<![A-Za-z0-9-])" + r"[\s-]+".join(map(re.escape, name_parts)) + r"(?![A-Za-z0-9-])"
        if re.search(pattern, text, re.I):
            return auditor
    return None


def extract_assignment(req: AssignmentRequest) -> dict[str, Any]:
    text = req.text.strip()
    matched_auditor = find_auditor(text, req.auditors)

    match = re.search(
        r"\b(?:to|at|in)\s+(.+?)(?=\s+(?:today|tomorrow|day\s+after\s+tomorrow|on\s+\d|at\s+\d|for\s+(?:a\s+)?(?:store|shop|branch|audit))\b|[,.]|$)",
        text,
        re.I,
    )
    location = match.group(1).strip(" ,.-") if match else ""
    words = location.split()
    brand = words[0] if words else ""
    task_type = "Store Auditing"
    if re.search(r"\b(inventory|stock)\b", text, re.I):
        task_type = "Inventory Audit"
    elif re.search(r"\b(visit|inspection)\b", text, re.I):
        task_type = "Store Visit"

    assignment_date = parse_date(text)
    assignment_time = parse_time(text)
    return {
        "auditor": (
            {"id": matched_auditor.id, "name": matched_auditor.name}
            if matched_auditor
            else None
        ),
        "brand": brand,
        "location": location,
        "date": assignment_date,
        "time": assignment_time,
        "taskType": task_type,
        "confidence": {
            "auditor": 0.98 if matched_auditor else 0.0,
            "location": 0.55 if location else 0.0,
            "date": 0.95 if assignment_date else 0.0,
            "time": 0.95 if assignment_time else 0.0,
        },
        "needsReview": not bool(matched_auditor and location and assignment_date and assignment_time),
    }


def classify_question(question: str) -> dict[str, Any]:
    normalized = normalize(question)
    if "history" in normalized or "past assignment" in normalized:
        intent = "auditor_history"
    elif any(term in normalized for term in ("pending", "incomplete", "not completed")):
        intent = "pending_assignments"
    elif any(term in normalized for term in ("completed", "finished", "done", "complete")):
        intent = "completed_assignments"
    elif "tomorrow" in normalized or "next day" in normalized:
        intent = "tomorrow_assignments"
    elif "today" in normalized and "how many auditors" in normalized:
        intent = "today_auditors"
    elif "today" in normalized or "assigned today" in normalized:
        intent = "today_assignments"
    elif "assignment" in normalized:
        intent = "all_assignments"
    else:
        intent = "help"

    name_match = (
        re.search(r"\b(?:for|of|show)\s+(.+?)\s+(?:assignment|history|work)\b", question, re.I)
        if intent == "auditor_history"
        else None
    )
    auditor_name = name_match.group(1).strip() if name_match else None
    if auditor_name:
        auditor_name = re.sub(r"['’]s$", "", auditor_name, flags=re.I).strip()

    return {"intent": intent, "auditorName": auditor_name}


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}


@app.post("/extract-assignment")
def extract_assignment_route(req: AssignmentRequest) -> dict[str, Any]:
    return extract_assignment(req)


@app.post("/classify-question")
def classify_question_route(req: ChatRequest) -> dict[str, Any]:
    return classify_question(req.question)
