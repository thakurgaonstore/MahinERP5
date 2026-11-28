'use client'

import { useState, useEffect } from 'react'
import { getClasses, getSections, getSubjects, getHomework, saveHomework } from '../actions'

export default function TeacherHomework() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [teacher, setTeacher] = useState<any>(null)
  
  const [classes, setClasses] = useState<{class_name: string}[]>([])
  const [sections, setSections] = useState<{section_name: string}[]>([])
  const [subjects, setSubjects] = useState<any[]>([])

  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0])
  const [selClass, setSelClass] = useState('')
  const [selSection, setSelSection] = useState('')

  const [homeworkInputs, setHomeworkInputs] = useState<Record<string, string>>({})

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
    if (!teacher || !selClass) { setSections([]); setSubjects([]); return }
    async function loadClassDeps() {
      const sec = await getSections(teacher.school_id, selClass)
      if (sec) {
        const uniqueSec = Array.from(new Set(sec.map((s: any) => s.section_name).filter(Boolean))).map(name => ({ section_name: name as string }))
        setSections(uniqueSec)
      }
      
      const sub = await getSubjects(teacher.school_id, selClass)
      if (sub) setSubjects(sub)
    }
    loadClassDeps()
  }, [teacher, selClass])

  useEffect(() => {
    if (!teacher || !selClass || !date) return
    async function fetchHomework() {
      const hw = await getHomework(teacher.school_id, selClass, selSection || '', date)
      if (hw) {
        const inputs: Record<string, string> = {}
        hw.forEach((h: any) => { inputs[h.subject_name] = h.homework_text })
        setHomeworkInputs(inputs)
      } else {
        setHomeworkInputs({})
      }
    }
    fetchHomework()
  }, [teacher, selClass, selSection, date])

  const handleInputChange = (subName: string, val: string) => {
    setHomeworkInputs(prev => ({ ...prev, [subName]: val }))
  }

  const handleSave = async () => {
    if (!teacher || !selClass || !date) return alert('Select Date and Class first.')
    setSaving(true)

    const inserts: any[] = []
    subjects.forEach(sub => {
      const subName = sub.subject_bn || sub.subject_en
      const val = homeworkInputs[subName]
      if (val && val.trim()) {
        inserts.push({
          school_id: teacher.school_id,
          class_name: selClass,
          section_name: selSection || null,
          homework_date: date,
          subject_name: subName,
          homework_text: val.trim(),
          entry_by: teacher.name_en || teacher.teacher_business_id
        })
      }
    })

    const res = await saveHomework(teacher.school_id, selClass, selSection || '', date, inserts)
    if (!res.success) {
      alert('Error saving homework: ' + res.error)
    } else if (inserts.length > 0) {
      alert('Homework saved successfully!')
    } else {
      alert('Homework cleared successfully!')
    }
    
    setSaving(false)
  }

  if (loading) return <div className="p-4 text-center text-slate-500">Loading...</div>

  return (
    <div className="p-4 flex flex-col gap-5 pb-8">
      <div className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white p-6 rounded-3xl shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
        <h2 className="text-2xl font-extrabold flex items-center gap-2 drop-shadow-sm"><span className="text-3xl">📝</span> Homework Entry</h2>
        <p className="text-sm text-blue-100 mt-1.5 font-medium">Assign daily homework for students</p>
      </div>

      <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-bold text-slate-500 uppercase">Date</label>
          <input 
            type="date" 
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-blue-500"
            value={date} 
            onChange={e => setDate(e.target.value)} 
          />
        </div>
        <div className="flex gap-3">
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-xs font-bold text-slate-500 uppercase">Class</label>
            <select 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-blue-500 text-sm"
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
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-blue-500 text-sm"
              value={selSection} 
              onChange={e => setSelSection(e.target.value)}
            >
              <option value="">All Sections</option>
              {sections.map(s => <option key={s.section_name} value={s.section_name}>{s.section_name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {selClass && subjects.length > 0 && (
        <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 flex flex-col gap-5">
          <h3 className="font-extrabold text-slate-800 text-lg border-b border-slate-100 pb-3 flex items-center gap-2">
            <span className="text-xl">✍️</span> Enter Homework
          </h3>
          
          <div className="flex flex-col gap-5">
            {subjects.map(sub => {
              const subName = sub.subject_bn || sub.subject_en
              return (
                <div key={sub.id} className="flex flex-col gap-2 relative">
                  <label className="text-[13px] font-extrabold text-indigo-700 bg-indigo-50 w-max px-3 py-1 rounded-lg border border-indigo-100">{subName}</label>
                  <textarea 
                    placeholder={`Write homework instructions for ${subName}...`}
                    className="w-full bg-slate-50 border border-slate-200/60 rounded-2xl p-4 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 min-h-[100px] text-[15px] font-medium resize-y transition-all placeholder:text-slate-400"
                    value={homeworkInputs[subName] || ''}
                    onChange={e => handleInputChange(subName, e.target.value)}
                  />
                </div>
              )
            })}
          </div>

          <button 
            onClick={handleSave} 
            disabled={saving}
            className="mt-4 w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-extrabold py-4 rounded-2xl disabled:opacity-50 shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 active:translate-y-0 flex items-center justify-center gap-2 text-lg"
          >
            {saving ? '⏳ Saving...' : '💾 Save Homework'}
          </button>
        </div>
      )}

      {selClass && subjects.length === 0 && (
        <div className="bg-orange-50 text-orange-600 p-4 rounded-2xl text-center text-sm font-medium border border-orange-100">
          No subjects found for this class.
        </div>
      )}
    </div>
  )
}
