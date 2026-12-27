import os
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text, create_engine
from sqlalchemy.orm import DeclarativeBase, relationship, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./hiring_mini.db")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def utc_now():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="candidate")  # candidate | hr
    created_at = Column(DateTime(timezone=True), default=utc_now)


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    department = Column(String(100), default="Engineering")
    location = Column(String(100), default="Remote")
    description = Column(Text, nullable=False)
    required_skills = Column(JSON, default=list)
    min_experience = Column(Float, default=1.0)
    education = Column(String(150), default="Bachelor's Degree")
    status = Column(String(20), default="open")  # open | closed
    created_at = Column(DateTime(timezone=True), default=utc_now)

    applications = relationship("Application", back_populates="job", cascade="all, delete-orphan")


class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=False)
    candidate_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    cv_filename = Column(String(255), nullable=False)
    parsed_cv = Column(JSON, default=dict)          # extracted skills, education, experience
    cv_score = Column(Float, default=0.0)           # 0 - 100 match score
    matched_skills = Column(JSON, default=list)
    status = Column(String(40), default="Screened") # Screened | Interview Invited | Interviewed | Selected | Rejected

    # AI Interview fields
    interview_questions = Column(JSON, default=list)
    interview_answers = Column(JSON, default=list)
    interview_score = Column(Float, nullable=True)
    interview_feedback = Column(Text, nullable=True)
    recommendation = Column(String(30), nullable=True)  # Hire | Maybe Hire | Reject
    created_at = Column(DateTime(timezone=True), default=utc_now)

    job = relationship("Job", back_populates="applications")
    candidate = relationship("User")
    emails = relationship("EmailNotification", back_populates="application", cascade="all, delete-orphan")


class EmailNotification(Base):
    __tablename__ = "email_notifications"

    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(Integer, ForeignKey("applications.id"), nullable=False)
    recipient_email = Column(String(150), nullable=False)
    email_type = Column(String(40), nullable=False)  # interview_invite | selection | rejection
    subject = Column(String(255), nullable=False)
    body = Column(Text, nullable=False)
    sent_at = Column(DateTime(timezone=True), default=utc_now)

    application = relationship("Application", back_populates="emails")
