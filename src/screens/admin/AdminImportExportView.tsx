import React, { useState } from 'react';
import { Icon } from '../../components/Icon';
import { api } from '../../services/api';
import { QuestionSummary } from '../../types';

interface AdminImportExportViewProps {
  exams: Array<{ slug: string; name: string; count: number }>;
  specialties: QuestionSummary['specialties'];
  boards: Array<{ board: string; count: number }>;
  onImportFinished: () => void;
  onNotify: (msg: string) => void;
}

const BATCH_SIZE = 500;

const JSON_IMPORT_TEMPLATE = JSON.stringify(
  [
    {
      id: 'revalida-hepato-001',
      specialty_id: 'hepatologia',
      subspecialty_id: 'doencas-hepaticas-cronicas',
      subject_id: 'cirrose-e-complicacoes',
      difficulty: 'media',
      source: 'INEP',
      year: 2025,
      exams: ['revalida'],
      status: 'active',
      fonte: 'importada',
      enunciado:
        'Homem de 54 anos com cirrose hepática por vírus C apresenta ascite volumosa e febre de 38,3 °C. Qual a conduta diagnóstica inicial mais adequada?',
      options: [
        { id: 'a', text: 'Paracentese diagnóstica imediata com contagem de polimorfonucleares.' },
        { id: 'b', text: 'Tomografia computadorizada de abdome com contraste venoso.' },
        { id: 'c', text: 'Iniciar diurético em dose dobrada e reavaliar em 72 horas.' },
        { id: 'd', text: 'Endoscopia digestiva alta de urgência.' },
      ],
      correct_option_id: 'a',
      explanation:
        'Todo paciente cirrótico com ascite e suspeita de infecção (febre, dor abdominal, piora clínica) deve realizar paracentese diagnóstica para pesquisa de peritonite bacteriana espontânea (PBE >= 250 PMN/mm³).',
      alternative_explanations: {
        a: 'Correta: a paracentese diagnóstica é obrigatória e define PBE quando PMN >= 250/mm³.',
        b: 'Incorreta: TC não substitui a análise do líquido ascítico para diagnóstico de PBE.',
        c: 'Incorreta: diuréticos não tratam infecção e podem agravar disfunção renal.',
        d: 'Incorreta: indicada na suspeita de hemorragia digestiva, não de PBE.',
      },
    },
  ],
  null,
  2
);

