import React, { useState, useMemo } from 'react';
import { 
  MdSearch, 
  MdClear, 
  MdSchool, 
  MdWork, 
  MdGroups, 
  MdPerson, 
  MdPhone 
} from 'react-icons/md';
import styles from './DynamicTeachersDirectory.module.css';

const DynamicTeachersDirectory = ({
  teachers = [],
  showPhone = false,
  title = 'আমাদের শিক্ষক ও কর্মচারী পরিচিতি',
  subtitle = 'জ্ঞান, মূল্যবোধ ও দক্ষতার আলোয় শিক্ষার্থীদের ভবিষ্যৎ গড়ার নিবেদিতপ্রাণ কারিগর',
  isGovt = true
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'teachers' | 'staff'

  // Determine if a record is a teacher vs staff
  const isTeacher = (t) => {
    const role = (t.role || '').toLowerCase();
    const des = (t.designation || '').toLowerCase();
    return (
      role.includes('teacher') || 
      des.includes('শিক্ষক') || 
      des.includes('প্রধান') || 
      des.includes('অধ্যক্ষ') || 
      des.includes('মৌলভী') || 
      des.includes('পণ্ডিত') ||
      des.includes('প্রভাষক') ||
      des.includes('সহকারী') && !des.includes('অফিস') && !des.includes('হিসাব') && !des.includes('ল্যাব')
    );
  };

  // Filtered teachers list
  const filteredTeachers = useMemo(() => {
    let list = Array.isArray(teachers) ? [...teachers] : [];

    // 1. Tab Filter
    if (filterTab === 'teachers') {
      list = list.filter(t => isTeacher(t));
    } else if (filterTab === 'staff') {
      list = list.filter(t => !isTeacher(t));
    }

    // 2. Search Filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(t => {
        const nameBn = (t.nameBn || '').toLowerCase();
        const nameEn = (t.nameEn || '').toLowerCase();
        const designation = (t.designation || '').toLowerCase();
        const education = (t.education || '').toLowerCase();
        const dept = (t.department || '').toLowerCase();
        return (
          nameBn.includes(q) || 
          nameEn.includes(q) || 
          designation.includes(q) || 
          education.includes(q) || 
          dept.includes(q)
        );
      });
    }

    return list;
  }, [teachers, filterTab, searchQuery]);

  const teacherCount = useMemo(() => (teachers || []).filter(t => isTeacher(t)).length, [teachers]);
  const staffCount = useMemo(() => (teachers || []).filter(t => !isTeacher(t)).length, [teachers]);
  const totalCount = teachers?.length || 0;

  return (
    <div className={styles.container}>
      {/* 1. Hero Banner */}
      <div className={`${styles.heroBanner} ${!isGovt ? styles.heroBannerModern : ''}`}>
        <h2 className={styles.heroTitle}>{title}</h2>
        <p className={styles.heroSubtitle}>{subtitle}</p>
      </div>

      {/* 2. Interactive Filter & Search Bar */}
      <div className={styles.filterBar}>
        <div className={styles.tabButtons}>
          <button
            type="button"
            className={`${styles.tabBtn} ${filterTab === 'all' ? (isGovt ? styles.tabBtnActive : styles.tabBtnActiveModern) : ''}`}
            onClick={() => setFilterTab('all')}
          >
            <MdGroups /> সকল জনবল <span className={styles.badgeCount}>{totalCount}</span>
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${filterTab === 'teachers' ? (isGovt ? styles.tabBtnActive : styles.tabBtnActiveModern) : ''}`}
            onClick={() => setFilterTab('teachers')}
          >
            <MdSchool /> শিক্ষকবৃন্দ <span className={styles.badgeCount}>{teacherCount}</span>
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${filterTab === 'staff' ? (isGovt ? styles.tabBtnActive : styles.tabBtnActiveModern) : ''}`}
            onClick={() => setFilterTab('staff')}
          >
            <MdWork /> কর্মচারীবৃন্দ <span className={styles.badgeCount}>{staffCount}</span>
          </button>
        </div>

        <div className={styles.searchBox}>
          <MdSearch className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="নাম, পদবি বা বিষয় দিয়ে খুঁজুন..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className={styles.clearSearchBtn}
              onClick={() => setSearchQuery('')}
              title="অনুসন্ধান মুছুন"
            >
              <MdClear />
            </button>
          )}
        </div>
      </div>

      {/* 3. Cards Grid */}
      {filteredTeachers.length > 0 ? (
        <div className={styles.teachersGrid}>
          {filteredTeachers.map((t, idx) => {
            const isPrincipal = (t.designation || '').includes('প্রধান') || (t.designation || '').toLowerCase().includes('principal');
            const isStaffMember = !isTeacher(t);

            return (
              <div
                key={t.id || idx}
                className={`${styles.card} ${isPrincipal ? styles.cardPrincipal : ''}`}
              >
                {isPrincipal && (
                  <span className={styles.principalPill}>প্রধান শিক্ষক / অধ্যক্ষ</span>
                )}

                <div className={styles.avatarWrap}>
                  {t.imageUrl ? (
                    <img src={t.imageUrl} alt={t.nameBn || t.nameEn} className={styles.avatarImg} />
                  ) : (
                    <div className={styles.avatarPlaceholder}>
                      <MdPerson />
                    </div>
                  )}
                </div>

                <h3 className={styles.nameBn}>{t.nameBn || t.nameEn || 'নাম উল্লেখ নেই'}</h3>
                {t.nameEn && t.nameBn && (
                  <p className={styles.nameEn}>{t.nameEn}</p>
                )}

                <div
                  className={`${styles.designationBadge} ${
                    isPrincipal 
                      ? styles.designationBadgePrincipal 
                      : (isStaffMember ? styles.designationBadgeStaff : '')
                  }`}
                >
                  {t.designation || (isStaffMember ? 'কর্মচারী' : 'সহকারী শিক্ষক')}
                </div>

                {t.department && (
                  <span className={styles.departmentBadge}>
                    বিষয়: {t.department}
                  </span>
                )}

                {t.education && (
                  <div className={styles.education} title={t.education}>
                    🎓 {t.education}
                  </div>
                )}

                {showPhone && t.phone && (
                  <a href={`tel:${t.phone}`} className={styles.phoneBtn} title="সরাসরি কল করুন">
                    <MdPhone /> {t.phone}
                  </a>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className={styles.emptyState}>
          <div className={styles.emptyStateIcon}>🔍</div>
          <h3>কোনো শিক্ষক বা কর্মচারীর তথ্য পাওয়া যায়নি</h3>
          <p>আপনার অনুসন্ধানের সাথে মিলে এমন কোনো নাম বা পদবি নেই।</p>
          {(searchQuery || filterTab !== 'all') && (
            <button
              type="button"
              className={styles.resetBtn}
              onClick={() => {
                setSearchQuery('');
                setFilterTab('all');
              }}
            >
              সকল দেখুন
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default DynamicTeachersDirectory;
