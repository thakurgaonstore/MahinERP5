import React from 'react';

/**
 * Official Bangladesh Government Emblem / National Seal
 * Clean, lightweight, self-contained SVG graphic that never fails or causes 403 hotlink errors.
 */
export const BdGovtEmblem = ({ size = 68, className = '' }) => {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 100 100" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="গণপ্রজাতন্ত্রী বাংলাদেশ সরকার"
      style={{ display: 'inline-block', flexShrink: 0 }}
    >
      {/* Outer Circle (National Red) */}
      <circle cx="50" cy="50" r="48" fill="#DA291C" stroke="#F59E0B" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="43" fill="none" stroke="#FFFFFF" strokeWidth="1" strokeDasharray="3 2" />

      {/* Sheaf of Paddy (ধানের শীষ - Left & Right Wreath) */}
      <path 
        d="M 20 68 C 14 50 20 32 30 22 C 26 30 24 45 28 62 Z" 
        fill="#FDE047" 
      />
      <path 
        d="M 80 68 C 86 50 80 32 70 22 C 74 30 76 45 72 62 Z" 
        fill="#FDE047" 
      />
      
      {/* Three Connected Jute Leaves (শীর্ষে তিনটি পাটপাতা) */}
      <path d="M 50 14 C 47 22 47 28 50 32 C 53 28 53 22 50 14 Z" fill="#FDE047" />
      <path d="M 44 19 C 39 25 41 30 46 32 C 45 28 44 24 44 19 Z" fill="#FDE047" />
      <path d="M 56 19 C 61 25 59 30 54 32 C 55 28 56 24 56 19 Z" fill="#FDE047" />

      {/* Four 5-Pointed Stars (দুই পাশে দুটি করে চারটি তারকা) */}
      {/* Left Top Star */}
      <polygon points="34,26 35.5,30 39.5,30 36.5,32.5 37.5,36.5 34,34 30.5,36.5 31.5,32.5 28.5,30 32.5,30" fill="#FDE047" />
      {/* Left Bottom Star */}
      <polygon points="26,38 27.5,42 31.5,42 28.5,44.5 29.5,48.5 26,46 22.5,48.5 23.5,44.5 20.5,42 24.5,42" fill="#FDE047" />
      {/* Right Top Star */}
      <polygon points="66,26 67.5,30 71.5,30 68.5,32.5 69.5,36.5 66,34 62.5,36.5 63.5,32.5 60.5,30 64.5,30" fill="#FDE047" />
      {/* Right Bottom Star */}
      <polygon points="74,38 75.5,42 79.5,42 76.5,44.5 77.5,48.5 74,46 70.5,48.5 71.5,44.5 68.5,42 72.5,42" fill="#FDE047" />

      {/* Water Lily / Shapla in Center (পানিতে ভাসমান শাপলা) */}
      {/* Water Waves */}
      <path d="M 32 68 Q 41 64 50 68 Q 59 72 68 68" stroke="#FFFFFF" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M 36 73 Q 43 70 50 73 Q 57 76 64 73" stroke="#FFFFFF" strokeWidth="1.8" fill="none" strokeLinecap="round" />

      {/* Shapla Petals */}
      <path d="M 50 36 C 47 45 47 54 50 64 C 53 54 53 45 50 36 Z" fill="#FFFFFF" />
      <path d="M 43 43 C 39 49 41 57 49 63 C 46 56 44 49 43 43 Z" fill="#FFFFFF" />
      <path d="M 57 43 C 61 49 59 57 51 63 C 54 56 56 49 57 43 Z" fill="#FFFFFF" />
      <path d="M 36 51 C 33 55 35 61 46 64 C 41 59 38 55 36 51 Z" fill="#FFFFFF" />
      <path d="M 64 51 C 67 55 65 61 54 64 C 59 59 62 55 64 51 Z" fill="#FFFFFF" />

      {/* Inner Petal Accents */}
      <path d="M 50 42 C 48.5 48 48.5 54 50 60 C 51.5 54 51.5 48 50 42 Z" fill="#FDE047" opacity="0.8" />
    </svg>
  );
};

export default BdGovtEmblem;
