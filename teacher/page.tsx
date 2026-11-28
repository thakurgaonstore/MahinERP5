'use client'

import { useEffect, useState } from 'react'

import { getTeacherProfile, getAssignedSubjects } from './actions'

export default function TeacherHome() {
  const [teacher, setTeacher] = useState<any>(null)
  const [assignedSubjects, setAssignedSubjects] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedClass, setExpandedClass] = useState<string | null>(null)

  useEffect(() => {
    async function init() {
      const auth = localStorage.getItem('teacher_auth')
      if (auth) {
        const t = JSON.parse(auth)
        
        // Fetch latest profile using Server Action
        const profile = await getTeacherProfile(t.id)
        const currentTeacher = profile || t
        setTeacher(currentTeacher)
        
        // Fetch assigned subjects using Server Action
        const data = await getAssignedSubjects(currentTeacher.school_id)
        
        if (data) {
          const assigned = data.filter((s: any) => 
            s.teacher_name === currentTeacher.name_en || 
            s.teacher_name === currentTeacher.name_bn || 
            s.teacher_name === currentTeacher.teacher_business_id
          )
          setAssignedSubjects(assigned)
        }
      }
      setLoading(false)
    }
    init()
  }, [])

  const toggleClass = (className: string) => {
    setExpandedClass(prev => prev === className ? null : className)
  }

  if (loading) return <div className="p-8 text-center text-slate-500">লোড হচ্ছে...</div>
  if (!teacher) return null

  // Group subjects by class
  const groupedSubjects = assignedSubjects.reduce((acc, sub) => {
    if (!acc[sub.class_name]) acc[sub.class_name] = []
    acc[sub.class_name].push(sub)
    return acc
  }, {} as Record<string, any[]>)

  return (
    <div className="p-4 flex flex-col gap-5 pb-8">
      {/* Profile Card - Premium Redesign */}
      <div className="relative overflow-hidden bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 p-6 flex items-center gap-5">
        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-violet-100 to-fuchsia-100 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
        
        <div className="relative h-20 w-20 rounded-full flex items-center justify-center text-4xl shrink-0 p-1 bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-md">
          <div className="w-full h-full bg-white rounded-full flex items-center justify-center overflow-hidden border-2 border-white">
            {teacher.photo_url ? (
              <img src={teacher.photo_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <span>🧑‍🏫</span>
            )}
          </div>
        </div>
        <div className="flex flex-col z-10">
          <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight">{teacher.name_en || teacher.name_bn}</h2>
          <p className="text-[13px] font-semibold text-violet-600 mt-0.5">{teacher.designation || 'Class Teacher'}</p>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md tracking-wide">ID: {teacher.teacher_business_id}</span>
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-gradient-to-br from-emerald-500 to-teal-500 rounded-3xl p-5 flex flex-col items-center justify-center text-center text-white shadow-md relative overflow-hidden group hover:scale-[1.02] transition-transform">
          <div className="absolute top-0 right-0 w-16 h-16 bg-white/20 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500" />
          <div className="flex items-center gap-2 font-extrabold text-xl mb-1 drop-shadow-sm">
            <div className="w-2.5 h-2.5 bg-white rounded-full animate-pulse shadow-[0_0_10px_rgba(255,255,255,0.8)]"></div> Active
          </div>
          <span className="text-[10px] text-emerald-100 font-bold uppercase tracking-widest drop-shadow-sm">Portal Status</span>
        </div>
        
        <div className="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-3xl p-5 flex flex-col items-center justify-center text-center text-white shadow-md relative overflow-hidden group hover:scale-[1.02] transition-transform">
          <div className="absolute top-0 right-0 w-16 h-16 bg-white/20 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500" />
          <div className="font-extrabold text-3xl mb-0 drop-shadow-sm">
            {assignedSubjects.length}
          </div>
          <span className="text-[10px] text-blue-100 font-bold uppercase tracking-widest mt-1 drop-shadow-sm">Assigned Subjects</span>
        </div>
      </div>

      {/* Assigned Classes List */}
      {Object.keys(groupedSubjects).length > 0 && (
        <div className="bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 p-6">
          <h3 className="flex items-center gap-2 text-slate-800 font-extrabold text-lg mb-5">
            <span className="text-xl">📚</span> Assigned Classes
          </h3>
          <div className="flex flex-col gap-3.5">
            {Object.keys(groupedSubjects).map((className, i) => (
              <div key={className} className="flex flex-col rounded-2xl border border-slate-100 bg-slate-50 overflow-hidden transition-colors">
                <div 
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-violet-50 transition-colors"
                  onClick={() => toggleClass(className)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center font-bold text-sm shrink-0">
                      {i + 1}
                    </div>
                    <span className="font-bold text-slate-700">{className}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-extrabold text-indigo-600 bg-indigo-100 px-3 py-1.5 rounded-lg tracking-wide shadow-sm">
                      {groupedSubjects[className].length} Subjects
                    </span>
                    <svg className={`w-5 h-5 text-slate-400 transition-transform duration-300 ${expandedClass === className ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
                
                {expandedClass === className && (
                  <div className="bg-white p-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-in slide-in-from-top-2">
                    {groupedSubjects[className].map((sub, j) => (
                      <div key={sub.id} className="flex items-center gap-2 p-3 rounded-xl border border-slate-100 bg-slate-50">
                        <div className="w-2 h-2 rounded-full bg-violet-400"></div>
                        <span className="font-semibold text-slate-600 text-sm">{sub.subject_bn || sub.subject_en}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Guidelines Card */}
      <div className="bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 p-6 relative overflow-hidden">
        <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-violet-500 to-fuchsia-500" />
        <h3 className="flex items-center gap-2 text-slate-800 font-extrabold text-lg mb-5">
          <span className="text-xl">📌</span> শিক্ষক নির্দেশিকা
        </h3>
        <ul className="flex flex-col gap-4 text-[14px] text-slate-600 font-medium">
          <li className="flex items-start gap-3 bg-slate-50 p-3 rounded-xl">
            <span className="text-violet-500 mt-0.5 text-lg">⏰</span>
            <span className="leading-relaxed">প্রতিদিন <strong>সময়মতো</strong> স্কুলে উপস্থিত হোন।</span>
          </li>
          <li className="flex items-start gap-3 bg-slate-50 p-3 rounded-xl">
            <span className="text-emerald-500 mt-0.5 text-lg">✅</span>
            <span className="leading-relaxed">নিয়মিত শিক্ষার্থীদের <strong>হাজিরা (Attendance)</strong> পোর্টালে যুক্ত করুন।</span>
          </li>
          <li className="flex items-start gap-3 bg-slate-50 p-3 rounded-xl">
            <span className="text-blue-500 mt-0.5 text-lg">📝</span>
            <span className="leading-relaxed">নিয়মিত <strong>হোমওয়ার্ক</strong> জমা দিন এবং পূর্বের হোমওয়ার্ক চেক করুন।</span>
          </li>
          <li className="flex items-start gap-3 bg-slate-50 p-3 rounded-xl">
            <span className="text-fuchsia-500 mt-0.5 text-lg">💯</span>
            <span className="leading-relaxed">নির্ধারিত সময়ের মধ্যে <strong>পরীক্ষার মার্কস</strong> এন্ট্রি সম্পন্ন করুন।</span>
          </li>
        </ul>
      </div>
    </div>
  )
}
