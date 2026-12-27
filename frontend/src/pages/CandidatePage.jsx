import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { CheckCircle2, FileText, Mail, Mic, Upload } from 'lucide-react'

export default function CandidatePage({ onStartInterview }) {
  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [emails, setEmails] = useState([])
  const [selectedJob, setSelectedJob] = useState(null)
  const [cvFile, setCvFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')

  const loadAll = async () => {
    const [jRes, aRes, eRes] = await Promise.all([
      axios.get('/api/jobs'),
      axios.get('/api/applications'),
      axios.get('/api/emails'),
    ])
    setJobs(jRes.data.filter((j) => j.status === 'open'))
    setApplications(aRes.data)
    setEmails(eRes.data)
  }

  useEffect(() => {
    loadAll()
  }, [])

  const handleUploadCV = async (e) => {
    e.preventDefault()
    if (!selectedJob || !cvFile) return
    setUploading(true)
    setMessage('')
    try {
      const fd = new FormData()
      fd.append('cv', cvFile)
      const res = await axios.post(`/api/apply/${selectedJob.id}`, fd)
      setMessage(`CV parsed! AI Match Score for "${selectedJob.title}": ${res.data.cv_score}%`)
      setSelectedJob(null)
      setCvFile(null)
      await loadAll()
    } catch (err) {
      setMessage(err.response?.data?.detail || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const appliedJobIds = new Set(applications.map((a) => a.job_id))

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      {message && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          {message}
        </div>
      )}

      {/* Section 1: Open Jobs & CV Upload */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 mb-4">1. Available Jobs (Upload CV to Apply)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {jobs.map((job) => (
            <div key={job.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start">
                  <h3 className="font-bold text-slate-900 text-lg">{job.title}</h3>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                    {job.location}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-2">{job.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(job.required_skills || []).map((skill) => (
                    <span key={skill} className="px-2 py-0.5 rounded bg-slate-100 text-xs font-medium text-slate-700">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100">
                {appliedJobIds.has(job.id) ? (
                  <span className="text-xs font-bold text-emerald-600">✓ Already Applied</span>
                ) : (
                  <button
                    onClick={() => setSelectedJob(job)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
                  >
                    <Upload className="w-4 h-4" /> Upload CV &amp; Apply
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: My Applications & AI Interview */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 mb-4">2. My Applications &amp; AI Interview</h2>
        {applications.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Upload your CV to any job above to see AI CV parsing and start your AI Interview.
          </div>
        ) : (
          <div className="space-y-4">
            {applications.map((app) => (
              <div key={app.id} className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="font-bold text-slate-900">{app.job_title}</h3>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                        {app.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5" /> {app.cv_filename} • CV Match Score:{' '}
                      <strong className="text-indigo-700">{app.cv_score}%</strong>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(app.parsed_cv?.skills || []).map((s) => (
                        <span key={s} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-xs">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    {app.interview_score !== null ? (
                      <div className="text-right">
                        <p className="text-xs text-slate-500">AI Interview Result</p>
                        <p className="text-lg font-bold text-violet-700">
                          {app.interview_score}/100 ({app.recommendation})
                        </p>
                        <button
                          onClick={() => onStartInterview(app.id)}
                          className="mt-1 text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          View Interview Feedback
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => onStartInterview(app.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold"
                      >
                        <Mic className="w-4 h-4" /> Open AI Interview Window
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 3: Email Notifications Inbox */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Mail className="w-5 h-5 text-indigo-600" /> 3. Email Notifications
        </h2>
        {emails.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">
            No email notifications from HR yet.
          </div>
        ) : (
          <div className="space-y-3">
            {emails.map((em) => (
              <div key={em.id} className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="flex justify-between text-xs text-slate-500 mb-1">
                  <span className="font-bold uppercase text-indigo-600">{em.email_type.replace('_', ' ')}</span>
                  <span>{new Date(em.sent_at).toLocaleString()}</span>
                </div>
                <p className="font-semibold text-slate-900 text-sm">{em.subject}</p>
                <pre className="mt-2 text-xs text-slate-600 whitespace-pre-wrap font-sans">{em.body}</pre>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CV Upload Modal */}
      {selectedJob && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Apply for {selectedJob.title}</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Upload your PDF or DOCX CV. AI will parse your skills and calculate your suitability score.
            </p>
            <form onSubmit={handleUploadCV} className="space-y-4">
              <input
                type="file"
                accept=".pdf,.docx,.txt"
                required
                onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                className="w-full text-sm border border-slate-200 rounded-xl p-2.5"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold disabled:opacity-50"
                >
                  {uploading ? 'Parsing CV...' : 'Submit CV'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
