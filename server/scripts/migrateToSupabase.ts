import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import pg from 'pg';
import { loadEnv, PROJECT_ROOT, getDbPath } from '../config/env.js';

async function main() {
  loadEnv();
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl || databaseUrl.includes('[YOUR-DATABASE-PASSWORD]')) {
    console.error(
      'Erro: defina DATABASE_URL em .env.local com a senha real do banco Supabase (sem [YOUR-DATABASE-PASSWORD]).'
    );
    process.exit(1);
  }

  const schemaPath = path.join(PROJECT_ROOT, 'supabase', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const sqlite = new Database(getDbPath(), { readonly: true });
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
  });

  const client = await pool.connect();
  try {
    console.log('Aplicando schema no Supabase Postgres...');
    await client.query(schemaSql);

    await client.query('BEGIN');

    // 1. Exams
    const exams = sqlite.prepare('SELECT slug, name, active, sort_order FROM exams').all() as Array<{
      slug: string;
      name: string;
      active: number;
      sort_order: number;
    }>;
    for (const ex of exams) {
      await client.query(
        `INSERT INTO exams (slug, name, active, sort_order)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, active = EXCLUDED.active, sort_order = EXCLUDED.sort_order`,
        [ex.slug, ex.name, Boolean(ex.active), ex.sort_order]
      );
    }
    console.log(`Exams migradas: ${exams.length}`);

    // 2. Taxonomy nodes (areas first, then children)
    const nodes = sqlite
      .prepare(
        `SELECT * FROM taxonomy_nodes
         ORDER BY CASE level
           WHEN 'area' THEN 1
           WHEN 'specialty' THEN 2
           WHEN 'subspecialty' THEN 3
           ELSE 4
         END ASC`
      )
      .all() as Array<Record<string, unknown>>;
    for (const n of nodes) {
      await client.query(
        `INSERT INTO taxonomy_nodes (
          id, parent_id, level, slug, display_name, sort_order, active, merged_into_id, aliases, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)
        ON CONFLICT (id) DO UPDATE SET
          parent_id = EXCLUDED.parent_id,
          display_name = EXCLUDED.display_name,
          sort_order = EXCLUDED.sort_order,
          active = EXCLUDED.active,
          merged_into_id = EXCLUDED.merged_into_id,
          aliases = EXCLUDED.aliases,
          updated_at = EXCLUDED.updated_at`,
        [
          n.id,
          n.parent_id,
          n.level,
          n.slug,
          n.display_name,
          n.sort_order,
          Boolean(n.active),
          n.merged_into_id,
          n.aliases || '[]',
          n.created_at || 0,
          n.updated_at || 0,
        ]
      );
    }
    console.log(`Nós de taxonomia migrados: ${nodes.length}`);

    // 3. Specialty area map
    const areaMaps = sqlite.prepare('SELECT * FROM specialty_area_map').all() as Array<Record<string, unknown>>;
    for (const m of areaMaps) {
      await client.query(
        `INSERT INTO specialty_area_map (specialty_node_id, area_node_id, updated_at)
         VALUES ($1, $2, $3)
         ON CONFLICT (specialty_node_id) DO UPDATE SET area_node_id = EXCLUDED.area_node_id, updated_at = EXCLUDED.updated_at`,
        [m.specialty_node_id, m.area_node_id, m.updated_at || 0]
      );
    }

    // 4. App settings
    const settings = sqlite.prepare('SELECT * FROM app_settings').all() as Array<Record<string, unknown>>;
    for (const s of settings) {
      await client.query(
        `INSERT INTO app_settings (key, value_json, updated_at)
         VALUES ($1, $2::jsonb, $3)
         ON CONFLICT (key) DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = EXCLUDED.updated_at`,
        [s.key, s.value_json, s.updated_at || 0]
      );
    }

    // 5. Users
    const users = sqlite.prepare('SELECT * FROM users').all() as Array<Record<string, unknown>>;
    for (const u of users) {
      await client.query(
        `INSERT INTO users (
          id, email, name, role, password_hash, must_change_password, status, plan,
          target_exam, exam_date, daily_goal, reminder_enabled, reminder_time, show_timer,
          font_size, theme, default_correction_mode, remove_error_on_correct,
          selected_specialties_json, has_completed_onboarding, last_active_at, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8,
          $9, $10, $11, $12, $13, $14,
          $15, $16, $17, $18,
          $19::jsonb, $20, $21, $22, $23
        )
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          role = EXCLUDED.role,
          password_hash = EXCLUDED.password_hash,
          must_change_password = EXCLUDED.must_change_password,
          status = EXCLUDED.status,
          plan = EXCLUDED.plan,
          updated_at = EXCLUDED.updated_at`,
        [
          u.id,
          u.email,
          u.name,
          u.role,
          u.password_hash,
          Boolean(u.must_change_password),
          u.status,
          u.plan,
          u.target_exam,
          u.exam_date,
          u.daily_goal,
          Boolean(u.reminder_enabled),
          u.reminder_time,
          Boolean(u.show_timer),
          u.font_size,
          u.theme,
          u.default_correction_mode,
          Boolean(u.remove_error_on_correct),
          u.selected_specialties_json || '[]',
          Boolean(u.has_completed_onboarding),
          u.last_active_at,
          u.created_at,
          u.updated_at,
        ]
      );
    }
    console.log(`Usuários migrados: ${users.length}`);

    // 6. Consent log
    const consents = sqlite.prepare('SELECT * FROM consent_log').all() as Array<Record<string, unknown>>;
    for (const c of consents) {
      await client.query(
        `INSERT INTO consent_log (id, user_id, tipo, versao, aceito, created_at_utc, created_at_ms, ip_hash, user_agent)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        [c.id, c.user_id, c.tipo, c.versao, Boolean(c.aceito), c.created_at_utc, c.created_at_ms, c.ip_hash, c.user_agent]
      );
    }

    // 7. Questions in batches of 200
    const questions = sqlite.prepare('SELECT * FROM questions').all() as Array<Record<string, unknown>>;
    for (const q of questions) {
      await client.query(
        `INSERT INTO questions (
          id, code, specialty_id, specialty_name, subspecialty_id, subject_id, taxonomy_node_id,
          topic, difficulty, board, year, stem, image_url, image_alt, image_caption,
          options_json, correct_option_id, explanation, alternative_explanations_json,
          status, origin, exams, metadata_json, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12, $13, $14, $15,
          $16::jsonb, $17, $18, $19::jsonb,
          $20, $21, $22::jsonb, $23::jsonb, $24, $25
        )
        ON CONFLICT (id) DO UPDATE SET
          specialty_id = EXCLUDED.specialty_id,
          specialty_name = EXCLUDED.specialty_name,
          subspecialty_id = EXCLUDED.subspecialty_id,
          subject_id = EXCLUDED.subject_id,
          taxonomy_node_id = EXCLUDED.taxonomy_node_id,
          status = EXCLUDED.status,
          exams = EXCLUDED.exams,
          updated_at = EXCLUDED.updated_at`,
        [
          q.id,
          q.code,
          q.specialty_id,
          q.specialty_name,
          q.subspecialty_id,
          q.subject_id,
          q.taxonomy_node_id,
          q.topic,
          q.difficulty,
          q.board,
          q.year,
          q.stem,
          q.image_url,
          q.image_alt,
          q.image_caption,
          q.options_json || '[]',
          q.correct_option_id,
          q.explanation || '',
          q.alternative_explanations_json || '{}',
          q.status,
          q.origin,
          q.exams || '[]',
          q.metadata_json || '{}',
          q.created_at,
          q.updated_at,
        ]
      );
    }
    console.log(`Questões migradas: ${questions.length}`);

    await client.query('COMMIT');
    console.log('Migração para Supabase Postgres concluída com sucesso!');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
    sqlite.close();
  }
}

main().catch((err) => {
  console.error('Falha na migração para Supabase:', err);
  process.exit(1);
});
