'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { 
  MdHome, 
  MdCheckCircle, 
  MdGrade, 
  MdMenuBook, 
  MdSettings,
  MdLogout
} from 'react-icons/md'

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const isLoginPage = pathname === '/teacher/login'
  const [teacher, setTeacher] = useState<any>(null)
  const [loading, setLoading] = useState(!isLoginPage)

  useEffect(() => {
    // Register Service Worker for PWA
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(console.error)
    }

    if (isLoginPage) return
    const auth = localStorage.getItem('teacher_auth')
    if (!auth) {
      router.push('/teacher/login')
    } else {
      setTeacher(JSON.parse(auth))
      setLoading(false)
    }
  }, [pathname, router, isLoginPage])

  const handleLogout = () => {
    localStorage.removeItem('teacher_auth')
    router.push('/teacher/login')
  }

  if (isLoginPage) {
    return <div className="h-full w-full">{children}</div>
  }

  if (loading) return <div className="flex h-screen items-center justify-center bg-blue-50 text-blue-500 font-bold">Loading Portal...</div>

  const navItems = [
    { label: 'Home', href: '/teacher', icon: <MdHome className="text-[26px]" />, activeColor: 'text-blue-500', dotColor: 'bg-blue-500', glow: 'shadow-[0_0_8px_rgba(59,130,246,0.5)]' },
    { label: 'Attendance', href: '/teacher/attendance', icon: <MdCheckCircle className="text-[26px]" />, activeColor: 'text-emerald-500', dotColor: 'bg-emerald-500', glow: 'shadow-[0_0_8px_rgba(16,185,129,0.5)]' },
    { label: 'Marks', href: '/teacher/marks', icon: <MdGrade className="text-[26px]" />, activeColor: 'text-fuchsia-500', dotColor: 'bg-fuchsia-500', glow: 'shadow-[0_0_8px_rgba(217,70,239,0.5)]' },
    { label: 'Homework', href: '/teacher/homework', icon: <MdMenuBook className="text-[26px]" />, activeColor: 'text-orange-500', dotColor: 'bg-orange-500', glow: 'shadow-[0_0_8px_rgba(249,115,22,0.5)]' },
    { label: 'Settings', href: '/teacher/settings', icon: <MdSettings className="text-[26px]" />, activeColor: 'text-indigo-500', dotColor: 'bg-indigo-500', glow: 'shadow-[0_0_8px_rgba(99,102,241,0.5)]' },
  ]

  return (
    <div className="flex h-screen w-full flex-col bg-[#f8fafc] overflow-hidden font-sans">
      {/* Top App Bar */}
      <header className="flex h-[68px] shrink-0 items-center justify-between bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-5 text-white shadow-lg z-10 rounded-b-[20px] relative">
        <div className="absolute inset-0 bg-white/10 rounded-b-[20px] pointer-events-none" />
        <div className="flex items-center gap-3 z-10">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 backdrop-blur-md shadow-inner text-xl">
            👨‍🏫
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight leading-tight">Teacher Portal</h1>
            <p className="text-[11px] font-medium text-purple-100 opacity-90">{teacher?.school_name || 'Welcome back!'}</p>
          </div>
        </div>
        <button 
          onClick={handleLogout}
          className="z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md hover:bg-white/20 transition-all hover:scale-105 active:scale-95 shadow-sm"
          title="Logout"
        >
          <MdLogout className="text-xl ml-1" />
        </button>
      </header>

      {/* Main Content (Scrollable) */}
      <main className="flex-1 overflow-y-auto pb-[70px] relative custom-scroll">
        <style dangerouslySetInnerHTML={{ __html: `
          .custom-scroll::-webkit-scrollbar { display: none; }
          .custom-scroll { -ms-overflow-style: none; scrollbar-width: none; }
        ` }} />
        {children}
      </main>

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 p-3 z-20 pb-safe pointer-events-none">
        <nav className="mx-auto flex h-[70px] max-w-md items-center justify-between rounded-2xl bg-white/90 px-2 shadow-[0_8px_30px_rgb(0,0,0,0.12)] backdrop-blur-xl border border-white/50 pointer-events-auto">
          {navItems.map(item => {
            const isActive = pathname === item.href
            return (
              <Link 
                key={item.href}
                href={item.href}
                className={`relative flex flex-1 flex-col items-center justify-center gap-1.5 transition-all duration-300 ${
                  isActive ? `${item.activeColor} scale-105 opacity-100` : `${item.activeColor} opacity-50 hover:opacity-80`
                }`}
              >
                {isActive && (
                  <div className={`absolute -top-3 left-1/2 h-1.5 w-10 -translate-x-1/2 rounded-full ${item.dotColor} ${item.glow}`} />
                )}
                <div className={`flex items-center justify-center transition-transform duration-300 ${isActive ? 'translate-y-[-2px]' : ''}`}>
                  {item.icon}
                </div>
                <span className={`text-[10px] tracking-wide transition-all duration-300 ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </Link>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
