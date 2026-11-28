import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Teacher Portal - Mahin ERP',
    short_name: 'Teacher Portal',
    description: 'Teacher portal for managing attendance, marks, and more.',
    start_url: '/teacher',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#3b82f6', // blue-500
    icons: [
      {
        src: '/teacher-icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/teacher-icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  }
}
