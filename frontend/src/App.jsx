import React, { useState } from 'react'
import axios from 'axios'
import { Briefcase, LogOut, Sparkles, UserCheck } from 'lucide-react'
import CandidatePage from './pages/CandidatePage'
import HRPage from './pages/HRPage'
import InterviewPage from './pages/InterviewPage'

// Configure axios token header from localStorage
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('mini_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('mini_user')
    return saved ? JSON.parse(saved) : null
  })
  const [activeInterviewAppId, setActiveInterviewAppId] = useState(null)

  // Auth form state
  const [isRegister, setIsRegister] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('candidate')
  const [error, setError] = useState('')

  const saveSession = (data) => {
    localStorage.setItem('mini_token', data.token)
    localStorage.setItem('mini_user', JSON.stringify(data.user))
    setUser(data.user)
  }

  const handleAuth = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const url = isRegister ? '/api/register' : '/api/login'
      const payload = isRegister ? { name, email, password, role } : { email, password }
      const res = await axios.post(url, payload)
      saveSession(res.data)
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed')
    }
  }

  const demoLogin = async (demoEmail) => {
    setError('')
    const res = await axios.post('/api/login', { email: demoEmail, password: '123456' })
    saveSession(res.data)
  }

  const logout = () => {
    localStorage.removeItem('mini_token')
    localStorage.removeItem('mini_user')
    setUser(null)
    setActiveInterviewAppId(null)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <nav className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-slate-900 leading-tight">AI Smart Hiring</h1>
            <p className="text-xs text-slate-500">FYP Mini Project</p>
          </div>
        </div>

        {user && (
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="text-xs text-indigo-600 uppercase font-bold">{user.role} Portal</p>
            </div>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        )}
      </nav>

      {/* Main Content */}
      {!user ? (
        <div className="max-w-md mx-auto mt-14 px-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-7">
            <h2 className="text-xl font-bold text-center text-slate-900">
              {isRegister ? 'Create Account' : 'Sign In to Smart Hiring'}
            </h2>
            <p className="text-xs text-slate-500 text-center mt-1 mb-5">
              Choose Candidate Portal (CV Upload &amp; AI Interview) or HR Portal (Jobs &amp; Emails)
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-sm border border-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleAuth} className="space-y-3.5">
              {isRegister && (
                <>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole('candidate')}
                      className={`py-2 rounded-xl border text-sm font-semibold flex items-center justify-center gap-1.5 ${
                        role === 'candidate'
                          ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      <UserCheck className="w-4 h-4" /> Candidate
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('hr')}
                      className={`py-2 rounded-xl border text-sm font-semibold flex items-center justify-center gap-1.5 ${
                        role === 'hr'
                          ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      <Briefcase className="w-4 h-4" /> HR Manager
                    </button>
                  </div>
                </>
              )}

              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm"
              >
                {isRegister ? 'Register' : 'Login'}
              </button>
            </form>

            <button
              onClick={() => { setIsRegister(!isRegister); setError('') }}
              className="w-full text-center text-xs text-indigo-600 font-semibold mt-4 hover:underline"
            >
              {isRegister ? 'Already have an account? Sign In' : 'New user? Create an account'}
            </button>

            <div className="mt-6 pt-4 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-500 text-center mb-2.5">
                Quick Demo Login (1-Click)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => demoLogin('candidate@demo.com')}
                  className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
                >
                  Demo Candidate
                </button>
                <button
                  onClick={() => demoLogin('hr@demo.com')}
                  className="py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-xs font-semibold text-indigo-700"
                >
                  Demo HR Portal
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : activeInterviewAppId ? (
        <InterviewPage
          applicationId={activeInterviewAppId}
          onBack={() => setActiveInterviewAppId(null)}
        />
      ) : user.role === 'hr' ? (
        <HRPage />
      ) : (
        <CandidatePage onStartInterview={(appId) => setActiveInterviewAppId(appId)} />
      )}
    </div>
  )
}
