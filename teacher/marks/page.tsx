'use client'

import { useState, useEffect } from 'react'
import { getMarksSettings, getSections, getSubjects, getStudents, getExamMarks, saveExamMarks } from '../actions'

export default function TeacherMarks() {
  const [teacher, setTeacher] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [fetchingStudents, setFetchingStudents] = useState(false)
  const [saving, setSaving] = useState(false)

  const [years, setYears] = useState<any[]>([])
  const [exams, setExams] = useState<any[]>([])
  const [classes, setClasses] = useState<{class_name: string}[]>([])
  const [sections, setSections] = useState<{section_name: string}[]>([])
  const [subjects, setSubjects] = useState<any[]>([])
  const [students, setStudents] = useState<any[]>([])

  const [selYear, setSelYear] = useState('')
  const [selExam, setSelExam] = useState('')
  const [selClass, setSelClass] = useState('')
  const [selSection, setSelSection] = useState('')
  const [selSubject, setSelSubject] = useState('')

  const [marksData, setMarksData] = useState<Record<string, { student_id: string; written_mark: number; viva_mark: number; practical_mark: number; component_marks: Record<string, number> }>>({})

  useEffect(() => {
    async function init() {
      const auth = localStorage.getItem('teacher_auth')
      if (auth) {
        const t = JSON.parse(auth)
        setTeacher(t)
        
        const { years: yData, exams: eData, classes: csData } = await getMarksSettings(t.school_id)

        if (yData) {
          setYears(yData)
          const active = yData.find((y: any) => y.is_active)
          if (active) setSelYear(active.id)
        }
        if (eData) setExams(eData)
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
    async function fetchDeps() {
      const sec = await getSections(teacher.school_id, selClass)
      if (sec) {
        const uniqueSec = Array.from(new Set(sec.map((s: any) => s.section_name).filter(Boolean))).map(name => ({ section_name: name as string }))
        setSections(uniqueSec)
      }

      const sub = await getSubjects(teacher.school_id, selClass)
      if (sub) {
        // Filter subjects that belong to this teacher (by name_en, name_bn, or ID)
        const mySubjects = sub.filter((s: any) => 
          s.teacher_name === teacher.name_en || 
          s.teacher_name === teacher.name_bn || 
          s.teacher_name === teacher.teacher_business_id
        )
        setSubjects(mySubjects)
      }
    }
    fetchDeps()
    setStudents([])
  }, [teacher, selClass])

  const loadStudents = async () => {
    if (!teacher || !selYear || !selExam || !selClass || !selSubject) {
      alert("Please select Year, Exam, Class, and Subject first.")
      return
    }

    setFetchingStudents(true)
    
    const stData = await getStudents(teacher.school_id, selClass, selSection)

    if (stData) {
      setStudents(stData)

      const existingMarks = await getExamMarks(teacher.school_id, selClass, selSection || '', selSubject, selExam, selYear)

      const newMarks: Record<string, any> = {}
      stData.forEach((st: any) => {
        const existing = existingMarks?.find((m: any) => m.student_id === st.id)
        newMarks[st.id] = {
          student_id: st.id,
          written_mark: existing?.written_mark || 0,
          viva_mark: existing?.viva_mark || 0,
          practical_mark: existing?.practical_mark || 0,
          component_marks: existing?.component_marks || {}
        }
      })
      setMarksData(newMarks)
    }
    setFetchingStudents(false)
  }

  const handleMarkChange = (studentId: string, field: string, val: string) => {
    setMarksData(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [field]: Number(val) || 0
      }
    }))
  }

  const handleComponentMarkChange = (studentId: string, compId: string, val: string) => {
    setMarksData(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        component_marks: {
          ...prev[studentId].component_marks,
          [compId]: Number(val) || 0
        }
      }
    }))
  }

  const handleSave = async () => {
    if (!teacher || students.length === 0) return
    setSaving(true)

    const payload = Object.values(marksData).map(m => ({
      school_id: teacher.school_id,
      academic_year_id: selYear,
      exam_id: selExam,
      student_id: m.student_id,
      class_name: selClass,
      section_name: selSection || null,
      subject_id: selSubject,
      written_mark: m.written_mark,
      viva_mark: m.viva_mark,
      practical_mark: m.practical_mark,
      component_marks: m.component_marks
    }))

    const res = await saveExamMarks(teacher.school_id, selClass, selSection || '', selSubject, selExam, selYear, payload)
    
    if (!res.success) {
      alert("Error saving marks: " + res.error)
    } else {
      alert("Marks saved successfully!")
    }
    
    setSaving(false)
  }

  const selectedExamObj = exams.find(e => e.id === selExam)
  const selectedSubjectObj = subjects.find(s => s.id === selSubject)
  const validComps = selectedExamObj?.components?.filter((c: any) => (c.subject_full_marks?.[selectedSubjectObj?.id] || 0) > 0) || []

  if (loading) return <div className="p-4 text-center text-slate-500">Loading...</div>

  return (
    <div className="p-4 flex flex-col gap-5 pb-8">
      <div className="bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white p-6 rounded-3xl shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
        <h2 className="text-2xl font-extrabold flex items-center gap-2 drop-shadow-sm"><span className="text-3xl">💯</span> Marks Entry</h2>
        <p className="text-sm text-fuchsia-100 mt-1.5 font-medium">Enter examination marks for your assigned subjects</p>
      </div>

      <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 flex flex-col gap-4">
        <div className="flex gap-3">
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-xs font-bold text-slate-500 uppercase">Exam</label>
            <select className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-purple-500 text-sm" value={selExam} onChange={e => {setSelExam(e.target.value); setStudents([])}}>
              <option value="">Select Exam</option>
              {exams.map(e => <option key={e.id} value={e.id}>{e.name_en} {e.name_bn ? `(${e.name_bn})` : ''}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-xs font-bold text-slate-500 uppercase">Year</label>
            <select className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-purple-500 text-sm" value={selYear} onChange={e => {setSelYear(e.target.value); setStudents([])}}>
              <option value="">Select Year</option>
              {years.map(y => <option key={y.id} value={y.id}>{y.year}</option>)}
            </select>
          </div>
        </div>

        <div className="flex gap-3">
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-xs font-bold text-slate-500 uppercase">Class</label>
            <select className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-purple-500 text-sm" value={selClass} onChange={e => setSelClass(e.target.value)}>
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.class_name} value={c.class_name}>{c.class_name}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-xs font-bold text-slate-500 uppercase">Section</label>
            <select className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-purple-500 text-sm" value={selSection} onChange={e => {setSelSection(e.target.value); setStudents([])}}>
              <option value="">All Sections</option>
              {sections.map(s => <option key={s.section_name} value={s.section_name}>{s.section_name}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-bold text-slate-500 uppercase">Subject</label>
          <select className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-purple-500 text-sm" value={selSubject} onChange={e => {setSelSubject(e.target.value); setStudents([])}}>
            <option value="">Select Subject</option>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.subject_en || s.subject_bn}</option>)}
          </select>
        </div>

        <button 
          onClick={loadStudents}
          disabled={!selSubject || fetchingStudents}
          className="mt-2 w-full bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-bold py-3.5 rounded-xl disabled:opacity-50 disabled:from-slate-400 disabled:to-slate-500 hover:shadow-lg transition-all hover:-translate-y-0.5 active:translate-y-0"
        >
          {fetchingStudents ? 'Loading Students...' : 'Load Students'}
        </button>
      </div>

      {students.length > 0 && (
        <div className="flex flex-col gap-3.5">
          <h3 className="font-extrabold text-slate-700 px-2 mb-1 flex items-center justify-between">
            <span>Students List</span>
            <span className="bg-violet-100 text-violet-700 px-3 py-1 rounded-full text-sm">{students.length} Total</span>
          </h3>
          
          {students.map((st, i) => {
            const m = marksData[st.id] || { written_mark: 0, viva_mark: 0, practical_mark: 0, component_marks: {} }
            return (
              <div key={st.id} className="bg-white p-4 rounded-3xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-slate-100 flex flex-col gap-4 hover:border-violet-200 transition-colors">
                <div className="flex items-center gap-3 border-b border-slate-50 pb-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-100 to-fuchsia-100 text-violet-700 font-extrabold flex items-center justify-center text-sm shrink-0 border border-violet-200 shadow-sm">
                    {i + 1}
                  </div>
                  <div className="flex flex-col">
                    <span className="font-extrabold text-[15px] text-slate-800 leading-tight">{st.name_en || st.name_bn}</span>
                    <span className="text-[11px] font-bold text-slate-400 mt-0.5">Roll: {st.roll} | ID: {st.student_business_id}</span>
                  </div>
                </div>
                
                <div className="flex gap-2 overflow-x-auto pb-1 custom-scroll">
                  {validComps.map((c: any) => (
                    <div key={c.id} className="flex-[0_0_80px] flex flex-col shrink-0">
                      <span className="text-[10px] uppercase font-bold text-slate-400 mb-1 text-center truncate px-1" title={c.name_en}>{c.name_en}</span>
                      <input type="number" min="0" max={c.subject_full_marks[selectedSubjectObj?.id]} value={m.component_marks?.[c.id] === 0 ? '' : (m.component_marks?.[c.id] || '')} onChange={e => handleComponentMarkChange(st.id, c.id, e.target.value)} className="w-full text-center bg-slate-50 border border-slate-200 rounded-lg p-2 font-bold text-slate-700 outline-none focus:border-purple-500" />
                    </div>
                  ))}

                  {selectedSubjectObj?.written_full > 0 && (
                    <div className="flex-[0_0_80px] flex flex-col shrink-0">
                      <span className="text-[10px] uppercase font-bold text-slate-400 mb-1 text-center">Written</span>
                      <input type="number" min="0" max={selectedSubjectObj.written_full} value={m.written_mark === 0 ? '' : m.written_mark} onChange={e => handleMarkChange(st.id, 'written_mark', e.target.value)} className="w-full text-center bg-slate-50 border border-slate-200 rounded-lg p-2 font-bold text-slate-700 outline-none focus:border-purple-500" />
                    </div>
                  )}
                  {selectedSubjectObj?.viva_full > 0 && (
                    <div className="flex-[0_0_80px] flex flex-col shrink-0">
                      <span className="text-[10px] uppercase font-bold text-slate-400 mb-1 text-center">Viva</span>
                      <input type="number" min="0" max={selectedSubjectObj.viva_full} value={m.viva_mark === 0 ? '' : m.viva_mark} onChange={e => handleMarkChange(st.id, 'viva_mark', e.target.value)} className="w-full text-center bg-slate-50 border border-slate-200 rounded-lg p-2 font-bold text-slate-700 outline-none focus:border-purple-500" />
                    </div>
                  )}
                  {selectedSubjectObj?.practical_full > 0 && (
                    <div className="flex-[0_0_80px] flex flex-col shrink-0">
                      <span className="text-[10px] uppercase font-bold text-slate-400 mb-1 text-center">Practical</span>
                      <input type="number" min="0" max={selectedSubjectObj.practical_full} value={m.practical_mark === 0 ? '' : m.practical_mark} onChange={e => handleMarkChange(st.id, 'practical_mark', e.target.value)} className="w-full text-center bg-slate-50 border border-slate-200 rounded-lg p-2 font-bold text-slate-700 outline-none focus:border-purple-500" />
                    </div>
                  )}
                </div>
              </div>
            )
          })}

          <button 
            onClick={handleSave}
            disabled={saving}
            className="mt-4 w-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold py-4 rounded-2xl disabled:opacity-50 shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 active:translate-y-0 flex items-center justify-center gap-2 text-lg"
          >
            {saving ? '⏳ Saving Marks...' : '💾 Save All Marks'}
          </button>
        </div>
      )}
    </div>
  )
}
