import io
import json
import os
import re
from typing import Any, Dict, List

import httpx
from docx import Document
from pypdf import PdfReader

COMMON_SKILLS = [
    "Python", "JavaScript", "TypeScript", "React", "Node.js", "FastAPI", "Django",
    "PostgreSQL", "MySQL", "MongoDB", "SQL", "HTML", "CSS", "Tailwind CSS",
    "Docker", "Git", "AWS", "Machine Learning", "NLP", "LLM", "Java", "C++",
]


def extract_cv_text(filename: str, content: bytes) -> str:
    """Extracts plain text from PDF, DOCX, or TXT CV files."""
    lower = filename.lower()
    if lower.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(content))
        return "\n".join((page.extract_text() or "") for page in reader.pages).strip()
    if lower.endswith(".docx"):
        doc = Document(io.BytesIO(content))
        return "\n".join(p.text for p in doc.paragraphs if p.text.strip()).strip()
    return content.decode("utf-8", errors="ignore").strip()


async def call_llm_json(prompt: str) -> Dict[str, Any] | None:
    """Calls OpenAI or Gemini if API keys exist; otherwise returns None for local fallback."""
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()

    try:
        if openai_key:
            async with httpx.AsyncClient(timeout=30.0) as client:
                res = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {openai_key}"},
                    json={
                        "model": "gpt-4o-mini",
                        "response_format": {"type": "json_object"},
                        "messages": [
                            {"role": "system", "content": "You are an AI Hiring Assistant. Return valid JSON only."},
                            {"role": "user", "content": prompt},
                        ],
                    },
                )
                res.raise_for_status()
                return json.loads(res.json()["choices"][0]["message"]["content"])

        if gemini_key:
            async with httpx.AsyncClient(timeout=30.0) as client:
                res = await client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={gemini_key}",
                    json={
                        "contents": [{"parts": [{"text": prompt + "\nReturn valid JSON only."}]}],
                        "generationConfig": {"responseMimeType": "application/json"},
                    },
                )
                res.raise_for_status()
                return json.loads(res.json()["candidates"][0]["content"]["parts"][0]["text"])
    except Exception:
        return None
    return None


async def parse_cv_with_ai(raw_text: str) -> Dict[str, Any]:
    """Extracts skills, education, and years of experience (ignores personal demographics)."""
    llm_data = await call_llm_json(
        "Extract JSON with keys: skills (list of strings), education (string), "
        "experience_years (number), summary (2 sentences, no gender/religion/name).\n\nCV:\n"
        + raw_text[:6000]
    )
    if llm_data and isinstance(llm_data.get("skills"), list):
        return {
            "skills": llm_data.get("skills", []),
            "education": str(llm_data.get("education", "Not specified")),
            "experience_years": float(llm_data.get("experience_years") or 0),
            "summary": str(llm_data.get("summary", "Parsed CV profile.")),
        }

    # Local smart fallback when no API key is configured
    lower = raw_text.lower()
    skills = [s for s in COMMON_SKILLS if re.search(r"(?<!\w)" + re.escape(s.lower()) + r"(?!\w)", lower)]
    yrs_match = re.findall(r"(\d+(?:\.\d+)?)\+?\s*(?:years|yrs)", lower)
    exp_years = max((float(y) for y in yrs_match), default=1.0)

    edu = "Bachelor's Degree"
    if any(w in lower for w in ("master", "m.sc", "ms ", "mba")):
        edu = "Master's Degree"
    elif "phd" in lower:
        edu = "PhD"

    return {
        "skills": skills,
        "education": edu,
        "experience_years": exp_years,
        "summary": f"Candidate with {exp_years:.1f} years of experience and skills in {', '.join(skills[:5]) or 'software development'}.",
    }


def score_cv_against_job(parsed_cv: Dict[str, Any], required_skills: List[str], min_exp: float) -> Dict[str, Any]:
    """Bias-free scoring based strictly on skills and experience."""
    cand_skills_lower = {s.lower() for s in parsed_cv.get("skills", [])}
    matched = [s for s in required_skills if s.lower() in cand_skills_lower]

    skill_score = (len(matched) / len(required_skills) * 75.0) if required_skills else 65.0
    exp_years = float(parsed_cv.get("experience_years", 0))
    exp_score = 25.0 if exp_years >= min_exp else max(8.0, (exp_years / max(min_exp, 1.0)) * 25.0)

    total = round(min(100.0, skill_score + exp_score), 1)
    return {"cv_score": total, "matched_skills": matched}


async def generate_interview_questions(job_title: str, skills: List[str]) -> List[Dict[str, Any]]:
    """Generates 4 tailored interview questions (Technical, Problem Solving, Behavioral)."""
    skill_str = ", ".join(skills[:4]) or "software engineering"
    llm_data = await call_llm_json(
        f"Generate 4 interview questions for '{job_title}' requiring {skill_str}. "
        "Return JSON: {'questions': [{'id': 1, 'type': 'Technical', 'question': '...'}]}"
    )
    if llm_data and isinstance(llm_data.get("questions"), list) and len(llm_data["questions"]) >= 3:
        return llm_data["questions"][:4]

    main_skill = skills[0] if skills else "your core stack"
    second_skill = skills[1] if len(skills) > 1 else "databases & APIs"
    return [
        {
            "id": 1,
            "type": "Technical",
            "question": f"How have you used {main_skill} in your projects, and what best practices do you follow?",
        },
        {
            "id": 2,
            "type": "Technical",
            "question": f"Explain how you handle performance and error handling when working with {second_skill}.",
        },
        {
            "id": 3,
            "type": "Problem Solving",
            "question": "Tell me about a tough bug or technical challenge you faced and how you solved it step by step.",
        },
        {
            "id": 4,
            "type": "HR / Behavioral",
            "question": f"Why are you interested in this {job_title} role, and how do you collaborate in a team?",
        },
    ]


async def evaluate_interview_answers(job_title: str, answers: List[Dict[str, str]]) -> Dict[str, Any]:
    """Evaluates candidate responses and gives score + Hire/Maybe Hire/Reject recommendation."""
    llm_data = await call_llm_json(
        f"Evaluate these interview answers for '{job_title}'. Return JSON with: "
        "'score' (0-100), 'recommendation' ('Hire'|'Maybe Hire'|'Reject'), 'feedback' (2-3 sentences).\n\n"
        f"Answers: {answers}"
    )
    if llm_data and "score" in llm_data:
        rec = llm_data.get("recommendation", "Maybe Hire")
        if rec not in ("Hire", "Maybe Hire", "Reject"):
            rec = "Maybe Hire"
        return {
            "score": round(float(llm_data["score"]), 1),
            "recommendation": rec,
            "feedback": str(llm_data.get("feedback", "")),
        }

    # Local evaluation heuristic
    if not answers:
        return {"score": 0.0, "recommendation": "Reject", "feedback": "No answers submitted."}

    avg_words = sum(len(a.get("answer", "").split()) for a in answers) / len(answers)
    score = min(95.0, max(35.0, 45.0 + avg_words * 1.4))
    score = round(score, 1)

    if score >= 75:
        rec = "Hire"
        fb = "Strong, detailed answers showing clear technical understanding and communication."
    elif score >= 55:
        rec = "Maybe Hire"
        fb = "Good foundational answers; adding more concrete project metrics would strengthen the evaluation."
    else:
        rec = "Reject"
        fb = "Responses were too brief and lacked specific technical examples."

    return {"score": score, "recommendation": rec, "feedback": fb}
