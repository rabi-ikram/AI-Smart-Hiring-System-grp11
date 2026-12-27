import React, { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { ArrowLeft, Award, Bot, Mic, MicOff, Send, User } from 'lucide-react'

export default function InterviewPage({ applicationId, onBack }) {
  const [appData, setAppData] = useState(null)
  const [answer, setAnswer] = useState('')
  const [sending, setSending] = useState(false)
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef(null)

  useEffect(() => {
    axios.post(`/api/interview/${applicationId}/start`).then((res) => setAppData(res.data))
    return () => recognitionRef.current?.stop()
  }, [applicationId])

  const toggleVoice = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRec) return
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }
    const rec = new SpeechRec()
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = (ev) => {
      let text = ''
      for (let i = 0; i < ev.results.length; i++) text += ev.results[i][0].transcript + ' '
      setAnswer(text.trim())
    }
    rec.onend = () => setListening(false)
    recognitionRef.current = rec
    rec.start()
    setListening(true)
  }

  if (!appData) {
    return <div className="max-w-3xl mx-auto p-8 text-center text-slate-500">Starting AI Interview...</div>
  }

  const questions = appData.interview_questions || []
  const answers = appData.interview_answers || []
  const isDone = appData.interview_score !== null
  const currentQuestion = !isDone ? questions[answers.length] : null

  const handleSendAnswer = async (e) => {
    e.preventDefault()
    if (!answer.trim() || !currentQuestion) return
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
    }
    setSending(true)
    try {
      const res = await axios.post(`/api/interview/${applicationId}/answer`, {
        question_id: currentQuestion.id,
        answer,
      })
      setAppData(res.data)
      setAnswer('')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Candidate Portal
      </button>

      {/* AI Interview Window Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-indigo-600 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Bot className="w-6 h-6" />
            <div>
              <h2 className="font-bold">AI Interview Agent Window</h2>
              <p className="text-xs text-indigo-100">{appData.job_title}</p>
            </div>
          </div>
          <span className="text-xs font-semibold bg-white/20 px-3 py-1 rounded-full">
            {isDone ? 'Completed' : `Question ${answers.length + 1} of ${questions.length}`}
          </span>
        </div>

        {/* Chat Conversation Area */}
        <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto bg-slate-50">
          {answers.map((item, i) => (
            <div key={i} className="space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 text-sm text-slate-800 max-w-xl">
                  {item.question}
                </div>
              </div>

              <div className="flex items-start justify-end gap-2.5">
                <div className="bg-indigo-600 text-white rounded-2xl px-4 py-3 text-sm max-w-xl">
                  {item.answer}
                </div>
                <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
              </div>
            </div>
          ))}

          {/* Current Pending Question */}
          {currentQuestion && (
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-white border-2 border-indigo-200 rounded-2xl px-4 py-3 text-sm text-slate-900 max-w-xl">
                <span className="text-[11px] font-bold uppercase text-indigo-600 block mb-1">
                  {currentQuestion.type} Question
                </span>
                {currentQuestion.question}
              </div>
            </div>
          )}

          {/* Final Evaluation Box */}
          {isDone && (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-900">
                  <Award className="w-5 h-5 text-emerald-600" /> AI Evaluation Complete
                </span>
                <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold">
                  {appData.interview_score}/100 • {appData.recommendation}
                </span>
              </div>
              <p className="text-sm text-emerald-900">{appData.interview_feedback}</p>
            </div>
          )}
        </div>

        {/* Input Box */}
        {!isDone && (
          <form onSubmit={handleSendAnswer} className="p-4 bg-white border-t border-slate-200 flex gap-2">
            <button
              type="button"
              onClick={toggleVoice}
              title="Speak Answer"
              className={`p-3 rounded-xl border ${
                listening ? 'bg-rose-50 border-rose-300 text-rose-600' : 'border-slate-200 text-slate-600'
              }`}
            >
              {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            <input
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Type your answer here (or click mic to speak)..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={!answer.trim() || sending}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
