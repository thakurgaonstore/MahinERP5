'use client'

import { useState, useEffect } from 'react'
import { getClasses, getSections, getStudents, getAttendance, upsertAttendance } from '../actions'

export default function TeacherAttendance() {
  const [loading, setLoading] = useState(true)
  const [fetchingStudents, setFetchingStudents] = useState(false)
  const [saving, setSaving] = useState(false)
  const [teacher, setTeacher] = useState<any>(null)
  
  const [classes, setClasses] = useState<{class_name: string}[]>([])
  const [sections, setSections] = useState<{section_name: string}[]>([])
  const [students, setStudents] = useState<any[]>([])

  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0])
  const [selClass, setSelClass] = useState('')
  const [selSection, setSelSection] = useState('')
  
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, string>>({})
  const [toastMessage, setToastMessage] = useState<{title: string, type: 'success'|'error'} | null>(null)

  const showToast = (title: string, type: 'success'|'error' = 'success') => {
    setToastMessage({ title, type })
    setTimeout(() => setToastMessage(null), 3000)
  }

  useEffect(() => {
    async function init() {
      const auth = localStorage.getItem('teacher_auth')
      if (auth) {
        const t = JSON.parse(auth)
        setTeacher(t)
        const csData = await getClasses(t.school_id)
        if (csData) {
          const uniqueClasses = Array.from(new Set(csData.map((c: any) => c.class_name))).map(name => ({ class_name: name as string }))
          setClasses(uniqueClasses)
        }
      }
      setLoading(false)
    }
    init()
  }, [])

  useEffect(() => {
    if (!teacher || !selClass) { setSections([]); setStudents([]); return }
    async function loadClassDeps() {
      const sec = await getSections(teacher.school_id, selClass)
      if (sec) {
        const uniqueSec = Array.from(new Set(sec.map((s: any) => s.section_name).filter(Boolean))).map(name => ({ section_name: name as string }))
        setSections(uniqueSec)
      }
    }
    loadClassDeps()
    setStudents([])
  }, [teacher, selClass])

  const loadStudents = async () => {
    if (!teacher || !selClass) return
    setFetchingStudents(true)
    
    const stData = await getStudents(teacher.school_id, selClass, selSection)

    if (stData) {
      setStudents(stData)
      
      // Fetch existing attendance
      const attData = await getAttendance(teacher.school_id, selClass, selSection, date)
      
      const attMap: Record<string, string> = {}
      if (attData && attData.length > 0) {
        attData.forEach((a: any) => { attMap[a.student_id] = a.status })
      } else {
        // Default all to Present
        stData.forEach((s: any) => { attMap[s.id] = 'Present' })
      }
      setAttendanceRecords(attMap)
    }
    setFetchingStudents(false)
  }

  const handleStatusChange = (studentId: string, status: string) => {
    setAttendanceRecords(prev => ({ ...prev, [studentId]: status }))
  }

  const handleSave = async () => {
    if (!teacher || students.length === 0) return
    setSaving(true)

    const nowTime = new Date().toTimeString().slice(0, 5)
    
    const rows = students.map(s => {
      const status = attendanceRecords[s.id] || 'Present'
      return {
        school_id: teacher.school_id,
        att_date: date,
        student_id: s.id,
        class_name: selClass,
        section_name: s.section_name || null,
        roll: s.roll,
        status: status,
        in_time: status === 'Present' || status === 'Late' ? nowTime : null,
        method: 'Manual',
        sms_status: 'SMS Disabled'
      }
    })

    const res = await upsertAttendance(rows)
    if (!res.success) {
      showToast('Error saving attendance: ' + res.error, 'error')
    } else {
      showToast('Attendance saved successfully!', 'success')
    }
    
    setSaving(false)
  }

  if (loading) return <div className="p-4 text-center text-slate-500">Loading...</div>

  return (
    <div className="p-4 flex flex-col gap-5 pb-8 relative">
      {toastMessage && (
        <div className={`fixed bottom-24 left-1/2 -translate-x-1/2 px-6 py-3 rounded-full shadow-2xl font-bold text-white z-50 transition-all duration-300 transform scale-100 opacity-100 ${toastMessage.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}`}>
          {toastMessage.title}
        </div>
      )}
      <div className="bg-gradient-to-r from-emerald-500 to-teal-500 text-white p-6 rounded-3xl shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
        <h2 className="text-2xl font-extrabold flex items-center gap-2 drop-shadow-sm"><span className="text-3xl">✅</span> Attendance Entry</h2>
        <p className="text-sm text-emerald-100 mt-1.5 font-medium">Mark daily attendance for classes</p>
      </div>

      <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-bold text-slate-500 uppercase">Date</label>
          <input 
            type="date" 
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-500"
            value={date} 
            onChange={e => { setDate(e.target.value); setStudents([]) }} 
          />
        </div>
        <div className="flex gap-3">
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-xs font-bold text-slate-500 uppercase">Class</label>
            <select 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-500 text-sm"
              value={selClass} 
              onChange={e => setSelClass(e.target.value)}
            >
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.class_name} value={c.class_name}>{c.class_name}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-xs font-bold text-slate-500 uppercase">Section</label>
            <select 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-500 text-sm"
              value={selSection} 
              onChange={e => { setSelSection(e.target.value); setStudents([]) }}
            >
              <option value="">All Sections</option>
              {sections.map(s => <option key={s.section_name} value={s.section_name}>{s.section_name}</option>)}
            </select>
          </div>
        </div>

        <button 
          onClick={loadStudents}
          disabled={!selClass || fetchingStudents}
          className="mt-2 w-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold py-3.5 rounded-xl disabled:opacity-50 disabled:from-slate-400 disabled:to-slate-500 hover:shadow-lg transition-all hover:-translate-y-0.5 active:translate-y-0"
        >
          {fetchingStudents ? 'Loading Students...' : 'Load Students'}
        </button>
      </div>

      {students.length > 0 && (
        <div className="flex flex-col gap-3.5">
          <div className="flex justify-between items-end mb-1 px-2">
            <h3 className="font-extrabold text-slate-700">Student List</h3>
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-emerald-600 bg-emerald-100 px-3 py-1.5 rounded-full shadow-sm">
                Present: {Object.values(attendanceRecords).filter(s => s === 'Present').length} / {students.length}
              </span>
            </div>
          </div>
          
          {students.map((st, i) => {
            const status = attendanceRecords[st.id] || 'Present'
            return (
              <div key={st.id} className="bg-white p-4 rounded-3xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-slate-100 flex flex-col gap-4 hover:border-emerald-200 transition-colors">
                <div className="flex justify-between items-center border-b border-slate-50 pb-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-700 font-extrabold flex items-center justify-center text-sm shrink-0 border border-emerald-200 shadow-sm">
                      {i + 1}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-extrabold text-[15px] text-slate-800 leading-tight">{st.name_en || st.name_en}</span>
                      <span className="text-[11px] font-bold text-slate-400 mt-0.5">Roll: {st.roll} | ID: {st.student_business_id}</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex bg-slate-50 rounded-xl p-1 border border-slate-200/60 shadow-inner">
                  <button 
                    onClick={() => handleStatusChange(st.id, 'Present')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${status === 'Present' ? 'bg-emerald-500 text-white shadow-md scale-105' : 'text-slate-500 hover:bg-slate-200'}`}
                  >
                    Present
                  </button>
                  <button 
                    onClick={() => handleStatusChange(st.id, 'Absent')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${status === 'Absent' ? 'bg-red-500 text-white shadow-md scale-105' : 'text-slate-500 hover:bg-slate-200'}`}
                  >
                    Absent
                  </button>
                  <button 
                    onClick={() => handleStatusChange(st.id, 'Late')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${status === 'Late' ? 'bg-orange-500 text-white shadow-md scale-105' : 'text-slate-500 hover:bg-slate-200'}`}
                  >
                    Late
                  </button>
                  <button 
                    onClick={() => handleStatusChange(st.id, 'Leave')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${status === 'Leave' ? 'bg-purple-500 text-white shadow-md scale-105' : 'text-slate-500 hover:bg-slate-200'}`}
                  >
                    Leave
                  </button>
                </div>
              </div>
            )
          })}

          <button 
            onClick={handleSave} 
            disabled={saving}
            className="mt-4 w-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold py-4 rounded-2xl disabled:opacity-50 shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 active:translate-y-0 flex items-center justify-center gap-2 text-lg"
          >
            {saving ? '⏳ Saving Attendance...' : '💾 Save All Attendance'}
          </button>
        </div>
      )}
    </div>
  )
}
