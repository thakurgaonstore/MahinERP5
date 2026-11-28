'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

export default function TeacherLogin() {
  const router = useRouter()
  const [schoolCode, setSchoolCode] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    // If already logged in, redirect to portal
    const auth = localStorage.getItem('teacher_auth')
    if (auth) {
      router.push('/teacher')
    }
  }, [router])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!schoolCode || !identifier || !password) {
      setError('Please fill in all fields.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/teacher-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ school_code: schoolCode, identifier, password })
      })
      const data = await res.json()

      if (data.success) {
        // Save to localStorage
        localStorage.setItem('teacher_auth', JSON.stringify(data.teacher))
        router.push('/teacher')
      } else {
        setError(data.error || 'Login failed')
      }
    } catch (err: any) {
      setError('An error occurred during login.')
    }
    setLoading(false)
  }

  return (
    <div className="flex h-screen w-full flex-col items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-[400px] rounded-3xl bg-white p-8 shadow-xl border border-slate-100">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-blue-100 text-blue-500 text-4xl shadow-inner">
            👨‍🏫
          </div>
          <h1 className="text-2xl font-extrabold text-slate-800">Teacher Portal</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in to manage classes & students</p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl bg-red-50 p-3 text-center text-sm font-semibold text-red-600 border border-red-100">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-slate-600">School Code</label>
            <input
              type="text"
              placeholder="e.g. SCH-101"
              value={schoolCode}
              onChange={(e) => setSchoolCode(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[15px] font-medium text-slate-700 outline-none transition-colors focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-slate-600">Staff ID or Email</label>
            <input
              type="text"
              placeholder="e.g. T-26375 or email"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[15px] font-medium text-slate-700 outline-none transition-colors focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-slate-600">Password</label>
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[15px] font-medium text-slate-700 outline-none transition-colors focus:border-blue-500 focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full rounded-xl bg-blue-600 py-3.5 text-base font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-70"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  )
}
