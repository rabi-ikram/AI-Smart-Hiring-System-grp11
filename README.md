# AI Smart Hiring System — FYP Mini Project

A clean, easy-to-understand Final Year Project (FYP) mini-project built with **React.js + Tailwind CSS**, **FastAPI**, **PostgreSQL / SQLite**, and **AI / LLM** (OpenAI GPT or Google Gemini, with built-in local fallback so it works with zero API keys).

## Core Features

1. **Candidate Page**: View open jobs, upload PDF/DOCX CV, view AI-extracted skills & match score, read Email Notifications, and open the AI Interview Window.
2. **HR Page**: Create, **Update**, and delete jobs, view ranked candidates by CV & interview scores, and send Email Notifications (Interview Invite, Selection, Rejection).
3. **AI Interview Agent Window**: Chat-style interview window (text + optional voice mic) where the AI agent asks tailored questions one by one and evaluates responses with a score and `Hire` / `Maybe Hire` / `Reject` recommendation.

## How to Run

### 1. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 2. Frontend (React + Tailwind CSS)
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### Demo Accounts (Auto-Created)
- **Candidate**: `candidate@demo.com` / `123456`
- **HR Manager**: `hr@demo.com` / `123456`