export const AdminImportExportView: React.FC<AdminImportExportViewProps> = ({
  exams,
  specialties,
  boards,
  onImportFinished,
  onNotify,
}) => {
  const [rawItems, setRawItems] = useState<unknown[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('update');
  const [templateOpen, setTemplateOpen] = useState(true);
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState<{
    total: number;
    validCount: number;
    warningCount: number;
    errorCount: number;
    duplicateCount: number;
    errors: Array<{ index: number; id?: string; error: string }>;
    preview: Array<{
      index: number;
      id: string;
      specialty: string;
      difficulty: string;
      duplicate: boolean;
      warnings: string[];
    }>;
  } | null>(null);

  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewSearch, setPreviewSearch] = useState('');
  const [inspectIndex, setInspectIndex] = useState<number | null>(null);
  const [report, setReport] = useState<{
    inserted: number;
    updated: number;
    skipped: number;
    errors: number;
    warningsCount: number;
  } | null>(null);

  // Export filters
  const [exportExam, setExportExam] = useState('all');
  const [exportSpec, setExportSpec] = useState('all');
  const [exportDiff, setExportDiff] = useState('all');
  const [exportBoard, setExportBoard] = useState('all');
  const [exportStatus, setExportStatus] = useState('all');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setReport(null);
    setValidation(null);
    setPreviewSearch('');
    setInspectIndex(null);
    setValidating(true);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        throw new Error('O arquivo JSON deve conter um array de questões na raiz.');
      }
      setRawItems(parsed);
      const val = await api.validateImportQuestions(parsed);
      setValidation(val);
    } catch (err) {
      setRawItems(null);
      onNotify(err instanceof Error ? err.message : 'Erro ao ler o arquivo JSON.');
    } finally {
      setValidating(false);
    }
  };

  const handleRunImport = async () => {
    if (!rawItems || rawItems.length === 0 || importing) return;
    setImporting(true);
    setProgress(0);
    setReport(null);

    let inserted = 0;
    let updated = 0;
    let skipped = 0;
    let errors = 0;
    let warningsCount = 0;

    try {
      const total = rawItems.length;
      for (let i = 0; i < total; i += BATCH_SIZE) {
        const batch = rawItems.slice(i, i + BATCH_SIZE);
        const isFinalBatch = i + BATCH_SIZE >= total;
        const res = await api.importQuestionsBatch({
          items: batch,
          duplicateMode,
          isFinalBatch,
        });
        inserted += res.inserted;
        updated += res.updated;
        skipped += res.skipped;
        errors += res.errors;
        warningsCount += (res as { warningsCount?: number }).warningsCount || 0;
        setProgress(Math.min(100, Math.round(((i + batch.length) / total) * 100)));
      }
      setReport({ inserted, updated, skipped, errors, warningsCount });
      onNotify('Importação concluída com sucesso!');
      onImportFinished();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Falha durante a importação.');
    } finally {
      setImporting(false);
    }
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(JSON_IMPORT_TEMPLATE);
      setCopiedTemplate(true);
      onNotify('Modelo JSON copiado para a área de transferência!');
      window.setTimeout(() => setCopiedTemplate(false), 2500);
    } catch {
      onNotify('Não foi possível copiar automaticamente. Selecione o texto do modelo abaixo.');
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([JSON_IMPORT_TEMPLATE], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo_importacao_eduq.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownload = (format: 'json' | 'csv') => {
    const url = api.getAdminExportUrl({
      format,
      exam: exportExam !== 'all' ? exportExam : undefined,
      specialty: exportSpec !== 'all' ? exportSpec : undefined,
      difficulty: exportDiff !== 'all' ? exportDiff : undefined,
      board: exportBoard !== 'all' ? exportBoard : undefined,
      status: exportStatus !== 'all' ? exportStatus : undefined,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-[24px] font-bold text-on-surface">
          Importar e exportar questões
        </h1>
        <p className="text-[14px] text-on-surface-variant">
          Envie arquivos JSON em lotes de 500 com pré-validação ou exporte o banco filtrado.
        </p>
      </div>

      {/* Importação JSON */}
      <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-[16px] font-semibold text-on-surface">Importar JSON</h2>
          <label className="min-h-[42px] px-4 rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer hover:opacity-95">
            <Icon name="upload_file" size={18} />
            <span>{fileName ? 'Trocar arquivo JSON' : 'Selecionar arquivo JSON'}</span>
            <input type="file" accept=".json,application/json" onChange={handleFileChange} className="hidden" />
          </label>
        </div>

        {/* Modelo de preenchimento JSON */}
        <div className="rounded-2xl bg-surface-container-low border border-outline-variant overflow-hidden">
          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setTemplateOpen((v) => !v)}
              aria-expanded={templateOpen}
              className="flex items-center gap-2 text-left text-[13px] font-semibold text-on-surface"
            >
              <Icon
                name={templateOpen ? 'expand_more' : 'chevron_right'}
                size={18}
                className="text-primary-light"
              />
              <span>Modelo de preenchimento JSON (copiar e colar)</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyTemplate}
                className="min-h-[34px] px-3 rounded-xl bg-primary-container border border-primary-light/40 text-on-primary-container text-[12px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
              >
                <Icon name={copiedTemplate ? 'check' : 'content_copy'} size={15} />
                <span>{copiedTemplate ? 'Copiado!' : 'Copiar modelo'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="min-h-[34px] px-3 rounded-xl bg-surface-container border border-outline text-on-surface text-[12px] font-semibold inline-flex items-center gap-1.5 hover:bg-surface-container-high"
              >
                <Icon name="download" size={15} className="text-primary-light" />
                <span>Baixar .json</span>
              </button>
            </div>
          </div>

          {templateOpen && (
            <div className="px-4 pb-4 pt-1 border-t border-outline-variant flex flex-col gap-2.5">
              <p className="text-[12px] text-on-surface-variant leading-relaxed">
                O arquivo precisa ser um <strong>array JSON</strong> na raiz (<code>[...]</code>). Campos obrigatórios:{' '}
                <code>id</code>, <code>enunciado</code>, <code>options</code> (4 ou 5 itens com <code>id</code> e{' '}
                <code>text</code>) e <code>correct_option_id</code> (correspondente a um <code>id</code> em{' '}
                <code>options</code>).
              </p>
              <pre className="w-full max-h-64 overflow-auto rounded-xl bg-surface border border-outline-variant p-3.5 text-[12px] font-mono text-on-surface leading-relaxed select-all">
                <code>{JSON_IMPORT_TEMPLATE}</code>
              </pre>
            </div>
          )}
        </div>

        {fileName && (
          <div className="text-[13px] text-on-surface-variant">
            Arquivo carregado: <span className="font-semibold text-on-surface">{fileName}</span>
          </div>
        )}

        {validating && (
          <div className="text-[13px] text-primary-light font-semibold">
            Validando estrutura e verificando duplicatas no banco...
          </div>
        )}

        {validation && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-success-container p-3.5 text-on-success-container">
                <div className="text-[11px] font-semibold">Válidas</div>
                <div className="font-headline text-[22px] font-bold tabular-nums">
                  {validation.validCount.toLocaleString('pt-BR')}
                </div>
              </div>
              <div className="rounded-2xl bg-warning-container p-3.5 text-on-warning-container">
                <div className="text-[11px] font-semibold">Com avisos</div>
                <div className="font-headline text-[22px] font-bold tabular-nums">
                  {validation.warningCount.toLocaleString('pt-BR')}
                </div>
              </div>
              <div className="rounded-2xl bg-error-container p-3.5 text-on-error-container">
                <div className="text-[11px] font-semibold">Erros</div>
                <div className="font-headline text-[22px] font-bold tabular-nums">
                  {validation.errorCount.toLocaleString('pt-BR')}
                </div>
              </div>
              <div className="rounded-2xl bg-primary-container p-3.5 text-on-primary-container">
                <div className="text-[11px] font-semibold">Duplicadas (ID já existe)</div>
                <div className="font-headline text-[22px] font-bold tabular-nums">
                  {validation.duplicateCount.toLocaleString('pt-BR')}
                </div>
              </div>
            </div>

            {/* Opção de duplicatas */}
            <div className="flex flex-wrap items-center gap-4 bg-surface-container-low border border-outline-variant rounded-2xl p-3.5 text-[13px]">
              <span className="font-semibold text-on-surface">Quando o ID já existir:</span>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="dupMode"
                  checked={duplicateMode === 'update'}
                  onChange={() => setDuplicateMode('update')}
                  className="accent-primary"
                />
                <span>Atualizar existentes (upsert)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="dupMode"
                  checked={duplicateMode === 'skip'}
                  onChange={() => setDuplicateMode('skip')}
                  className="accent-primary"
                />
                <span>Ignorar duplicatas</span>
              </label>
            </div>

            {/* Lista de erros de validação (se houver) */}
            {validation.errors.length > 0 && (
              <div className="rounded-2xl bg-error-container/35 border border-error/40 p-3.5 flex flex-col gap-2">
                <div className="text-[12px] font-semibold text-on-error-container">
                  Motivos dos erros (mostrando até {Math.min(8, validation.errors.length)} de{' '}
                  {validation.errorCount.toLocaleString('pt-BR')}):
                </div>
                <ul className="flex flex-col gap-1 text-[12px] text-on-error-container/90 font-mono">
                  {validation.errors.slice(0, 8).map((err) => (
                    <li key={`${err.index}-${err.id || 'no-id'}`}>
                      #{err.index} {err.id ? `(${err.id})` : ''}: {err.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Pré-visualização rolável com inspeção por clique */}
            {validation.preview.length > 0 && (() => {
              const q = previewSearch.trim().toLowerCase();
              const filteredPreview = q
                ? validation.preview.filter(
                    (p) =>
                      p.id.toLowerCase().includes(q) ||
                      p.specialty.toLowerCase().includes(q) ||
                      p.difficulty.toLowerCase().includes(q) ||
                      String(p.index).includes(q)
                  )
                : validation.preview;
              const inspectedRaw =
                inspectIndex !== null && rawItems && rawItems[inspectIndex - 1]
                  ? (rawItems[inspectIndex - 1] as Record<string, unknown>)
                  : null;
              const inspectedMeta =
                inspectIndex !== null
                  ? validation.preview.find((p) => p.index === inspectIndex) || null
                  : null;

              return (
                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-on-surface-variant tabular-nums">
                      Pré-visualização ({filteredPreview.length.toLocaleString('pt-BR')} de{' '}
                      {validation.preview.length.toLocaleString('pt-BR')} questões) — clique em qualquer linha para
                      conferir o conteúdo
                    </span>
                    <input
                      type="search"
                      value={previewSearch}
                      onChange={(e) => setPreviewSearch(e.target.value)}
                      placeholder="Filtrar por #, ID ou especialidade..."
                      className="min-h-[34px] w-full sm:w-64 rounded-xl bg-surface-container-low border border-outline px-3 text-[12px] text-on-surface focus:border-primary-light focus:outline-none"
                    />
                  </div>

                  <div className="max-h-80 overflow-auto border border-outline-variant rounded-2xl">
                    <table className="w-full text-left text-[12px]">
                      <thead className="bg-surface-container-low text-on-surface-variant sticky top-0 z-10 border-b border-outline-variant">
                        <tr>
                          <th className="py-2.5 px-3">#</th>
                          <th className="py-2.5 px-3">ID</th>
                          <th className="py-2.5 px-3">Especialidade</th>
                          <th className="py-2.5 px-3">Dificuldade</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Conferir</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant">
                        {filteredPreview.map((p) => (
                          <tr
                            key={`${p.index}-${p.id}`}
                            onClick={() => setInspectIndex(p.index)}
                            className="hover:bg-surface-container-high/70 cursor-pointer transition-colors"
                          >
                            <td className="py-2 px-3 font-mono tabular-nums">{p.index}</td>
                            <td className="py-2 px-3 font-mono max-w-[220px] truncate" title={p.id}>
                              {p.id}
                            </td>
                            <td className="py-2 px-3">{p.specialty}</td>
                            <td className="py-2 px-3">{p.difficulty}</td>
                            <td className="py-2 px-3">
                              {p.duplicate ? 'Duplicada' : 'Nova'}
                              {p.warnings.length > 0 ? ` · ${p.warnings.length} aviso(s)` : ''}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInspectIndex(p.index);
                                }}
                                className="text-primary-light font-semibold hover:underline"
                              >
                                Ver questão
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {inspectedRaw && inspectedMeta && (() => {
                    const currentPos = filteredPreview.findIndex((p) => p.index === inspectedMeta.index);
                    const prevItem = currentPos > 0 ? filteredPreview[currentPos - 1] : null;
                    const nextItem =
                      currentPos >= 0 && currentPos < filteredPreview.length - 1
                        ? filteredPreview[currentPos + 1]
                        : null;
                    const opts = Array.isArray(inspectedRaw.options)
                      ? (inspectedRaw.options as Array<{ id?: string; text?: string }>)
                      : [];
                    const correctId = String(inspectedRaw.correct_option_id || '').toLowerCase();
                    const altExp =
                      inspectedRaw.alternative_explanations &&
                      typeof inspectedRaw.alternative_explanations === 'object'
                        ? (inspectedRaw.alternative_explanations as Record<string, string>)
                        : {};

                    return (
                      <div
                        role="dialog"
                        aria-modal="true"
                        aria-label={`Inspeção da questão ${inspectedMeta.index}`}
                        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
                        onClick={() => setInspectIndex(null)}
                      >
                        <div
                          className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl bg-surface-container border border-outline p-5 sm:p-6 flex flex-col gap-4 shadow-2xl"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-start justify-between gap-3 border-b border-outline-variant pb-3">
                            <div className="flex flex-col gap-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                                <span className="font-mono font-bold text-primary-light">
                                  #{inspectedMeta.index}
                                </span>
                                <span className="font-mono text-on-surface-variant break-all">
                                  {inspectedMeta.id}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-semibold">
                                  {inspectedMeta.specialty}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-semibold">
                                  {inspectedMeta.difficulty}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-semibold">
                                  {inspectedMeta.duplicate ? 'Duplicada' : 'Nova'}
                                </span>
                                {typeof inspectedRaw.source === 'string' && inspectedRaw.source && (
                                  <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant">
                                    {inspectedRaw.source}
                                    {inspectedRaw.year ? ` · ${inspectedRaw.year}` : ''}
                                  </span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label="Fechar pré-visualização"
                              onClick={() => setInspectIndex(null)}
                              className="min-h-[36px] min-w-[36px] rounded-xl bg-surface-container-low border border-outline-variant inline-flex items-center justify-center text-on-surface"
                            >
                              <Icon name="close" size={18} />
                            </button>
                          </div>

                          {inspectedMeta.warnings.length > 0 && (
                            <div className="rounded-2xl bg-warning-container/40 border border-warning/40 px-3.5 py-2.5 text-[12px] text-on-warning-container">
                              <strong>Avisos:</strong> {inspectedMeta.warnings.join(' · ')}
                            </div>
                          )}

                          <div className="text-[14px] leading-relaxed text-on-surface whitespace-pre-wrap">
                            {String(inspectedRaw.enunciado || '')}
                          </div>

                          <div className="flex flex-col gap-2">
                            {opts.map((opt, idx) => {
                              const oid = String(opt?.id || String.fromCharCode(97 + idx)).toLowerCase();
                              const isCorrect = oid === correctId;
                              const exp = altExp[oid];
                              return (
                                <div
                                  key={oid}
                                  className={`rounded-2xl p-3 border text-[13px] flex flex-col gap-1 ${
                                    isCorrect
                                      ? 'bg-success-container/35 border-success/60 text-on-surface'
                                      : 'bg-surface-container-low border-outline-variant text-on-surface-variant'
                                  }`}
                                >
                                  <div className="flex items-start gap-2">
                                    <span
                                      className={`font-mono font-bold uppercase shrink-0 ${
                                        isCorrect ? 'text-success' : 'text-on-surface'
                                      }`}
                                    >
                                      {oid})
                                    </span>
                                    <span className="flex-1 text-on-surface">{String(opt?.text || '')}</span>
                                    {isCorrect && (
                                      <span className="text-[11px] font-bold text-success shrink-0">
                                        Correta
                                      </span>
                                    )}
                                  </div>
                                  {exp && (
                                    <div className="text-[12px] text-on-surface-variant pl-5">
                                      {exp}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {typeof inspectedRaw.explanation === 'string' && inspectedRaw.explanation.trim() && (
                            <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 text-[13px] text-on-surface-variant">
                              <strong className="text-on-surface block mb-1">Explicação geral:</strong>
                              {inspectedRaw.explanation}
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant">
                            <button
                              type="button"
                              disabled={!prevItem}
                              onClick={() => prevItem && setInspectIndex(prevItem.index)}
                              className="min-h-[38px] px-4 rounded-xl bg-surface-container-low border border-outline-variant text-[12px] font-semibold text-on-surface disabled:opacity-40"
                            >
                              ← Anterior
                            </button>
                            <button
                              type="button"
                              disabled={!nextItem}
                              onClick={() => nextItem && setInspectIndex(nextItem.index)}
                              className="min-h-[38px] px-4 rounded-xl bg-surface-container-low border border-outline-variant text-[12px] font-semibold text-on-surface disabled:opacity-40"
                            >
                              Próxima →
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })()}

            {/* Barra de progresso */}
            {importing && (
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[12px] font-semibold">
                  <span>Importando em lotes de 500...</span>
                  <span className="tabular-nums">{progress}%</span>
                </div>
                <div className="w-full h-2.5 bg-surface-container-highest rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary-light to-primary transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {report && (
              <div className="rounded-2xl bg-success-container border border-success/40 p-4 text-on-success-container text-[13px]">
                <strong>Relatório final:</strong> {report.inserted} inseridas · {report.updated} atualizadas ·{' '}
                {report.skipped} ignoradas · {report.warningsCount} com avisos (ex.: provas desconhecidas ignoradas) ·{' '}
                {report.errors} erros.
              </div>
            )}

            <button
              type="button"
              disabled={importing || validation.validCount === 0}
              onClick={handleRunImport}
              className="min-h-[46px] px-6 rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[14px] font-semibold self-start disabled:opacity-50"
            >
              {importing
                ? 'Importando...'
                : `Iniciar importação (${validation.validCount.toLocaleString('pt-BR')} válidas)`}
            </button>
          </div>
        )}
      </section>

      {/* Exportação */}
      <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
        <h2 className="text-[16px] font-semibold text-on-surface">Exportar banco filtrado</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            aria-label="Filtrar prova para exportação"
            value={exportExam}
            onChange={(e) => setExportExam(e.target.value)}
            className="min-h-[42px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
          >
            <option value="all">Todas provas</option>
            <option value="unclassified">Sem classificação (Geral)</option>
            {exams.map((ex) => (
              <option key={ex.slug} value={ex.slug}>
                {ex.name}
              </option>
            ))}
          </select>

          <select
            value={exportSpec}
            onChange={(e) => setExportSpec(e.target.value)}
            className="min-h-[42px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
          >
            <option value="all">Todas especialidades</option>
            {specialties.map((s) => (
              <option key={s.specialtyId} value={s.specialtyId}>
                {s.specialtyName}
              </option>
            ))}
          </select>

          <select
            value={exportDiff}
            onChange={(e) => setExportDiff(e.target.value)}
            className="min-h-[42px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
          >
            <option value="all">Todas dificuldades</option>
            <option value="Fácil">Fácil</option>
            <option value="Média">Média</option>
            <option value="Difícil">Difícil</option>
          </select>

          <select
            value={exportBoard}
            onChange={(e) => setExportBoard(e.target.value)}
            className="min-h-[42px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
          >
            <option value="all">Todas bancas</option>
            {boards.map((b) => (
              <option key={b.board} value={b.board}>
                {b.board}
              </option>
            ))}
          </select>

          <select
            value={exportStatus}
            onChange={(e) => setExportStatus(e.target.value)}
            className="min-h-[42px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
          >
            <option value="all">Todos status</option>
            <option value="active">Ativas</option>
            <option value="draft">Rascunhos</option>
            <option value="inactive">Inativas</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => handleDownload('json')}
            className="min-h-[44px] px-5 rounded-2xl bg-surface-container-high border border-outline text-on-surface text-[13px] font-semibold inline-flex items-center gap-2 hover:border-primary-light/50"
          >
            <Icon name="download" size={18} className="text-primary-light" />
            Exportar JSON
          </button>
          <button
            type="button"
            onClick={() => handleDownload('csv')}
            className="min-h-[44px] px-5 rounded-2xl bg-surface-container-high border border-outline text-on-surface text-[13px] font-semibold inline-flex items-center gap-2 hover:border-primary-light/50"
          >
            <Icon name="table_view" size={18} className="text-success" />
            Exportar CSV
          </button>
        </div>
      </section>
    </div>
  );
};
