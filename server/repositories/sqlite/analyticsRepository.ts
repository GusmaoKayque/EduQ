import type Database from 'better-sqlite3';

export interface AdminDashboardStats {
  totalUsers: number;
  activeUsersToday: number;
  totalQuestions: number;
  activeQuestions: number;
  draftQuestions: number;
  answeredToday: number;
  reviewQueueCount: number;
  recentActivity: Array<{
    id: string;
    actorEmail: string | null;
    action: string;
    targetType: string | null;
    targetId: string | null;
    details: Record<string, unknown>;
    createdAt: number;
  }>;
}

export interface StudentPerformanceStats {
  totalAnswered: number;
  totalCorrect: number;
  accuracyPct: number;
  avgTimeSeconds: number;
  weeklyEvolution: {
    '7d': { labels: string[]; values: number[]; solved: number; accuracy: string; avgTime: string; delta: string };
    '30d': { labels: string[]; values: number[]; solved: number; accuracy: string; avgTime: string; delta: string };
    'all': { labels: string[]; values: number[]; solved: number; accuracy: string; avgTime: string; delta: string };
  };
  bySpecialty: Array<{
    specialty: string;
    total: number;
    correct: number;
    accuracyPct: number;
  }>;
  heatmap21d: number[];
  weakestTopic: {
    topic: string;
    specialty: string;
    accuracyPct: number;
    questionIds: string[];
  } | null;
}

