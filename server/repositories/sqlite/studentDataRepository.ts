import type Database from 'better-sqlite3';
import type {
  StudentAnswerRecord,
  StudentDataRepository,
  StudentNoteRecord,
  StudentStateSnapshot,
} from '../types.js';

export class SqliteStudentDataRepository implements StudentDataRepository {
  constructor(private readonly db: Database.Database) {}

  getSnapshot(userId: string): StudentStateSnapshot {
    const answerRows = this.db
      .prepare(
        `SELECT question_id, selected_letter, is_correct, time_spent_seconds, answered_at
         FROM user_answers WHERE user_id = ?`
      )
      .all(userId) as Array<{
      question_id: string;
      selected_letter: string;
      is_correct: number;
      time_spent_seconds: number;
      answered_at: number;
    }>;

    const answers: Record<string, StudentAnswerRecord> = {};
    for (const r of answerRows) {
      answers[r.question_id] = {
        questionId: r.question_id,
        selectedLetter: r.selected_letter,
        isCorrect: Boolean(r.is_correct),
        timeSpentSeconds: r.time_spent_seconds,
        answeredAt: r.answered_at,
      };
    }

    const favRows = this.db
      .prepare('SELECT question_id FROM user_favorites WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as Array<{ question_id: string }>;

    const flagRows = this.db
      .prepare('SELECT question_id FROM user_flagged WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as Array<{ question_id: string }>;

    const errRows = this.db
      .prepare('SELECT question_id FROM user_errors WHERE user_id = ? ORDER BY added_at DESC')
      .all(userId) as Array<{ question_id: string }>;

    const noteRows = this.db
      .prepare(
        'SELECT id, question_id, title, content, updated_at FROM user_notes WHERE user_id = ? ORDER BY updated_at DESC'
      )
      .all(userId) as Array<{
      id: string;
      question_id: string;
      title: string;
      content: string;
      updated_at: number;
    }>;

    const lastExamRow = this.db
      .prepare(
        `SELECT id, config_json, question_ids_json, answers_json, elapsed_seconds, finished_at
         FROM user_exam_results WHERE user_id = ? ORDER BY finished_at DESC LIMIT 1`
      )
      .get(userId) as
      | {
          id: string;
          config_json: string;
          question_ids_json: string;
          answers_json: string;
          elapsed_seconds: number;
          finished_at: number;
        }
      | undefined;

    let lastExamResult: unknown | null = null;
    if (lastExamRow) {
      try {
        lastExamResult = {
          id: lastExamRow.id,
          config: JSON.parse(lastExamRow.config_json),
          questionIds: JSON.parse(lastExamRow.question_ids_json),
          answers: JSON.parse(lastExamRow.answers_json),
          elapsedSeconds: lastExamRow.elapsed_seconds,
          finishedAt: lastExamRow.finished_at,
        };
      } catch {
        lastExamResult = null;
      }
    }

    return {
      answers,
      favorites: favRows.map((r) => r.question_id),
      flagged: flagRows.map((r) => r.question_id),
      errorIds: errRows.map((r) => r.question_id),
      notes: noteRows.map((r) => ({
        id: r.id,
        questionId: r.question_id,
        title: r.title,
        content: r.content,
        updatedAt: r.updated_at,
      })),
      lastExamResult,
    };
  }

  getAllExamResults(userId: string): unknown[] {
    const rows = this.db
      .prepare(
        `SELECT id, config_json, question_ids_json, answers_json, elapsed_seconds, finished_at
         FROM user_exam_results WHERE user_id = ? ORDER BY finished_at DESC`
      )
      .all(userId) as Array<{
      id: string;
      config_json: string;
      question_ids_json: string;
      answers_json: string;
      elapsed_seconds: number;
      finished_at: number;
    }>;

    return rows.map((row) => {
      try {
        return {
          id: row.id,
          config: JSON.parse(row.config_json),
          questionIds: JSON.parse(row.question_ids_json),
          answers: JSON.parse(row.answers_json),
          elapsedSeconds: row.elapsed_seconds,
          finishedAt: row.finished_at,
        };
      } catch {
        return {
          id: row.id,
          elapsedSeconds: row.elapsed_seconds,
          finishedAt: row.finished_at,
        };
      }
    });
  }

  upsertAnswer(userId: string, record: StudentAnswerRecord, removeErrorOnCorrect: boolean): void {
    const tx = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO user_answers (user_id, question_id, selected_letter, is_correct, time_spent_seconds, answered_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (user_id, question_id) DO UPDATE SET
             selected_letter = excluded.selected_letter,
             is_correct = excluded.is_correct,
             time_spent_seconds = excluded.time_spent_seconds,
             answered_at = excluded.answered_at`
        )
        .run(
          userId,
          record.questionId,
          record.selectedLetter,
          record.isCorrect ? 1 : 0,
          record.timeSpentSeconds,
          record.answeredAt
        );

      if (!record.isCorrect) {
        this.db
          .prepare(
            `INSERT INTO user_errors (user_id, question_id, added_at)
             VALUES (?, ?, ?)
             ON CONFLICT (user_id, question_id) DO NOTHING`
          )
          .run(userId, record.questionId, record.answeredAt);
      } else if (removeErrorOnCorrect) {
        this.db
          .prepare('DELETE FROM user_errors WHERE user_id = ? AND question_id = ?')
          .run(userId, record.questionId);
      }
    });
    tx();
  }

  toggleFavorite(userId: string, questionId: string): boolean {
    const existing = this.db
      .prepare('SELECT 1 FROM user_favorites WHERE user_id = ? AND question_id = ?')
      .get(userId, questionId);
    if (existing) {
      this.db
        .prepare('DELETE FROM user_favorites WHERE user_id = ? AND question_id = ?')
        .run(userId, questionId);
      return false;
    }
    this.db
      .prepare('INSERT INTO user_favorites (user_id, question_id, created_at) VALUES (?, ?, ?)')
      .run(userId, questionId, Date.now());
    return true;
  }

  toggleFlagged(userId: string, questionId: string): boolean {
    const existing = this.db
      .prepare('SELECT 1 FROM user_flagged WHERE user_id = ? AND question_id = ?')
      .get(userId, questionId);
    if (existing) {
      this.db
        .prepare('DELETE FROM user_flagged WHERE user_id = ? AND question_id = ?')
        .run(userId, questionId);
      return false;
    }
    this.db
      .prepare('INSERT INTO user_flagged (user_id, question_id, created_at) VALUES (?, ?, ?)')
      .run(userId, questionId, Date.now());
    return true;
  }

  addError(userId: string, questionId: string): void {
    this.db
      .prepare(
        `INSERT INTO user_errors (user_id, question_id, added_at)
         VALUES (?, ?, ?)
         ON CONFLICT (user_id, question_id) DO NOTHING`
      )
      .run(userId, questionId, Date.now());
  }

  removeError(userId: string, questionId: string): void {
    this.db
      .prepare('DELETE FROM user_errors WHERE user_id = ? AND question_id = ?')
      .run(userId, questionId);
  }

  upsertNote(
    userId: string,
    note: { id: string; questionId: string; title: string; content: string }
  ): StudentNoteRecord {
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO user_notes (id, user_id, question_id, title, content, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (user_id, question_id) DO UPDATE SET
           title = excluded.title,
           content = excluded.content,
           updated_at = excluded.updated_at`
      )
      .run(note.id, userId, note.questionId, note.title, note.content, now);

    const row = this.db
      .prepare('SELECT id, question_id, title, content, updated_at FROM user_notes WHERE user_id = ? AND question_id = ?')
      .get(userId, note.questionId) as {
      id: string;
      question_id: string;
      title: string;
      content: string;
      updated_at: number;
    };

    return {
      id: row.id,
      questionId: row.question_id,
      title: row.title,
      content: row.content,
      updatedAt: row.updated_at,
    };
  }

  deleteNote(userId: string, noteId: string): void {
    this.db
      .prepare('DELETE FROM user_notes WHERE id = ? AND user_id = ?')
      .run(noteId, userId);
  }

  saveExamResult(
    userId: string,
    result: {
      id: string;
      config: unknown;
      questionIds: string[];
      answers: Record<string, string>;
      elapsedSeconds: number;
      finishedAt: number;
    }
  ): void {
    this.db
      .prepare(
        `INSERT INTO user_exam_results (id, user_id, config_json, question_ids_json, answers_json, elapsed_seconds, finished_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        result.id,
        userId,
        JSON.stringify(result.config),
        JSON.stringify(result.questionIds),
        JSON.stringify(result.answers),
        result.elapsedSeconds,
        result.finishedAt
      );
  }
}
