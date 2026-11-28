'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getTeacherProfile, changeTeacherPassword } from '../actions'

export default function TeacherSettings() {
  const router = useRouter()
  const [teacher, setTeacher] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [savingPass, setSavingPass] = useState(false)
  const [toastMsg, setToastMsg] = useState<{title: string, type: 'success'|'error'} | null>(null)

  useEffect(() => {
    async function init() {
      const auth = localStorage.getItem('teacher_auth')
      if (auth) {
        const t = JSON.parse(auth)
        const data = await getTeacherProfile(t.id)
        setTeacher(data || t)
      }
      setLoading(false)
    }
    init()
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('teacher_auth')
    router.push('/teacher/login')
  }

  const showToast = (title: string, type: 'success'|'error' = 'success') => {
    setToastMsg({ title, type })
    setTimeout(() => setToastMsg(null), 3000)
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword || !newPassword) return
    if (newPassword.length < 4) {
      showToast('নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে!', 'error')
      return
    }
    setSavingPass(true)
    const res = await changeTeacherPassword(teacher.id, currentPassword, newPassword)
    setSavingPass(false)
    
    if (res.success) {
      showToast('পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!', 'success')
      setShowPasswordForm(false)
      setCurrentPassword('')
      setNewPassword('')
    } else {
      showToast(res.error === 'Current password is incorrect' ? 'বর্তমান পাসওয়ার্ড ভুল!' : res.error || 'Error', 'error')
    }
  }

  if (loading) return <div className="p-8 text-center text-slate-500">Loading...</div>
  if (!teacher) return null

  return (
    <div className="p-4 flex flex-col gap-4 pb-8 relative">
      {toastMsg && (
        <div className={`fixed bottom-24 left-1/2 -translate-x-1/2 px-6 py-3 rounded-full shadow-2xl font-bold text-white z-50 transition-all duration-300 transform scale-100 opacity-100 ${toastMsg.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}`}>
          {toastMsg.title}
        </div>
      )}

      <div className="bg-indigo-600 text-white p-6 rounded-2xl shadow-sm text-center flex flex-col items-center gap-3">
        <div className="h-20 w-20 bg-white/20 rounded-full flex items-center justify-center text-4xl shrink-0 overflow-hidden border-2 border-white/50">
          {teacher.photo_url ? (
            <img src={teacher.photo_url} alt="" className="w-full h-full object-cover" />
          ) : (
            <span>🧑‍🏫</span>
          )}
        </div>
        <div>
          <h2 className="text-xl font-bold">{teacher.name_bn || teacher.name_en}</h2>
          <p className="text-indigo-100 text-sm mt-1">{teacher.designation || 'Teacher'} | ID: {teacher.teacher_business_id}</p>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col gap-3">
        <h3 className="font-bold text-slate-700 text-sm uppercase tracking-wider mb-2 border-b border-slate-100 pb-2">Profile Details</h3>
        
        <div className="flex justify-between items-center py-1">
          <span className="text-slate-500 text-sm">Phone</span>
          <span className="text-slate-800 font-medium">{teacher.phone || '-'}</span>
        </div>
        <div className="flex justify-between items-center py-1">
          <span className="text-slate-500 text-sm">Blood Group</span>
          <span className="text-slate-800 font-medium text-red-500">{teacher.blood_group || '-'}</span>
        </div>
        <div className="flex justify-between items-center py-1">
          <span className="text-slate-500 text-sm">NID</span>
          <span className="text-slate-800 font-medium">{teacher.nid || '-'}</span>
        </div>
        <div className="flex justify-between items-center py-1">
          <span className="text-slate-500 text-sm">Address</span>
          <span className="text-slate-800 font-medium text-right max-w-[200px]">{teacher.address || '-'}</span>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col gap-3">
        <h3 className="font-bold text-slate-700 text-sm uppercase tracking-wider mb-2 border-b border-slate-100 pb-2">Security</h3>
        
        {!showPasswordForm ? (
          <button 
            onClick={() => setShowPasswordForm(true)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 font-bold p-3 rounded-xl hover:bg-slate-100 transition-colors"
          >
            পাসওয়ার্ড পরিবর্তন করুন
          </button>
        ) : (
          <form onSubmit={handleChangePassword} className="flex flex-col gap-3">
            <input 
              type="password" 
              placeholder="বর্তমান পাসওয়ার্ড" 
              className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-indigo-500"
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              required
            />
            <input 
              type="password" 
              placeholder="নতুন পাসওয়ার্ড" 
              className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-indigo-500"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              required
            />
            <div className="flex gap-2">
              <button 
                type="button" 
                onClick={() => setShowPasswordForm(false)}
                className="flex-1 bg-slate-100 text-slate-600 font-bold p-3 rounded-xl hover:bg-slate-200 transition-colors"
              >
                বাতিল
              </button>
              <button 
                type="submit" 
                disabled={savingPass}
                className="flex-1 bg-indigo-600 text-white font-bold p-3 rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {savingPass ? 'সেভ হচ্ছে...' : 'সেভ করুন'}
              </button>
            </div>
          </form>
        )}
      </div>

      <button 
        onClick={handleLogout}
        className="mt-4 bg-red-50 text-red-600 font-bold p-4 rounded-2xl border border-red-100 hover:bg-red-100 transition-colors w-full flex items-center justify-center gap-2"
      >
        <span>লগআউট করুন</span>
      </button>

      <p className="text-center text-xs text-slate-400 mt-4">Mahin SMS v1.0.0</p>
    </div>
  )
}
