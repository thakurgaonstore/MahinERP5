import React from 'react';

const PageLoader = ({ text = 'লোড হচ্ছে...' }) => {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '60vh',
      width: '100%',
      padding: '40px 20px',
      color: '#2563eb'
    }}>
      <div style={{
        width: '40px',
        height: '40px',
        border: '3.5px solid #e2e8f0',
        borderTopColor: '#2563eb',
        borderRadius: '50%',
        animation: 'mahinSpinner 0.75s linear infinite'
      }} />
      <span style={{
        marginTop: '14px',
        fontSize: '13px',
        color: '#64748b',
        fontWeight: '600',
        letterSpacing: '0.3px'
      }}>
        {text}
      </span>
      <style>{`
        @keyframes mahinSpinner {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default PageLoader;
