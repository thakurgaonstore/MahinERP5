'use server'

import { createClient } from '@supabase/supabase-js'

// Create a Supabase admin client to bypass RLS for teachers
function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function getTeacherProfile(id: string) {
  const supabase = getAdminClient()
  const { data, error } = await supabase.from('staff').select('*').eq('id', id).single()
  if (error) console.error('getTeacherProfile error:', error)
  return data
}

export async function updateTeacherProfile(id: string, payload: any) {
  const supabase = getAdminClient()
  const { error } = await supabase.from('staff').update(payload).eq('id', id)
  if (error) return { success: false, error: error.message }
  return { success: true }
}

export async function changeTeacherPassword(id: string, currentPass: string, newPass: string) {
  const supabase = getAdminClient()
  // Check current password
  const { data: staff, error: fetchError } = await supabase.from('staff').select('login_password').eq('id', id).single()
  if (fetchError || !staff) return { success: false, error: 'Teacher not found' }
  if (staff.login_password !== currentPass) return { success: false, error: 'Current password is incorrect' }

  // Update to new password
  const { error: updateError } = await supabase.from('staff').update({ login_password: newPass }).eq('id', id)
  if (updateError) return { success: false, error: updateError.message }
  return { success: true }
}

export async function getAssignedSubjects(school_id: string) {
  const supabase = getAdminClient()
  const { data, error } = await supabase.from('subjects')
    .select('id, subject_en, subject_bn, class_name, teacher_name')
    .eq('school_id', school_id)
    .order('class_name')
  if (error) console.error('getAssignedSubjects error:', error)
  return data
}

export async function getClasses(school_id: string) {
  const supabase = getAdminClient()
  const { data, error } = await supabase.from('class_sections')
    .select('class_name')
    .eq('school_id', school_id)
    .order('class_order')
  if (error) console.error('getClasses error:', error)
  return data
}

export async function getSections(school_id: string, class_name: string) {
  const supabase = getAdminClient()
  const { data, error } = await supabase.from('class_sections')
    .select('section_name')
    .eq('school_id', school_id)
    .eq('class_name', class_name)
    .order('class_order')
  if (error) console.error('getSections error:', error)
  return data
}

export async function getSubjects(school_id: string, class_name: string) {
  const supabase = getAdminClient()
  const { data, error } = await supabase.from('subjects')
    .select('*')
    .eq('school_id', school_id)
    .eq('class_name', class_name)
    .order('subject_en')
  if (error) console.error('getSubjects error:', error)
  return data
}

export async function getStudents(school_id: string, class_name?: string, section_name?: string) {
  const supabase = getAdminClient()
  let q = supabase.from('students').select('id, student_business_id, name_en, name_bn, roll, section_name')
    .eq('school_id', school_id)
    .eq('status', 'Active')
  
  if (class_name) q = q.eq('class_name', class_name)
  if (section_name) q = q.eq('section_name', section_name)
  
  q = q.order('roll')
  
  const { data, error } = await q
  if (error) console.error('getStudents error:', error)
  return data
}

// Attendance
export async function getAttendance(school_id: string, class_name: string, section_name: string, date: string) {
  const supabase = getAdminClient()
  const { data, error } = await supabase.from('attendance')
    .select('student_id, status')
    .eq('school_id', school_id)
    .eq('class_name', class_name)
    .eq('section_name', section_name)
    .eq('att_date', date)
  if (error) console.error('getAttendance error:', error)
  return data
}

export async function upsertAttendance(rows: any[]) {
  const supabase = getAdminClient()
  const { error } = await supabase.from('attendance').upsert(rows, { onConflict: 'school_id,att_date,student_id' })
  if (error) return { success: false, error: error.message }
  return { success: true }
}

// Marks
export async function getMarksSettings(school_id: string) {
  const supabase = getAdminClient()
  const [
    { data: years },
    { data: exams },
    { data: classes }
  ] = await Promise.all([
    supabase.from('academic_years').select('*').eq('school_id', school_id).order('year', { ascending: false }),
    supabase.from('exams').select('*').eq('school_id', school_id).order('name_en'),
    supabase.from('class_sections').select('class_name').eq('school_id', school_id).order('class_order')
  ])
  return { years, exams, classes }
}

export async function getExamMarks(school_id: string, class_name: string, section_name: string, subject_code: string, exam_name: string, year: string) {
  const supabase = getAdminClient()
  const { data, error } = await supabase.from('exam_marks').select('*')
    .eq('school_id', school_id)
    .eq('class_name', class_name)
    .eq('section_name', section_name)
    .eq('subject_code', subject_code)
    .eq('exam_name', exam_name)
    .eq('year', year)
  if (error) console.error('getExamMarks error:', error)
  return data
}

export async function saveExamMarks(
  school_id: string, class_name: string, section_name: string, 
  subject_code: string, exam_name: string, year: string, payload: any[]
) {
  const supabase = getAdminClient()
  // Delete existing marks first
  const { error: delErr } = await supabase.from('exam_marks').delete()
    .eq('school_id', school_id)
    .eq('class_name', class_name)
    .eq('section_name', section_name)
    .eq('subject_code', subject_code)
    .eq('exam_name', exam_name)
    .eq('year', year)
  
  if (delErr) return { success: false, error: delErr.message }

  if (payload.length > 0) {
    const { error: insErr } = await supabase.from('exam_marks').insert(payload)
    if (insErr) return { success: false, error: insErr.message }
  }
  
  return { success: true }
}

// Homework
export async function getHomework(school_id: string, class_name: string, section_name: string, date: string) {
  const supabase = getAdminClient()
  const { data, error } = await supabase.from('homework').select('*')
    .eq('school_id', school_id)
    .eq('class_name', class_name)
    .eq('section_name', section_name)
    .eq('homework_date', date)
  if (error) console.error('getHomework error:', error)
  return data
}

export async function saveHomework(school_id: string, class_name: string, section_name: string, date: string, payload: any[]) {
  const supabase = getAdminClient()
  
  const { error: delErr } = await supabase.from('homework').delete()
    .eq('school_id', school_id)
    .eq('class_name', class_name)
    .eq('section_name', section_name)
    .eq('homework_date', date)

  if (delErr) return { success: false, error: delErr.message }

  if (payload.length > 0) {
    const { error: insErr } = await supabase.from('homework').insert(payload)
    if (insErr) return { success: false, error: insErr.message }
  }

  return { success: true }
}
