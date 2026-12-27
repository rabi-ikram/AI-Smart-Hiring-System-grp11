import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { Edit2, Mail, Plus, Trash2, Users } from 'lucide-react'

const EMPTY_JOB = {
  title: '',
  department: 'Engineering',
  location: 'Remote',
  description: '',
  required_skills: '',
  min_experience: 1,
  education: "Bachelor's Degree",
  status: 'open',
}

export default function HRPage() {
  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [emails, setEmails] = useState([])

  // Create / Update Job modal state
  const [showJobForm, setShowJobForm] = useState(false)
  const [editingJobId, setEditingJobId] = useState(null)
  const [jobForm, setJobForm] = useState(EMPTY_JOB)

  // Email modal state
  const [emailApp, setEmailApp] = useState(null)
  const [emailType, setEmailType] = useState('interview_invite')
  const [customNote, setCustomNote] = useState('')
  const [toast, setToast] = useState('')

  const loadAll = async () => {
    const [jRes, aRes, eRes] = await Promise.all([
      axios.get('/api/jobs'),
      axios.get('/api/applications'),
      axios.get('/api/emails'),
    ])
    setJobs(jRes.data)
    setApplications(aRes.data)
    setEmails(eRes.data)
  }

  useEffect(() => {
    loadAll()
  }, [])

  const openCreateJob = () => {
    setEditingJobId(null)
    setJobForm(EMPTY_JOB)
    setShowJobForm(true)
  }

  const openEditJob = (job) => {
    setEditingJobId(job.id)
    setJobForm({
      title: job.title,
      department: job.department,
      location: job.location,
      description: job.description,
      required_skills: (job.required_skills || []).join(', '),
      min_experience: job.min_experience,
      education: job.education,
      status: job.status,
    })
    setShowJobForm(true)
  }

  const handleSaveJob = async (e) => {
    e.preventDefault()
    const payload = {
      ...jobForm,
      min_experience: Number(jobForm.min_experience) || 0,
      required_skills: jobForm.required_skills.split(',').map((s) => s.trim()).filter(Boolean),
    }
    if (editingJobId) {
      await axios.put(`/api/jobs/${editingJobId}`, payload)
      setToast('Job updated successfully!')
    } else {
      await axios.post('/api/jobs', payload)
      setToast('New job created!')
    }
    setShowJobForm(false)
    await loadAll()
  }

  const handleDeleteJob = async (id) => {
    await axios.delete(`/api/jobs/${id}`)
    setToast('Job deleted.')
    await loadAll()
  }

  const handleSendEmail = async (e) => {
    e.preventDefault()
    if (!emailApp) return
    await axios.post(`/api/applications/${emailApp.id}/email`, {
      email_type: emailType,
      custom_note: customNote,
    })
    setToast(`Email (${emailType.replace('_', ' ')}) sent to ${emailApp.candidate_email}!`)
    setEmailApp(null)
    setCustomNote('')
    await loadAll()
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      {toast && (
        <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-sm font-medium flex justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast('')} className="font-bold">×</button>
        </div>
      )}

      {/* Section 1: Manage & Update Jobs */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-slate-900">1. HR Job Management (Create &amp; Update Jobs)</h2>
          <button
            onClick={openCreateJob}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Add New Job
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {jobs.map((job) => (
            <div key={job.id} className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-slate-900">{job.title}</h3>
                  <p className="text-xs text-slate-500">
                    {job.department} • {job.location} • Status:{' '}
                    <strong className={job.status === 'open' ? 'text-emerald-600' : 'text-slate-500'}>
                      {job.status.toUpperCase()}
                    </strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openEditJob(job)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Update
                  </button>
                  <button
                    onClick={() => handleDeleteJob(job.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-sm text-slate-600 mt-2">{job.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(job.required_skills || []).map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs font-medium">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Ranked Applicants & Send Email Notifications */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Users className="w-5 h-5 text-indigo-600" /> 2. Ranked Candidates &amp; AI Interview Reports
        </h2>
        {applications.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            No candidates have applied yet. Switch to Demo Candidate to upload a CV.
          </div>
        ) : (
          <div className="space-y-3">
            {applications.map((app, index) => (
              <div key={app.id} className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-xs font-bold">
                        Rank #{index + 1}
                      </span>
                      <h3 className="font-bold text-slate-900">{app.candidate_name}</h3>
                      <span className="text-xs text-slate-500">({app.candidate_email})</span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700">
                        {app.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Job: <strong>{app.job_title}</strong> • CV Match Score:{' '}
                      <strong className="text-indigo-700">{app.cv_score}%</strong>
                      {app.interview_score !== null && (
                        <>
                          {' '}• AI Interview Score:{' '}
                          <strong className="text-violet-700">
                            {app.interview_score}/100 ({app.recommendation})
                          </strong>
                        </>
                      )}
                    </p>
                    {app.interview_feedback && (
                      <p className="text-xs text-slate-500 mt-1 italic">AI Feedback: {app.interview_feedback}</p>
                    )}
                  </div>

                  <button
                    onClick={() => setEmailApp(app)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0"
                  >
                    <Mail className="w-4 h-4" /> Send Email Notification
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 3: Email Notifications Log */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 mb-4">3. Sent Email Notifications Log</h2>
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {emails.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No email notifications sent yet.</p>
          ) : (
            emails.map((em) => (
              <div key={em.id} className="p-4 text-sm">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>
                    <strong className="uppercase text-indigo-600">{em.email_type.replace('_', ' ')}</strong> →{' '}
                    {em.recipient_email}
                  </span>
                  <span>{new Date(em.sent_at).toLocaleString()}</span>
                </div>
                <p className="font-semibold text-slate-900 mt-0.5">{em.subject}</p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Job Create / Update Modal */}
      {showJobForm && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              {editingJobId ? 'Update Job Posting' : 'Create New Job'}
            </h3>
            <form onSubmit={handleSaveJob} className="space-y-3 text-sm">
              <input
                required
                value={jobForm.title}
                onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                placeholder="Job Title"
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={jobForm.department}
                  onChange={(e) => setJobForm({ ...jobForm, department: e.target.value })}
                  placeholder="Department"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  value={jobForm.location}
                  onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                  placeholder="Location"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <textarea
                required
                rows={3}
                value={jobForm.description}
                onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
                placeholder="Job Description"
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
              <input
                value={jobForm.required_skills}
                onChange={(e) => setJobForm({ ...jobForm, required_skills: e.target.value })}
                placeholder="Required Skills (comma separated: Python, React, SQL)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  step="0.5"
                  value={jobForm.min_experience}
                  onChange={(e) => setJobForm({ ...jobForm, min_experience: e.target.value })}
                  placeholder="Min Years Experience"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
                <select
                  value={jobForm.status}
                  onChange={(e) => setJobForm({ ...jobForm, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                >
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowJobForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold"
                >
                  {editingJobId ? 'Save Changes' : 'Create Job'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Email Notification Modal */}
      {emailApp && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Send Email Notification</h3>
            <p className="text-xs text-slate-500 mb-4">
              To: {emailApp.candidate_name} ({emailApp.candidate_email})
            </p>
            <form onSubmit={handleSendEmail} className="space-y-3 text-sm">
              <select
                value={emailType}
                onChange={(e) => setEmailType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              >
                <option value="interview_invite">Interview Invitation</option>
                <option value="selection">Selection / Offer Email</option>
                <option value="rejection">Rejection Email</option>
              </select>
              <textarea
                rows={3}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Optional note (e.g. Interview time or feedback)..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEmailApp(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold"
                >
                  Send Notification
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
