import React from 'react';
import { useNavigate } from 'react-router-dom';

const AccessDenied = () => {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #0f172a, #1e293b)',
      fontFamily: "'Inter', sans-serif",
      padding: '20px',
      boxSizing: 'border-box'
    }}>
      <div style={{
        background: '#ffffff',
        borderRadius: '24px',
        padding: '45px 35px',
        maxWidth: '440px',
        width: '100%',
        textAlign: 'center',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
        borderTop: '6px solid #ef4444',
        position: 'relative'
      }}>
        {/* Security Badge Icon */}
        <div style={{
          width: '80px',
          height: '80px',
          borderRadius: '50%',
          background: '#fee2e2',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 20px',
          fontSize: '38px',
          color: '#dc2626',
          boxShadow: '0 8px 16px rgba(239, 68, 68, 0.15)'
        }}>
          🚫
        </div>

        {/* 403 Status Code Badge */}
        <span style={{
          display: 'inline-block',
          padding: '4px 14px',
          background: '#fee2e2',
          color: '#b91c1c',
          borderRadius: '20px',
          fontSize: '13px',
          fontWeight: '700',
          letterSpacing: '0.5px',
          marginBottom: '14px'
        }}>
          403 FORBIDDEN
        </span>

        {/* Heading */}
        <h2 style={{
          margin: '0 0 12px',
          color: '#0f172a',
          fontSize: '22px',
          fontWeight: '800'
        }}>
          অননুমোদিত প্রবেশাধিকার
        </h2>

        {/* Exact User Requested Message */}
        <p style={{
          color: '#dc2626',
          fontSize: '17px',
          fontWeight: '700',
          margin: '0 0 14px',
          lineHeight: '1.4'
        }}>
          আপনি এই সিস্টেমের জন্য অনুমোদিত নন।
        </p>

        {/* Explanation */}
        <p style={{
          color: '#64748b',
          fontSize: '14px',
          lineHeight: '1.6',
          margin: '0 0 28px'
        }}>
          নিরাপত্তাজনিত কারণে সাধারণ <code>/login</code> লিংক থেকে প্রবেশ বন্ধ রাখা হয়েছে। অনুগ্রহ করে আপনার প্রতিষ্ঠানের নির্ধারিত সঠিক পোর্টাল লিঙ্ক ব্যবহার করুন।
        </p>

        {/* Return Button */}
        <button
          onClick={() => navigate('/')}
          style={{
            width: '100%',
            padding: '13px 20px',
            background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
            color: '#ffffff',
            border: 'none',
            borderRadius: '12px',
            fontSize: '15px',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)'
          }}
          onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
          onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
        >
          হোম পেজে ফিরে যান
        </button>

        {/* Footer Security Note */}
        <div style={{
          marginTop: '25px',
          paddingTop: '18px',
          borderTop: '1px solid #f1f5f9',
          fontSize: '12px',
          color: '#94a3b8'
        }}>
          🔒 Mahin ERP Enterprise Security Protection
        </div>
      </div>
    </div>
  );
};

export default AccessDenied;
