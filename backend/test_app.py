import io
import os
from pathlib import Path
from docx import Document
from fastapi.testclient import TestClient

TEST_DB = Path(__file__).parent / "test_mini.db"
if TEST_DB.exists():
    TEST_DB.unlink()
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB}"

from main import app  # noqa: E402
from models import engine  # noqa: E402


def make_cv_bytes():
    doc = Document()
    doc.add_paragraph("3 years experience in Python, FastAPI, React, PostgreSQL, Tailwind CSS.")
    doc.add_paragraph("BS in Computer Science")
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_full_mini_fyp_flow():
    with TestClient(app) as client:
        # HR login (seeded)
        hr_res = client.post("/api/login", json={"email": "hr@demo.com", "password": "123456"})
        assert hr_res.status_code == 200
        hr_hdr = {"Authorization": f"Bearer {hr_res.json()['token']}"}

        # HR creates & updates a job
        job_res = client.post(
            "/api/jobs",
            headers=hr_hdr,
            json={
                "title": "FYP Backend Intern",
                "department": "Engineering",
                "location": "Remote",
                "description": "Build FastAPI and PostgreSQL services.",
                "required_skills": ["Python", "FastAPI", "PostgreSQL"],
                "min_experience": 1.0,
            },
        )
        assert job_res.status_code == 200
        job_id = job_res.json()["id"]

        upd = client.put(
            f"/api/jobs/{job_id}",
            headers=hr_hdr,
            json={
                "title": "Junior FastAPI Developer",
                "department": "Engineering",
                "location": "Remote",
                "description": "Updated description for FastAPI + React role.",
                "required_skills": ["Python", "FastAPI", "React", "PostgreSQL"],
                "min_experience": 1.0,
                "status": "open",
            },
        )
        assert upd.status_code == 200
        assert upd.json()["title"] == "Junior FastAPI Developer"

        # Candidate login & upload CV
        cand_res = client.post("/api/login", json={"email": "candidate@demo.com", "password": "123456"})
        assert cand_res.status_code == 200
        cand_hdr = {"Authorization": f"Bearer {cand_res.json()['token']}"}

        apply_res = client.post(
            f"/api/apply/{job_id}",
            headers=cand_hdr,
            files={"cv": ("ali_cv.docx", make_cv_bytes(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        )
        assert apply_res.status_code == 200
        app_id = apply_res.json()["id"]
        assert apply_res.json()["cv_score"] >= 80.0

        # HR sends email notification
        em_res = client.post(
            f"/api/applications/{app_id}/email",
            headers=hr_hdr,
            json={"email_type": "interview_invite", "custom_note": "Good luck!"},
        )
        assert em_res.status_code == 200

        # Candidate opens AI Interview Window and answers all 4 questions
        start_res = client.post(f"/api/interview/{app_id}/start", headers=cand_hdr)
        assert start_res.status_code == 200
        questions = start_res.json()["interview_questions"]
        assert len(questions) == 4

        for q in questions:
            ans_res = client.post(
                f"/api/interview/{app_id}/answer",
                headers=cand_hdr,
                json={
                    "question_id": q["id"],
                    "answer": "I built FastAPI APIs connected to PostgreSQL and React frontend with clean error handling and testing.",
                },
            )
            assert ans_res.status_code == 200

        final_data = ans_res.json()
        assert final_data["status"] == "Interviewed"
        assert final_data["interview_score"] >= 60.0
        assert final_data["recommendation"] in ("Hire", "Maybe Hire", "Reject")

    engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()
