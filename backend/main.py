import os
import smtplib
import uuid
from email.message import EmailMessage
from pathlib import Path
from typing import List, Optional

import bcrypt
import jwt
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ai_helper import (
    evaluate_interview_answers,
    extract_cv_text,
    generate_interview_questions,
    parse_cv_with_ai,
    score_cv_against_job,
)
from models import Application, Base, EmailNotification, Job, SessionLocal, User, engine

SECRET_KEY = os.getenv("SECRET_KEY", "fyp-smart-hiring-secret-key")
ALGORITHM = "HS256"
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

app = FastAPI(title="Smart Hiring Mini Project (FYP)")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/login")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def check_pw(pw: str, hashed: str) -> bool:
    return bcrypt.checkpw(pw.encode(), hashed.encode())


def create_token(user: User) -> str:
    return jwt.encode({"sub": str(user.id), "role": user.role}, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user = db.query(User).filter(User.id == int(payload["sub"])).first()
        if not user:
            raise HTTPException(status_code=401, detail="Invalid user")
        return user
    except Exception:
        raise HTTPException(status_code=401, detail="Please login again")


# --- Seed simple demo accounts & jobs on first startup ---
def seed_data():
    db = SessionLocal()
    try:
        if db.query(User).count() > 0:
            return
        hr = User(name="Sarah (HR Manager)", email="hr@demo.com", password_hash=hash_pw("123456"), role="hr")
        cand = User(name="Ali Khan", email="candidate@demo.com", password_hash=hash_pw("123456"), role="candidate")
        db.add_all([hr, cand])
        db.commit()

        job1 = Job(
            title="Python & React Full-Stack Developer",
            department="Engineering",
            location="Remote",
            description="Build web applications using React, Tailwind CSS, FastAPI, and PostgreSQL.",
            required_skills=["Python", "FastAPI", "React", "PostgreSQL", "Tailwind CSS"],
            min_experience=1.0,
            education="BS Computer Science",
            status="open",
        )
        job2 = Job(
            title="Junior AI / ML Engineer",
            department="AI Team",
            location="Hybrid",
            description="Work on NLP, CV parsing, and LLM evaluation pipelines.",
            required_skills=["Python", "Machine Learning", "NLP", "LLM", "SQL"],
            min_experience=1.0,
            education="BS CS / AI",
            status="open",
        )
        db.add_all([job1, job2])
        db.commit()
    finally:
        db.close()


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    seed_data()


# --- Schemas ---
class RegisterIn(BaseModel):
    name: str
    email: str
    password: str
    role: str = "candidate"  # candidate | hr


class LoginIn(BaseModel):
    email: str
    password: str


class JobIn(BaseModel):
    title: str
    department: str = "Engineering"
    location: str = "Remote"
    description: str
    required_skills: List[str] = []
    min_experience: float = 1.0
    education: str = "Bachelor's Degree"
    status: str = "open"


class AnswerIn(BaseModel):
    question_id: int
    answer: str


class EmailIn(BaseModel):
    email_type: str  # interview_invite | selection | rejection
    custom_note: Optional[str] = ""


# --- Auth Routes ---
@app.post("/api/register")
def register(data: RegisterIn, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == data.email.lower()).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        name=data.name,
        email=data.email.lower(),
        password_hash=hash_pw(data.password),
        role=data.role if data.role in ("candidate", "hr") else "candidate",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {
        "token": create_token(user),
        "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role},
    }


@app.post("/api/login")
def login(data: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email.lower()).first()
    if not user or not check_pw(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return {
        "token": create_token(user),
        "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role},
    }


# --- Job Routes (HR creates/updates/deletes, Candidate views) ---
@app.get("/api/jobs")
def list_jobs(db: Session = Depends(get_db)):
    return db.query(Job).order_by(Job.id.desc()).all()


@app.post("/api/jobs")
def create_job(data: JobIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role != "hr":
        raise HTTPException(status_code=403, detail="HR access only")
    job = Job(**data.model_dump())
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


@app.put("/api/jobs/{job_id}")
def update_job(job_id: int, data: JobIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role != "hr":
        raise HTTPException(status_code=403, detail="HR access only")
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    for k, v in data.model_dump().items():
        setattr(job, k, v)
    db.commit()
    db.refresh(job)
    return job


@app.delete("/api/jobs/{job_id}")
def delete_job(job_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role != "hr":
        raise HTTPException(status_code=403, detail="HR access only")
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    db.delete(job)
    db.commit()
    return {"ok": True}


# --- Candidate CV Upload & Apply ---
@app.post("/api/apply/{job_id}")
async def apply_job(
    job_id: int,
    cv: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job or job.status != "open":
        raise HTTPException(status_code=400, detail="Job is not open")

    existing = db.query(Application).filter(Application.job_id == job_id, Application.candidate_id == user.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="You already applied for this job")

    content = await cv.read()
    filename = cv.filename or "resume.pdf"
    (UPLOAD_DIR / f"{uuid.uuid4().hex}_{filename}").write_bytes(content)

    # AI CV Parsing + Bias-Free Scoring
    raw_text = extract_cv_text(filename, content)
    parsed_cv = await parse_cv_with_ai(raw_text)
    scoring = score_cv_against_job(parsed_cv, job.required_skills or [], job.min_experience)

    app_row = Application(
        job_id=job.id,
        candidate_id=user.id,
        cv_filename=filename,
        parsed_cv=parsed_cv,
        cv_score=scoring["cv_score"],
        matched_skills=scoring["matched_skills"],
        status="Screened",
    )
    db.add(app_row)
    db.commit()
    db.refresh(app_row)
    return _format_app(app_row)


def _format_app(a: Application) -> dict:
    return {
        "id": a.id,
        "job_id": a.job_id,
        "job_title": a.job.title if a.job else "",
        "candidate_id": a.candidate_id,
        "candidate_name": a.candidate.name if a.candidate else "",
        "candidate_email": a.candidate.email if a.candidate else "",
        "cv_filename": a.cv_filename,
        "parsed_cv": a.parsed_cv,
        "cv_score": a.cv_score,
        "matched_skills": a.matched_skills,
        "status": a.status,
        "interview_questions": a.interview_questions or [],
        "interview_answers": a.interview_answers or [],
        "interview_score": a.interview_score,
        "interview_feedback": a.interview_feedback,
        "recommendation": a.recommendation,
        "emails": [
            {
                "id": e.id,
                "email_type": e.email_type,
                "subject": e.subject,
                "body": e.body,
                "sent_at": e.sent_at,
            }
            for e in a.emails
        ],
    }


@app.get("/api/applications")
def get_applications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role == "hr":
        apps = db.query(Application).order_by(Application.cv_score.desc()).all()
    else:
        apps = db.query(Application).filter(Application.candidate_id == user.id).order_by(Application.id.desc()).all()
    return [_format_app(a) for a in apps]


# --- AI Interview Window Endpoints ---
@app.post("/api/interview/{app_id}/start")
async def start_interview(app_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    app_row = db.query(Application).filter(Application.id == app_id).first()
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found")
    if not app_row.interview_questions:
        app_row.interview_questions = await generate_interview_questions(
            app_row.job.title, app_row.job.required_skills or []
        )
        app_row.interview_answers = []
        db.commit()
        db.refresh(app_row)
    return _format_app(app_row)


@app.post("/api/interview/{app_id}/answer")
async def submit_interview_answer(
    app_id: int, data: AnswerIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    app_row = db.query(Application).filter(Application.id == app_id).first()
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found")

    questions = app_row.interview_questions or []
    q_obj = next((q for q in questions if q["id"] == data.question_id), None)
    if not q_obj:
        raise HTTPException(status_code=400, detail="Invalid question ID")

    answers = list(app_row.interview_answers or [])
    answers = [a for a in answers if a["question_id"] != data.question_id]
    answers.append({"question_id": data.question_id, "question": q_obj["question"], "answer": data.answer})
    app_row.interview_answers = answers

    # Auto-evaluate once all questions are answered
    if len(answers) >= len(questions):
        result = await evaluate_interview_answers(app_row.job.title, answers)
        app_row.interview_score = result["score"]
        app_row.recommendation = result["recommendation"]
        app_row.interview_feedback = result["feedback"]
        app_row.status = "Interviewed"

    db.commit()
    db.refresh(app_row)
    return _format_app(app_row)


# --- Email Notification Endpoints ---
@app.post("/api/applications/{app_id}/email")
def send_email_notification(
    app_id: int, data: EmailIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    if user.role != "hr":
        raise HTTPException(status_code=403, detail="HR access only")
    app_row = db.query(Application).filter(Application.id == app_id).first()
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found")

    cand_name = app_row.candidate.name
    job_title = app_row.job.title
    note = f"\n\nHR Note: {data.custom_note}" if data.custom_note else ""

    if data.email_type == "interview_invite":
        subject = f"Interview Invitation: {job_title}"
        body = f"Hi {cand_name},\n\nYou are invited to attend your AI Interview for {job_title}. Please open the AI Interview Window in your Candidate Portal.{note}\n\nBest,\nHR Team"
        app_row.status = "Interview Invited"
    elif data.email_type == "selection":
        subject = f"Congratulations! Offer for {job_title}"
        body = f"Hi {cand_name},\n\nCongratulations! You have been selected for the {job_title} position based on your CV and AI interview performance.{note}\n\nBest,\nHR Team"
        app_row.status = "Selected"
    else:
        subject = f"Application Update: {job_title}"
        body = f"Hi {cand_name},\n\nThank you for applying to {job_title}. Unfortunately, we are moving forward with other candidates at this time.{note}\n\nBest,\nHR Team"
        app_row.status = "Rejected"

    # Optional real SMTP delivery if configured
    smtp_host = os.getenv("SMTP_HOST", "")
    smtp_user = os.getenv("SMTP_USER", "")
    if smtp_host and smtp_user:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = smtp_user
            msg["To"] = app_row.candidate.email
            msg.set_content(body)
            with smtplib.SMTP(smtp_host, int(os.getenv("SMTP_PORT", "587")), timeout=10) as s:
                s.starttls()
                s.login(smtp_user, os.getenv("SMTP_PASSWORD", ""))
                s.send_message(msg)
        except Exception:
            pass

    log = EmailNotification(
        application_id=app_row.id,
        recipient_email=app_row.candidate.email,
        email_type=data.email_type,
        subject=subject,
        body=body,
    )
    db.add(log)
    db.commit()
    return {"message": "Email notification sent", "subject": subject, "body": body}


@app.get("/api/emails")
def list_all_emails(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role == "hr":
        rows = db.query(EmailNotification).order_by(EmailNotification.id.desc()).all()
    else:
        rows = (
            db.query(EmailNotification)
            .join(Application)
            .filter(Application.candidate_id == user.id)
            .order_by(EmailNotification.id.desc())
            .all()
        )
    return rows