function startOfDay(date: Date): number {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function formatSeconds(sec: number): string {
  if (!sec || sec <= 0) return '0m 00s';
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export interface IntegrityCheckResult {
  checkedAt: number;
  totalQuestions: number;
  activeQuestions: number;
  questionsWithoutSpecialty: number;
  invalidCorrectOptionCount: number;
  duplicateIdsCount: number;
  duplicateOptionsCount: number;
  emptyStemCount: number;
  usersWithoutRoleCount: number;
  incompleteAltExplanationsCount: number;
  healthy: boolean;
}

export class SqliteAnalyticsRepository {
  constructor(private readonly db: Database.Database) {}

  runDataIntegrityChecks(): IntegrityCheckResult {
    const totalQuestions = (
      this.db.prepare('SELECT COUNT(*) as c FROM questions').get() as { c: number }
    ).c;
    const activeQuestions = (
      this.db.prepare("SELECT COUNT(*) as c FROM questions WHERE status = 'active'").get() as {
        c: number;
      }
    ).c;
    const questionsWithoutSpecialty = (
      this.db
        .prepare(
          "SELECT COUNT(*) as c FROM questions WHERE specialty_id IS NULL OR TRIM(specialty_id) = '' OR specialty_name IS NULL OR TRIM(specialty_name) = ''"
        )
        .get() as { c: number }
    ).c;
    const emptyStemCount = (
      this.db
        .prepare("SELECT COUNT(*) as c FROM questions WHERE stem IS NULL OR TRIM(stem) = ''")
        .get() as { c: number }
    ).c;
    const duplicateIdsCount = (
      this.db
        .prepare('SELECT COUNT(*) as c FROM (SELECT id FROM questions GROUP BY id HAVING COUNT(*) > 1)')
        .get() as { c: number }
    ).c;
    const usersWithoutRoleCount = (
      this.db
        .prepare(
          "SELECT COUNT(*) as c FROM users WHERE role IS NULL OR role NOT IN ('admin','editor','moderador','aluno')"
        )
        .get() as { c: number }
    ).c;

    const rows = this.db
      .prepare('SELECT options_json, correct_option_id, alternative_explanations_json FROM questions')
      .all() as Array<{
      options_json: string;
      correct_option_id: string;
      alternative_explanations_json: string;
    }>;

    let invalidCorrectOptionCount = 0;
    let duplicateOptionsCount = 0;
    let incompleteAltExplanationsCount = 0;

    for (const r of rows) {
      let opts: Array<{ id: string; text: string }> = [];
      let altExp: Record<string, string> = {};
      try {
        opts = JSON.parse(r.options_json);
      } catch {
        opts = [];
      }
      try {
        altExp = JSON.parse(r.alternative_explanations_json || '{}');
      } catch {
        altExp = {};
      }

      if (opts.length < 4 || opts.length > 5 || !opts.some((o) => o.id === r.correct_option_id)) {
        invalidCorrectOptionCount += 1;
      }
      const normTexts = opts.map((o) => String(o.text || '').trim().toLowerCase());
      if (new Set(normTexts).size !== normTexts.length) {
        duplicateOptionsCount += 1;
      }
      const explainedCount = opts.filter((o) => Boolean(altExp[o.id]?.trim())).length;
      if (explainedCount < opts.length) {
        incompleteAltExplanationsCount += 1;
      }
    }

    const healthy =
      questionsWithoutSpecialty === 0 &&
      invalidCorrectOptionCount === 0 &&
      duplicateIdsCount === 0 &&
      duplicateOptionsCount === 0 &&
      emptyStemCount === 0 &&
      usersWithoutRoleCount === 0;

    return {
      checkedAt: Date.now(),
      totalQuestions,
      activeQuestions,
      questionsWithoutSpecialty,
      invalidCorrectOptionCount,
      duplicateIdsCount,
      duplicateOptionsCount,
      emptyStemCount,
      usersWithoutRoleCount,
      incompleteAltExplanationsCount,
      healthy,
    };
  }

  getAdminDashboard(): AdminDashboardStats {
    const todayStart = startOfDay(new Date());

    const totalUsers = (
      this.db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }
    ).c;

    const activeUsersToday = (
      this.db
        .prepare(
          `SELECT COUNT(DISTINCT id) as c FROM (
            SELECT id FROM users WHERE last_active_at >= ?
            UNION
            SELECT user_id as id FROM user_answers WHERE answered_at >= ?
          )`
        )
        .get(todayStart, todayStart) as { c: number }
    ).c;

    const totalQuestions = (
      this.db.prepare('SELECT COUNT(*) as c FROM questions').get() as { c: number }
    ).c;

    const activeQuestions = (
      this.db.prepare("SELECT COUNT(*) as c FROM questions WHERE status = 'active'").get() as {
        c: number;
      }
    ).c;

    const draftQuestions = (
      this.db.prepare("SELECT COUNT(*) as c FROM questions WHERE status = 'draft'").get() as {
        c: number;
      }
    ).c;

    const answeredToday = (
      this.db
        .prepare('SELECT COUNT(*) as c FROM user_answers WHERE answered_at >= ?')
        .get(todayStart) as { c: number }
    ).c;

    const reviewQuestions = (
      this.db.prepare("SELECT COUNT(*) as c FROM questions WHERE status = 'review'").get() as {
        c: number;
      }
    ).c;

    const pendingReports = (
      this.db
        .prepare("SELECT COUNT(*) as c FROM question_reports WHERE status = 'pending'")
        .get() as { c: number }
    ).c;

    const auditRows = this.db
      .prepare(
        `SELECT id, actor_email, action, target_type, target_id, details_json, created_at
         FROM audit_logs ORDER BY created_at DESC LIMIT 12`
      )
      .all() as Array<{
      id: string;
      actor_email: string | null;
      action: string;
      target_type: string | null;
      target_id: string | null;
      details_json: string;
      created_at: number;
    }>;

    return {
      totalUsers,
      activeUsersToday,
      totalQuestions,
      activeQuestions,
      draftQuestions,
      answeredToday,
      reviewQueueCount: reviewQuestions + pendingReports,
      recentActivity: auditRows.map((r) => {
        let details: Record<string, unknown> = {};
        try {
          details = JSON.parse(r.details_json);
        } catch {
          details = {};
        }
        return {
          id: r.id,
          actorEmail: r.actor_email,
          action: r.action,
          targetType: r.target_type,
          targetId: r.target_id,
          details,
          createdAt: r.created_at,
        };
      }),
    };
  }

  getUserSummaryStats(userId: string): {
    answeredCount: number;
    correctCount: number;
    accuracyPct: number;
    favoritesCount: number;
    errorsCount: number;
    notesCount: number;
  } {
    const ans = this.db
      .prepare(
        `SELECT COUNT(*) as total, COALESCE(SUM(is_correct), 0) as correct
         FROM user_answers WHERE user_id = ?`
      )
      .get(userId) as { total: number; correct: number };
    const favs = (
      this.db
        .prepare('SELECT COUNT(*) as c FROM user_favorites WHERE user_id = ?')
        .get(userId) as { c: number }
    ).c;
    const errs = (
      this.db
        .prepare('SELECT COUNT(*) as c FROM user_errors WHERE user_id = ?')
        .get(userId) as { c: number }
    ).c;
    const notes = (
      this.db
        .prepare('SELECT COUNT(*) as c FROM user_notes WHERE user_id = ?')
        .get(userId) as { c: number }
    ).c;

    return {
      answeredCount: ans.total,
      correctCount: ans.correct,
      accuracyPct: ans.total > 0 ? Math.round((ans.correct / ans.total) * 100) : 0,
      favoritesCount: favs,
      errorsCount: errs,
      notesCount: notes,
    };
  }

  getStudentPerformance(userId: string, examSlug?: string): StudentPerformanceStats {
    const cleanExam = examSlug && examSlug !== 'all' && examSlug !== 'ainda-nao-sei' ? examSlug.trim().toLowerCase() : null;
    const examClause = cleanExam
      ? cleanExam === 'general' || cleanExam === 'unclassified'
        ? "AND json_array_length(COALESCE(q.exams, '[]')) = 0"
        : 'AND EXISTS (SELECT 1 FROM json_each(COALESCE(q.exams, \'[]\')) WHERE json_each.value = ?)'
      : '';
    const args: unknown[] = cleanExam && cleanExam !== 'general' && cleanExam !== 'unclassified'
      ? [userId, cleanExam]
      : [userId];

    const rows = this.db
      .prepare(
        `SELECT ua.question_id, ua.is_correct, ua.time_spent_seconds, ua.answered_at,
                q.specialty_name, q.topic
         FROM user_answers ua
         LEFT JOIN questions q ON q.id = ua.question_id
         WHERE ua.user_id = ? ${examClause}
         ORDER BY ua.answered_at ASC`
      )
      .all(...args) as Array<{
      question_id: string;
      is_correct: number;
      time_spent_seconds: number;
      answered_at: number;
      specialty_name: string | null;
      topic: string | null;
    }>;

    const totalAnswered = rows.length;
    const totalCorrect = rows.filter((r) => r.is_correct === 1).length;
    const accuracyPct = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;
    const avgTimeSeconds =
      totalAnswered > 0
        ? Math.round(rows.reduce((acc, r) => acc + r.time_spent_seconds, 0) / totalAnswered)
        : 0;

    const now = new Date();
    const todayMs = startOfDay(now);

    const buildPeriod = (daysBack: number | null) => {
      const cutoff = daysBack ? todayMs - (daysBack - 1) * 86400000 : 0;
      const slice = rows.filter((r) => r.answered_at >= cutoff);
      const solved = slice.length;
      const correct = slice.filter((r) => r.is_correct === 1).length;
      const acc = solved > 0 ? Math.round((correct / solved) * 100) : 0;
      const avg =
        solved > 0
          ? Math.round(slice.reduce((s, r) => s + r.time_spent_seconds, 0) / solved)
          : 0;

      // Build 7 buckets for the SVG line chart
      const bucketCount = daysBack === 30 ? 6 : 7;
      const spanDays = daysBack || 28;
      const stepDays = Math.max(1, Math.floor(spanDays / bucketCount));
      const labels: string[] = [];
      const values: number[] = [];

      for (let i = bucketCount - 1; i >= 0; i--) {
        const end = todayMs - i * stepDays * 86400000 + 86400000;
        const start = end - stepDays * 86400000;
        const bucketRows = slice.filter((r) => r.answered_at >= start && r.answered_at < end);
        const dt = new Date(start);
        const label =
          daysBack === 7
            ? ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][dt.getDay()]
            : `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
        labels.push(label);
        if (bucketRows.length > 0) {
          const bOk = bucketRows.filter((r) => r.is_correct === 1).length;
          values.push(Math.round((bOk / bucketRows.length) * 100));
        } else {
          values.push(values.length > 0 ? values[values.length - 1] : acc);
        }
      }

      const firstVal = values[0] ?? 0;
      const lastVal = values[values.length - 1] ?? 0;
      const diff = lastVal - firstVal;
      const delta =
        solved === 0
          ? 'Sem respostas no período'
          : diff >= 0
          ? `+${diff}% no período`
          : `${diff}% no período`;

      return {
        labels,
        values,
        solved,
        accuracy: `${acc}%`,
        avgTime: formatSeconds(avg),
        delta,
      };
    };

    // By specialty
    const specMap = new Map<string, { total: number; correct: number }>();
    const topicMap = new Map<string, { specialty: string; total: number; correct: number; ids: string[] }>();

    for (const r of rows) {
      const spec = r.specialty_name || 'Geral';
      const entry = specMap.get(spec) || { total: 0, correct: 0 };
      entry.total += 1;
      if (r.is_correct === 1) entry.correct += 1;
      specMap.set(spec, entry);

      if (r.topic) {
        const key = `${spec}::${r.topic}`;
        const tEntry = topicMap.get(key) || { specialty: spec, total: 0, correct: 0, ids: [] };
        tEntry.total += 1;
        if (r.is_correct === 1) tEntry.correct += 1;
        tEntry.ids.push(r.question_id);
        topicMap.set(key, tEntry);
      }
    }

    const bySpecialty = Array.from(specMap.entries())
      .map(([specialty, s]) => ({
        specialty,
        total: s.total,
        correct: s.correct,
        accuracyPct: Math.round((s.correct / s.total) * 100),
      }))
      .sort((a, b) => b.accuracyPct - a.accuracyPct);

    // 21-day heatmap
    const heatmap21d: number[] = [];
    for (let i = 20; i >= 0; i--) {
      const dayStart = todayMs - i * 86400000;
      const dayEnd = dayStart + 86400000;
      const count = rows.filter((r) => r.answered_at >= dayStart && r.answered_at < dayEnd).length;
      heatmap21d.push(count);
    }

    let weakestTopic: StudentPerformanceStats['weakestTopic'] = null;
    for (const [key, val] of topicMap.entries()) {
      const pct = Math.round((val.correct / val.total) * 100);
      const topic = key.split('::')[1] || val.specialty;
      if (!weakestTopic || pct < weakestTopic.accuracyPct) {
        weakestTopic = {
          topic,
          specialty: val.specialty,
          accuracyPct: pct,
          questionIds: val.ids,
        };
      }
    }

    return {
      totalAnswered,
      totalCorrect,
      accuracyPct,
      avgTimeSeconds,
      weeklyEvolution: {
        '7d': buildPeriod(7),
        '30d': buildPeriod(30),
        all: buildPeriod(null),
      },
      bySpecialty,
      heatmap21d,
      weakestTopic,
    };
  }
}
