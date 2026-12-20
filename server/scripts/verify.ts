import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PROJECT_ROOT } from '../config/env.js';

interface VerifyStep {
  name: string;
  command: string;
  args: string[];
}

interface VerifyCommandResult {
  name: string;
  command: string;
  ok: boolean;
  durationMs: number;
  summary: string;
}

interface VerifyReport {
  runAt: string;
  passed: boolean;
  durationMs: number;
  commands: VerifyCommandResult[];
  failures: string[];
}

const STEPS: VerifyStep[] = [
  { name: 'lint', command: 'npm', args: ['run', 'lint'] },
  { name: 'build', command: 'npm', args: ['run', 'build'] },
  { name: 'test', command: 'npm', args: ['run', 'test'] },
  { name: 'test:data', command: 'npm', args: ['run', 'test:data'] },
  { name: 'test:e2e', command: 'npm', args: ['run', 'test:e2e'] },
];

function summarizeOutput(stdout: string, stderr: string, ok: boolean): string {
  const combined = `${stdout}\n${stderr}`
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (combined.length === 0) return ok ? 'OK' : 'Falha sem saída';
  return combined.slice(-4).join(' | ').slice(0, 300);
}

function main(): void {
  const startedAll = Date.now();
  const results: VerifyCommandResult[] = [];
  const failures: string[] = [];

  for (const step of STEPS) {
    const stepLabel = `${step.command} ${step.args.join(' ')}`;
    console.log(`\n==> [${step.name}] Executando ${stepLabel}...`);
    const t0 = Date.now();

    const proc = spawnSync(step.command, step.args, {
      cwd: PROJECT_ROOT,
      env: process.env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    if (proc.stdout) process.stdout.write(proc.stdout);
    if (proc.stderr) process.stderr.write(proc.stderr);

    const durationMs = Date.now() - t0;
    const ok = proc.status === 0;
    const summary = summarizeOutput(proc.stdout || '', proc.stderr || '', ok);

    results.push({
      name: step.name,
      command: stepLabel,
      ok,
      durationMs,
      summary,
    });

    if (!ok) {
      failures.push(`${step.name}: ${summary}`);
    }
  }

  const totalDurationMs = Date.now() - startedAll;
  const passed = failures.length === 0;

  const report: VerifyReport = {
    runAt: new Date().toISOString(),
    passed,
    durationMs: totalDurationMs,
    commands: results,
    failures,
  };

  const reportsDir = path.join(PROJECT_ROOT, 'data', 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });

  const latestPath = path.join(reportsDir, 'verify-latest.json');
  const historyPath = path.join(reportsDir, 'verify-history.json');

  fs.writeFileSync(latestPath, JSON.stringify(report, null, 2), 'utf8');

  let history: VerifyReport[] = [];
  try {
    if (fs.existsSync(historyPath)) {
      const parsed = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
      if (Array.isArray(parsed)) history = parsed;
    }
  } catch {
    history = [];
  }

  const nextHistory = [report, ...history].slice(0, 20);
  fs.writeFileSync(historyPath, JSON.stringify(nextHistory, null, 2), 'utf8');

  console.log('\n================ RESUMO VERIFY ================');
  for (const r of results) {
    console.log(
      `${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(10)}  ${(r.durationMs / 1000).toFixed(1)}s`
    );
  }
  console.log('-----------------------------------------------');
  console.log(
    `Resultado: ${passed ? 'PASSOU' : 'FALHOU'} (${(totalDurationMs / 1000).toFixed(1)}s)`
  );
  console.log(`Relatório: ${latestPath}`);
  console.log('===============================================\n');

  if (!passed) {
    process.exit(1);
  }
}

main();
