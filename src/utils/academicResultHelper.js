const normStr = (val) => String(val ?? '').trim();
const normLower = (val) => normStr(val).toLowerCase();

/**
 * Group an array of Firestore mark documents by student identifiers
 * (studentRegId, studentId, document-level roll fallback) for O(1) lookup.
 */
export function groupMarksByStudent(markDocs = []) {
  const byKey = {};
  markDocs.forEach((m) => {
    const keys = [normStr(m.studentRegId), normStr(m.studentId)].filter(Boolean);
    keys.forEach((k) => {
      if (!byKey[k]) byKey[k] = [];
      byKey[k].push(m);
    });
  });
  return byKey;
}

/**
 * Retrieve saved marks array for a given student from a grouped marks map.
 */
export function getMarksListForStudent(student, marksByKey = {}) {
  if (!student) return [];
  const candidates = [normStr(student.aRegId), normStr(student.id)].filter(Boolean);
  for (const key of candidates) {
    if (Array.isArray(marksByKey[key]) && marksByKey[key].length > 0) {
      return marksByKey[key];
    }
  }
  return [];
}

/**
 * Resolve a student's class, section, roll, and year for a requested academic year.
 * Accounts for multi-year promotions stored in `student.academicHistory` as well as
 * class metadata already saved in that year's `marks` documents.
 */
export function resolveStudentProfileForYear(student, targetYear, yearMarksForStudent = []) {
  if (!student) {
    return { aClass: '', aSection: '', aRoll: '', aYear: normStr(targetYear), resolvedFromHistory: false };
  }

  const y = normStr(targetYear);
  const curYear = normStr(student.aYear);
  const curClass = normStr(student.aClass);
  const curSection = normStr(student.aSection);
  const curRoll = normStr(student.aRoll);
  const hist = Array.isArray(student.academicHistory) ? student.academicHistory : [];

  const markWithClass = Array.isArray(yearMarksForStudent)
    ? yearMarksForStudent.find((m) => normStr(m?.class))
    : null;
  const markClass = normStr(markWithClass?.class);
  const markSection = normStr(markWithClass?.section);

  // 1. Target year matches student's current active year (or no target year given)
  if (!y || (curYear && curYear === y)) {
    return {
      aClass: curClass,
      aSection: curSection,
      aRoll: curRoll,
      aYear: curYear || y,
      resolvedFromHistory: false
    };
  }

  // 2. Match exact `fromYear === targetYear` in academicHistory
  const fromMatches = hist.filter((h) => normStr(h?.fromYear) === y);
  if (fromMatches.length > 0) {
    const exactMarkMatch = markClass
      ? fromMatches.find((h) => normLower(h.fromClass) === normLower(markClass))
      : null;
    const chosen = exactMarkMatch || fromMatches[0];
    return {
      aClass: normStr(chosen.fromClass) || markClass || curClass,
      aSection: normStr(chosen.fromSection) || markSection || '',
      aRoll: normStr(chosen.fromRoll) || curRoll,
      aYear: y,
      resolvedFromHistory: true
    };
  }

  // 3. Match `toYear === targetYear` in academicHistory (e.g. promoted into y, before/without a subsequent fromYear entry)
  const toMatches = hist.filter((h) => normStr(h?.toYear) === y);
  if (toMatches.length > 0) {
    const chosen = markClass
      ? toMatches.find((h) => normLower(h.toClass) === normLower(markClass)) || toMatches[toMatches.length - 1]
      : toMatches[toMatches.length - 1];
    // Look ahead to see if there's a later promotion whose fromClass equals chosen.toClass to grab its roll
    const nextIdx = hist.indexOf(chosen) + 1;
    const nextEntry = nextIdx > 0 && nextIdx < hist.length ? hist[nextIdx] : null;
    const rollFromNext =
      nextEntry && normLower(nextEntry.fromClass) === normLower(chosen.toClass)
        ? normStr(nextEntry.fromRoll)
        : '';

    return {
      aClass: normStr(chosen.toClass) || markClass || curClass,
      aSection: normStr(chosen.toSection) || markSection || curSection,
      aRoll: rollFromNext || curRoll,
      aYear: y,
      resolvedFromHistory: normLower(chosen.toClass) !== normLower(curClass) || curYear !== y
    };
  }

  // 4. Marks exist in `targetYear` with an explicit `class` (handles legacy/manual promotions where fromYear was missing or wrong)
  if (markClass) {
    const histByClass = hist.find((h) => normLower(h?.fromClass) === normLower(markClass));
    return {
      aClass: markClass,
      aSection: normStr(histByClass?.fromSection) || markSection || curSection,
      aRoll: normStr(histByClass?.fromRoll) || curRoll,
      aYear: y,
      resolvedFromHistory: normLower(markClass) !== normLower(curClass) || Boolean(histByClass)
    };
  }

  // 5. Fallback heuristic when searching an earlier year than `student.aYear` and history exists without exact year match
  const yNum = Number(y);
  const curNum = Number(curYear);
  if (y && curYear && !Number.isNaN(yNum) && !Number.isNaN(curNum) && yNum < curNum && hist.length > 0) {
    const firstHist = hist[0];
    if (
      normStr(firstHist.fromYear) === normStr(firstHist.toYear) &&
      Number(firstHist.toYear) === yNum + 1
    ) {
      return {
        aClass: normStr(firstHist.fromClass) || curClass,
        aSection: normStr(firstHist.fromSection) || '',
        aRoll: normStr(firstHist.fromRoll) || curRoll,
        aYear: y,
        resolvedFromHistory: true
      };
    }
  }

  // 6. Default: student hasn't been promoted past targetYear (or has no history)
  return {
    aClass: curClass,
    aSection: curSection,
    aRoll: curRoll,
    aYear: y || curYear,
    resolvedFromHistory: false
  };
}

/**
 * Determine if a student belonged to the requested academic year cohort.
 * Prevents brand-new students admitted in 2027 (aYear=2027, no history, no 2026 marks)
 * from polluting 2026 class tabulation sheets.
 */
export function wasStudentEnrolledInYear(student, targetYear, resolved, yearMarksForStudent = []) {
  const y = normStr(targetYear);
  const curYear = normStr(student?.aYear);
  if (!y || !curYear) return true;

  const yNum = Number(y);
  const curNum = Number(curYear);
  if (!Number.isNaN(yNum) && !Number.isNaN(curNum) && curNum !== yNum) {
    if (resolved?.resolvedFromHistory) return true;
    if (Array.isArray(yearMarksForStudent) && yearMarksForStudent.length > 0) return true;
    return false;
  }
  return true;
}

/**
 * Return ordered unique class names from `Academic Settings -> classes`
 * (handles duplicate rows created for different sections like Play-A and Play-B).
 */
export function getUniqueClassNames(classesList = []) {
  const seen = new Set();
  const names = [];
  if (!Array.isArray(classesList)) return names;
  classesList.forEach((c) => {
    const name = normStr(typeof c === 'string' ? c : c?.name);
    if (!name) return;
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      names.push(name);
    }
  });
  return names;
}

/**
 * Aggregate all unique sections for a class across all rows in `classesList`
 * (supports both comma-separated `"A, B"` and separate rows `"A"` & `"B"`).
 */
export function getSectionsForClass(classesList = [], className = '') {
  const target = normLower(className);
  if (!target || !Array.isArray(classesList)) return [];
  const seen = new Set();
  const sections = [];
  classesList.forEach((c) => {
    const name = normLower(typeof c === 'string' ? c : c?.name);
    if (name !== target) return;
    const rawSec = normStr(typeof c === 'object' ? c?.section : '');
    if (!rawSec) return;
    rawSec.split(',').forEach((part) => {
      const sec = part.trim();
      if (!sec) return;
      const key = sec.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        sections.push(sec);
      }
    });
  });
  return sections;
}

/**
 * Filter all school students to those belonging to `(className, sectionName)` in `targetYear`,
 * returning shallow copies whose `aClass`, `aSection`, `aRoll`, and `aYear` reflect that year.
 */
export function filterAndResolveClassStudentsForYear(
  allStudents = [],
  className = '',
  sectionName = '',
  targetYear = '',
  marksByKey = {},
  { allowEmptySection = false } = {}
) {
  const targetClassNorm = normLower(className);
  const targetSecNorm = normLower(sectionName);
  const resolvedList = [];

  allStudents.forEach((s) => {
    const sMarks = getMarksListForStudent(s, marksByKey);
    const resolved = resolveStudentProfileForYear(s, targetYear, sMarks);

    if (!wasStudentEnrolledInYear(s, targetYear, resolved, sMarks)) return;
    if (targetClassNorm && normLower(resolved.aClass) !== targetClassNorm) return;

    if (targetSecNorm && targetSecNorm !== 'all') {
      const resolvedSecNorm = normLower(resolved.aSection);
      if (allowEmptySection) {
        if (resolvedSecNorm && resolvedSecNorm !== 'all' && resolvedSecNorm !== targetSecNorm) return;
      } else if (resolvedSecNorm !== targetSecNorm) {
        return;
      }
    }

    resolvedList.push({
      ...s,
      aClass: resolved.aClass,
      aSection: resolved.aSection,
      aRoll: resolved.aRoll,
      aYear: resolved.aYear,
      _resolvedFromHistory: resolved.resolvedFromHistory
    });
  });

  return resolvedList;
}

/**
 * Build sorted list of unique academic years from academic settings, student history, and saved marks.
 */
export function collectAvailableAcademicYears({
  academicSettingsYears = [],
  currentYear = '',
  student = null,
  marksDocs = []
} = {}) {
  const yearSet = new Set();
  const addYear = (val) => {
    const s = normStr(val);
    if (s) yearSet.add(s);
  };

  if (Array.isArray(academicSettingsYears)) academicSettingsYears.forEach(addYear);
  addYear(currentYear);

  if (student) {
    addYear(student.aYear);
    if (Array.isArray(student.academicHistory)) {
      student.academicHistory.forEach((h) => {
        addYear(h?.fromYear);
        addYear(h?.toYear);
      });
    }
  }

  if (Array.isArray(marksDocs)) {
    marksDocs.forEach((m) => addYear(m?.year));
  }

  return Array.from(yearSet).sort((a, b) => (Number(b) || 0) - (Number(a) || 0));
}
