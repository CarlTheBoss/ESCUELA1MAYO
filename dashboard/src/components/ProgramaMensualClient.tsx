'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Persona, MaestrosPart, VidaPart, WeekProgram, ProgramaMensualData } from '@/types';
import { getProgramaMensual, saveProgramaMensual } from '@/app/actions';
import {
  CalendarDays,
  Plus,
  Trash2,
  Printer,
  FileDown,
  Eye,
  Edit3,
  RotateCcw,
  Undo2,
  Redo2,
  Megaphone,
  Save,
  Cloud,
  CloudOff,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react';

interface ProgramaMensualClientProps {
  initialPersonas: Persona[];
  initialYear: number;
  initialMonth: number;
  initialPrograma: ProgramaMensualData | null;
}

const DEFAULT_DOCUMENT_TITLE = 'PROGRAMA DE LA REUNION SEAMOS MEJORES MAESTROS';

const MAESTROS_SECCIONES = [
  'Empecemos conversaciones',
  'Hagamos revisitas',
  '¿Qué dirías?',
  'Hagamos discípulos',
  'Expliquemos nuestras creencias',
  'Discurso',
];

function getMaestroFields(part: MaestrosPart): { tipo: string; minutos: string } {
  let tipo = part.tipo;
  if (!tipo) {
    const matched = MAESTROS_SECCIONES.find((s) =>
      part.titulo.toLowerCase().includes(s.toLowerCase())
    );
    tipo = matched || MAESTROS_SECCIONES[0];
  }
  let minutos = part.minutos;
  if (minutos === undefined) {
    const m = part.titulo.match(/\((\d+)\s*min/i);
    minutos = m ? m[1] : '3';
  }
  return { tipo, minutos };
}

function formatMaestroTitulo(index: number, tipo: string, minutos: string): string {
  const mins = minutos.trim();
  return `${index + 4}. ${tipo}${mins ? ` (${mins} min)` : ''}`;
}

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const DAY_NAMES = [
  'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado',
];

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function getMondaysOfMonth(year: number, month: number): Date[] {
  const result: Date[] = [];
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month, d);
    if (dt.getDay() === 1) {
      result.push(dt);
    }
  }
  return result;
}

function createDefaultWeek(fechaLabel: string): WeekProgram {
  return {
    id: uid(),
    fecha: fechaLabel,
    lecturaBiblica: '',
    presidente: '',
    horaCancionInicio: '7:30',
    cancionInicio: 'Canción ',
    oracionInicio: '',
    horaIntroduccion: '7:35',
    introduccion: 'Palabras de introducción (1 min.)',
    tesoro1Hora: '7:36',
    tesoro1Titulo: '1. “” (10 mins.)',
    tesoro1SalaA: '',
    tesoro2Hora: '7:46',
    tesoro2Titulo: '2. Busquemos perlas escondidas (10 mins.)',
    tesoro2SalaA: '',
    lecturaHora: '7:56',
    lecturaTitulo: '3. Lectura de la Biblia (4 min.)',
    lecturaSalaB: '',
    lecturaSalaA: '',
    maestros: [
      { id: uid(), hora: '8:01', tipo: 'Empecemos conversaciones', minutos: '3', titulo: '4. Empecemos conversaciones (3 min)', salaB: '', salaA: '' },
      { id: uid(), hora: '8:05', tipo: 'Hagamos revisitas', minutos: '4', titulo: '5. Hagamos revisitas (4 min)', salaB: '', salaA: '' },
      { id: uid(), hora: '8:10', tipo: 'Expliquemos nuestras creencias', minutos: '5', titulo: '6. Expliquemos nuestras creencias (5 min)', salaB: '', salaA: '' },
    ],
    horaCancionMedio: '8:16',
    cancionMedio: 'Canción ',
    vidaPartes: [
      { id: uid(), hora: '8:21', titulo: '7. Necesidades de la congregación (15 min)', asignado: '' },
    ],
    estudioHora: '8:36',
    estudioTitulo: '8. Estudio bíblico de la congregación (30 min)',
    estudioCondLector: '',
    conclusionHora: '9:06',
    conclusionTitulo: 'Palabras de conclusión (3 min)',
    conclusionAsignado: '',
    horaCancionFin: '9:09',
    cancionFin: 'Canción ',
    oracionFin: '',
  };
}

function buildMonthWeeks(year: number, month: number): WeekProgram[] {
  const mondays = getMondaysOfMonth(year, month);
  return mondays.map((d) =>
    createDefaultWeek(`${DAY_NAMES[d.getDay()]} ${d.getDate()} de ${MONTH_NAMES[month]}`)
  );
}

type PersonaOption = Persona & { nombreCompleto: string };

function formatShortName(person: Persona): string {
  const nombre = person.nombre.trim();
  const apellido = person.apellido.trim();
  if (!apellido) return nombre;
  const firstWord = apellido.split(/\s+/)[0];
  const upper2 = firstWord.slice(0, 2).toUpperCase();
  const initial =
    upper2 === 'CH' || upper2 === 'LL'
      ? firstWord.charAt(0).toUpperCase() + firstWord.charAt(1).toLowerCase()
      : firstWord.charAt(0).toUpperCase();
  return `${nombre} ${initial}.`.trim();
}

interface NameComboInputProps {
  value: string;
  onChange: (val: string) => void;
  personas: PersonaOption[];
  placeholder?: string;
  allowPair?: boolean;
  shortLastName?: boolean;
  openOnType?: boolean;
  align?: 'left' | 'center' | 'right';
}

function NameComboInput({
  value,
  onChange,
  personas,
  placeholder = 'Escribir o elegir...',
  allowPair = false,
  shortLastName = false,
  openOnType = false,
  align = 'left',
}: NameComboInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const activeQuery = useMemo(() => {
    if (allowPair && value.includes('/')) {
      const parts = value.split('/');
      return parts[parts.length - 1].trim().toLowerCase();
    }
    return value.trim().toLowerCase();
  }, [allowPair, value]);

  const filtered = useMemo(() => {
    if (!activeQuery) return personas.slice(0, 20);
    return personas
      .filter(
        (p) =>
          p.nombreCompleto.toLowerCase().includes(activeQuery) ||
          p.nombre.toLowerCase().includes(activeQuery) ||
          p.apellido.toLowerCase().includes(activeQuery)
      )
      .slice(0, 20);
  }, [personas, activeQuery]);

  const handleSelect = (person: PersonaOption) => {
    const chosenName = shortLastName ? formatShortName(person) : person.nombreCompleto;
    if (allowPair && value.includes('/')) {
      const idx = value.lastIndexOf('/');
      const prefix = value.slice(0, idx + 1);
      onChange(`${prefix} ${chosenName}`);
    } else {
      onChange(chosenName);
    }
    setIsOpen(false);
  };

  const handleAddAyudante = () => {
    onChange(`${value.trim()} / `);
    setIsOpen(false);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  const showAddAyudante = allowPair && value.trim().length > 0 && !value.includes('/');

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%', display: 'flex', alignItems: 'center', gap: '4px' }}>
      <input
        ref={inputRef}
        type="text"
        autoComplete="off"
        value={value}
        onChange={(e) => {
          const nextVal = e.target.value;
          onChange(nextVal);
          if (openOnType) {
            const query =
              allowPair && nextVal.includes('/')
                ? nextVal.slice(nextVal.lastIndexOf('/') + 1).trim()
                : nextVal.trim();
            setIsOpen(query.length > 0);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setIsOpen(false);
          }
        }}
        placeholder={placeholder}
        style={{
          flex: 1,
          minWidth: 0,
          width: '100%',
          background: 'transparent',
          border: 'none',
          borderBottom: '1px dashed #cbd5e1',
          padding: '2px 4px',
          fontSize: '13px',
          color: '#111827',
          textAlign: align,
          outline: 'none',
          fontFamily: 'inherit',
        }}
      />
      {showAddAyudante && (
        <button
          type="button"
          className="no-print"
          title="Agregar ayudante"
          onClick={handleAddAyudante}
          style={{
            background: 'rgba(185, 28, 28, 0.08)',
            border: '1px solid rgba(185, 28, 28, 0.25)',
            borderRadius: '4px',
            color: '#b91c1c',
            cursor: 'pointer',
            padding: '1px 5px',
            fontSize: '10.5px',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          + Ayud.
        </button>
      )}
      {openOnType && isOpen && filtered.length > 0 && (
        <div
          className="no-print"
          style={{
            position: 'absolute',
            top: '100%',
            right: 0,
            minWidth: '220px',
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.18)',
            zIndex: 60,
            marginTop: '2px',
            textAlign: 'left',
            overflow: 'hidden',
          }}
        >
          <div style={{ maxHeight: '180px', overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '8px 10px', fontSize: '12px', color: '#64748b' }}>
                Sin resultados
              </div>
            ) : (
              filtered.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(p);
                  }}
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    border: 'none',
                    borderBottom: '1px solid #f1f5f9',
                    background: '#ffffff',
                    color: '#111827',
                    fontSize: '12.5px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f1f5f9';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#ffffff';
                  }}
                >
                  <span style={{ fontWeight: 500 }}>{p.nombreCompleto}</span>
                  <span
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 700,
                      padding: '1px 5px',
                      borderRadius: '4px',
                      background: p.sala === 'A' ? 'rgba(185,28,28,0.1)' : 'rgba(202,138,4,0.14)',
                      color: p.sala === 'A' ? '#b91c1c' : '#a16207',
                    }}
                  >
                    Sala {p.sala}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

type SyncStatus = 'idle' | 'loading' | 'saving' | 'saved' | 'error';

interface LocalDraft {
  documentTitle: string;
  weeks: WeekProgram[];
}

function readLocalDraft(year: number, month: number): LocalDraft | null {
  try {
    const saved = localStorage.getItem(`programa-mensual-${year}-${month}`);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    if (Array.isArray(parsed.weeks) && parsed.weeks.length > 0) {
      return {
        documentTitle: parsed.documentTitle || DEFAULT_DOCUMENT_TITLE,
        weeks: parsed.weeks,
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function hasMeaningfulContent(weeks: WeekProgram[]): boolean {
  return weeks.some((w) => {
    if (w.esEspecial) return true;
    const textFields = [
      w.lecturaBiblica,
      w.presidente,
      w.oracionInicio,
      w.tesoro1SalaA,
      w.tesoro2SalaA,
      w.lecturaSalaA,
      w.lecturaSalaB,
      w.estudioCondLector,
      w.conclusionAsignado,
      w.oracionFin,
    ];
    if (textFields.some((f) => (f || '').trim().length > 0)) return true;
    if (
      w.cancionInicio.trim() !== 'Canción' ||
      w.cancionMedio.trim() !== 'Canción' ||
      w.cancionFin.trim() !== 'Canción'
    ) {
      return true;
    }
    if (
      Array.isArray(w.maestros) &&
      w.maestros.some((m) => (m.salaA || '').trim().length > 0 || (m.salaB || '').trim().length > 0)
    ) {
      return true;
    }
    if (
      Array.isArray(w.vidaPartes) &&
      w.vidaPartes.some((v) => (v.asignado || '').trim().length > 0)
    ) {
      return true;
    }
    return false;
  });
}

function areProgramsEqual(a: LocalDraft, b: LocalDraft): boolean {
  return (
    a.documentTitle.trim() === b.documentTitle.trim() &&
    JSON.stringify(a.weeks) === JSON.stringify(b.weeks)
  );
}

export default function ProgramaMensualClient({
  initialPersonas,
  initialYear,
  initialMonth,
  initialPrograma,
}: ProgramaMensualClientProps) {
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth);
  const [documentTitle, setDocumentTitle] = useState<string>(
    initialPrograma?.documentTitle || DEFAULT_DOCUMENT_TITLE
  );
  const [weeks, setWeeks] = useState<WeekProgram[]>(() =>
    initialPrograma && initialPrograma.weeks.length > 0
      ? initialPrograma.weeks
      : buildMonthWeeks(initialYear, initialMonth)
  );
  const [previewMode, setPreviewMode] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(initialPrograma ? 'saved' : 'idle');
  const [weekToDelete, setWeekToDelete] = useState<WeekProgram | null>(null);
  const [localDraftConflict, setLocalDraftConflict] = useState<LocalDraft | null>(null);
  const [migratedNotice, setMigratedNotice] = useState<string | null>(null);

  // Control de sincronización con DB y prevención de condiciones de carrera
  const [editVersion, setEditVersion] = useState<number>(0);
  const isDirtyRef = useRef<boolean>(false);
  const isFirstMountRef = useRef<boolean>(true);
  const loadRequestIdRef = useRef<number>(0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestStateRef = useRef({
    year: initialYear,
    month: initialMonth,
    documentTitle: initialPrograma?.documentTitle || DEFAULT_DOCUMENT_TITLE,
    weeks:
      initialPrograma && initialPrograma.weeks.length > 0
        ? initialPrograma.weeks
        : buildMonthWeeks(initialYear, initialMonth),
  });

  latestStateRef.current = {
    year: selectedYear,
    month: selectedMonth,
    documentTitle,
    weeks,
  };

  // Historial para Deshacer (Atrás) y Rehacer (Adelante)
  type ProgramSnapshot = { documentTitle: string; weeks: WeekProgram[] };
  const [past, setPast] = useState<ProgramSnapshot[]>([]);
  const [future, setFuture] = useState<ProgramSnapshot[]>([]);
  const lastEditTsRef = useRef<number>(0);

  const markDirty = useCallback(() => {
    isDirtyRef.current = true;
    setEditVersion((v) => v + 1);
  }, []);

  const persistToDb = useCallback(
    async (payload: {
      year: number;
      month: number;
      documentTitle: string;
      weeks: WeekProgram[];
    }) => {
      const key = `programa-mensual-${payload.year}-${payload.month}`;
      try {
        localStorage.setItem(
          key,
          JSON.stringify({ documentTitle: payload.documentTitle, weeks: payload.weeks })
        );
      } catch {
        // ignore storage errors
      }

      setSyncStatus('saving');
      try {
        await saveProgramaMensual(payload);
        // Solo marcamos como guardado si seguimos en el mismo mes
        if (
          latestStateRef.current.year === payload.year &&
          latestStateRef.current.month === payload.month
        ) {
          isDirtyRef.current = false;
          setSyncStatus('saved');
        }
      } catch (err) {
        console.error('Error guardando programa en PostgreSQL:', err);
        if (
          latestStateRef.current.year === payload.year &&
          latestStateRef.current.month === payload.month
        ) {
          setSyncStatus('error');
        }
      }
    },
    []
  );

  const pushHistory = (force = false) => {
    const nowTs = Date.now();
    if (force || nowTs - lastEditTsRef.current > 700) {
      setPast((prev) => [...prev.slice(-49), { documentTitle, weeks }]);
    }
    setFuture([]);
    lastEditTsRef.current = force ? 0 : nowTs;
  };

  const handleUndo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((prev) => prev.slice(0, -1));
    setFuture((prev) => [{ documentTitle, weeks }, ...prev.slice(0, 49)]);
    setDocumentTitle(previous.documentTitle);
    setWeeks(previous.weeks);
    lastEditTsRef.current = 0;
    markDirty();
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((prev) => prev.slice(1));
    setPast((prev) => [...prev.slice(-49), { documentTitle, weeks }]);
    setDocumentTitle(next.documentTitle);
    setWeeks(next.weeks);
    lastEditTsRef.current = 0;
    markDirty();
  };

  const storageKey = `programa-mensual-${selectedYear}-${selectedMonth}`;

  const personasOptions = useMemo<PersonaOption[]>(
    () =>
      initialPersonas.map((p) => ({
        ...p,
        nombreCompleto: `${p.nombre} ${p.apellido}`.trim(),
      })),
    [initialPersonas]
  );

  // Revisión inicial en primer montaje: migrar borrador local si la DB está vacía,
  // o avisar si existe un borrador local diferente al de la nube para no perder datos
  useEffect(() => {
    const localDraft = readLocalDraft(initialYear, initialMonth);
    if (!localDraft || !hasMeaningfulContent(localDraft.weeks)) {
      return;
    }

    if (!initialPrograma || initialPrograma.weeks.length === 0) {
      setDocumentTitle(localDraft.documentTitle);
      setWeeks(localDraft.weeks);
      setMigratedNotice(
        `Encontramos tu programa guardado en este dispositivo para ${MONTH_NAMES[initialMonth]} ${initialYear} y lo sincronizamos con la nube.`
      );
      void persistToDb({
        year: initialYear,
        month: initialMonth,
        documentTitle: localDraft.documentTitle,
        weeks: localDraft.weeks,
      });
    } else {
      const dbDraft: LocalDraft = {
        documentTitle: initialPrograma.documentTitle || DEFAULT_DOCUMENT_TITLE,
        weeks: initialPrograma.weeks,
      };
      if (!areProgramsEqual(localDraft, dbDraft)) {
        setLocalDraftConflict(localDraft);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cargar programa desde PostgreSQL al cambiar mes o año
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }

    const requestId = ++loadRequestIdRef.current;
    setPast([]);
    setFuture([]);
    lastEditTsRef.current = 0;
    isDirtyRef.current = false;
    setLocalDraftConflict(null);
    setMigratedNotice(null);
    setSyncStatus('loading');

    let cancelled = false;

    const loadMonth = async () => {
      const localDraft = readLocalDraft(selectedYear, selectedMonth);
      const localHasContent = localDraft ? hasMeaningfulContent(localDraft.weeks) : false;

      try {
        const dbData = await getProgramaMensual(selectedYear, selectedMonth);
        if (cancelled || requestId !== loadRequestIdRef.current) return;

        if (dbData && dbData.weeks.length > 0) {
          const dbDraft: LocalDraft = {
            documentTitle: dbData.documentTitle || DEFAULT_DOCUMENT_TITLE,
            weeks: dbData.weeks,
          };
          setDocumentTitle(dbDraft.documentTitle);
          setWeeks(dbDraft.weeks);
          setSyncStatus('saved');

          // Si el dispositivo tiene un borrador local con datos distintos, NO sobrescribirlo: ofrecer subirlo
          if (localDraft && localHasContent && !areProgramsEqual(localDraft, dbDraft)) {
            setLocalDraftConflict(localDraft);
          } else {
            try {
              localStorage.setItem(storageKey, JSON.stringify(dbDraft));
            } catch {
              // ignore
            }
          }
          return;
        }

        // Si no existe en DB todavía pero sí hay borrador local con datos, cargarlo y subirlo automáticamente
        if (localDraft && localHasContent) {
          setDocumentTitle(localDraft.documentTitle);
          setWeeks(localDraft.weeks);
          setMigratedNotice(
            `Encontramos tu programa guardado en este dispositivo para ${MONTH_NAMES[selectedMonth]} ${selectedYear} y lo sincronizamos con la nube.`
          );
          await persistToDb({
            year: selectedYear,
            month: selectedMonth,
            documentTitle: localDraft.documentTitle,
            weeks: localDraft.weeks,
          });
          return;
        }

        setDocumentTitle(DEFAULT_DOCUMENT_TITLE);
        setWeeks(buildMonthWeeks(selectedYear, selectedMonth));
        setSyncStatus('idle');
      } catch (err) {
        console.error('Error cargando programa desde PostgreSQL:', err);
        if (cancelled || requestId !== loadRequestIdRef.current) return;
        if (localDraft) {
          setWeeks(localDraft.weeks);
          setDocumentTitle(localDraft.documentTitle);
          setSyncStatus('error');
          return;
        }
        setWeeks(buildMonthWeeks(selectedYear, selectedMonth));
        setSyncStatus('error');
      }
    };

    void loadMonth();

    return () => {
      cancelled = true;
    };
  }, [selectedYear, selectedMonth, storageKey, persistToDb]);

  const handleUseLocalDraft = () => {
    if (!localDraftConflict) return;
    pushHistory(true);
    setDocumentTitle(localDraftConflict.documentTitle);
    setWeeks(localDraftConflict.weeks);
    setLocalDraftConflict(null);
    setMigratedNotice(
      `Se cargó tu borrador local de ${MONTH_NAMES[selectedMonth]} ${selectedYear} y se guardó en la nube.`
    );
    void persistToDb({
      year: selectedYear,
      month: selectedMonth,
      documentTitle: localDraftConflict.documentTitle,
      weeks: localDraftConflict.weeks,
    });
  };

  const handleKeepCloudVersion = () => {
    setLocalDraftConflict(null);
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ documentTitle, weeks })
      );
    } catch {
      // ignore
    }
  };

  // Autoguardado con debounce en PostgreSQL (+ respaldo inmediato en localStorage)
  useEffect(() => {
    if (editVersion === 0 || !isDirtyRef.current) return;

    const payload = {
      year: selectedYear,
      month: selectedMonth,
      documentTitle,
      weeks,
    };

    try {
      localStorage.setItem(
        `programa-mensual-${payload.year}-${payload.month}`,
        JSON.stringify({ documentTitle: payload.documentTitle, weeks: payload.weeks })
      );
    } catch {
      // ignore storage errors
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      void persistToDb(payload);
    }, 1000);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [editVersion, selectedYear, selectedMonth, documentTitle, weeks, persistToDb]);

  const flushPendingSave = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (isDirtyRef.current) {
      void persistToDb({ ...latestStateRef.current });
    }
  };

  const handleChangeMonth = (nextMonth: number) => {
    flushPendingSave();
    setSelectedMonth(nextMonth);
  };

  const handleChangeYear = (nextYear: number) => {
    flushPendingSave();
    setSelectedYear(nextYear);
  };

  const handleManualSave = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    void persistToDb({ ...latestStateRef.current });
  };

  const handleTitleChange = (nextTitle: string) => {
    pushHistory(false);
    setDocumentTitle(nextTitle);
    markDirty();
  };

  const updateWeek = (weekId: string, updater: (w: WeekProgram) => WeekProgram, forceHistory = false) => {
    pushHistory(forceHistory);
    setWeeks((prev) => prev.map((w) => (w.id === weekId ? updater(w) : w)));
    markDirty();
  };

  const handleAddWeek = () => {
    pushHistory(true);
    setWeeks((prev) => [
      ...prev,
      createDefaultWeek(`Lunes __ de ${MONTH_NAMES[selectedMonth]}`),
    ]);
    markDirty();
  };

  const handleRequestRemoveWeek = (week: WeekProgram) => {
    setWeekToDelete(week);
  };

  const handleConfirmRemoveWeek = () => {
    if (!weekToDelete) return;
    pushHistory(true);
    setWeeks((prev) => prev.filter((w) => w.id !== weekToDelete.id));
    setWeekToDelete(null);
    markDirty();
  };

  const handleResetMonth = () => {
    if (confirm(`¿Restablecer todas las semanas de ${MONTH_NAMES[selectedMonth]} ${selectedYear}?`)) {
      pushHistory(true);
      setWeeks(buildMonthWeeks(selectedYear, selectedMonth));
      markDirty();
    }
  };

  const handleAddMaestroPart = (weekId: string) => {
    updateWeek(weekId, (w) => {
      const nextIndex = w.maestros.length;
      const defaultTipo = MAESTROS_SECCIONES[0];
      const defaultMinutos = '3';
      return {
        ...w,
        maestros: [
          ...w.maestros,
          {
            id: uid(),
            hora: '8:14',
            tipo: defaultTipo,
            minutos: defaultMinutos,
            titulo: formatMaestroTitulo(nextIndex, defaultTipo, defaultMinutos),
            salaB: '',
            salaA: '',
          },
        ],
      };
    }, true);
  };

  const handleRemoveMaestroPart = (weekId: string, partId: string) => {
    updateWeek(weekId, (w) => {
      if (w.maestros.length <= 1) return w;
      const remaining = w.maestros.filter((m) => m.id !== partId);
      return {
        ...w,
        maestros: remaining.map((m, idx) => {
          const { tipo, minutos } = getMaestroFields(m);
          return { ...m, tipo, minutos, titulo: formatMaestroTitulo(idx, tipo, minutos) };
        }),
      };
    }, true);
  };

  const handleAddVidaPart = (weekId: string) => {
    updateWeek(weekId, (w) => ({
      ...w,
      vidaPartes: [
        ...w.vidaPartes,
        {
          id: uid(),
          hora: '8:26',
          titulo: 'Nueva parte (5 min)',
          asignado: '',
        },
      ],
    }), true);
  };

  const handleRemoveVidaPart = (weekId: string, partId: string) => {
    updateWeek(weekId, (w) => ({
      ...w,
      vidaPartes: w.vidaPartes.length > 1 ? w.vidaPartes.filter((v) => v.id !== partId) : w.vidaPartes,
    }), true);
  };

  const handleToggleEspecial = (weekId: string) => {
    updateWeek(weekId, (w) => ({
      ...w,
      esEspecial: !w.esEspecial,
      textoEspecial: w.textoEspecial || 'SEMANA DE ASAMBLEA DE CIRCUITO',
      notaEspecial: w.notaEspecial !== undefined ? w.notaEspecial : 'No habrá reunión de entre semana',
    }), true);
  };

  const handlePrint = () => {
    setPreviewMode(true);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleExportWord = () => {
    const tdHora = 'border:none; padding:1.5pt 4pt; font-weight:bold; color:#54595f; white-space:nowrap; font-size:10pt; line-height:1.15;';
    const tdCell = 'border:none; padding:1.5pt 5pt; font-size:10.5pt; color:#111111; line-height:1.15;';
    const colgroupHtml = `
      <colgroup>
        <col style="width:1.5cm;" />
        <col style="width:7.0cm;" />
        <col style="width:5.0cm;" />
        <col style="width:5.9cm;" />
      </colgroup>
    `;

    const weeksHtml = weeks
      .map((w, idx) => {
        if (w.esEspecial) {
          return `
      <table style="width:100%; border-collapse:collapse; margin-bottom:10px; font-family:Calibri, Arial, sans-serif; font-size:9.5pt; page-break-inside:avoid;">
        <tr>
          <td style="border:none; padding:5px 8px; font-size:13pt; font-weight:bold; color:#000000; background-color:#ffffff;">
            <b>${escapeHtml(w.fecha)}</b>
          </td>
        </tr>
        <tr>
          <td style="border:none; border-top:3px solid #b08000; background-color:#fefce8; padding:12px 10px; text-align:center;">
            <div style="font-size:13pt; font-weight:bold; color:#7a0026; letter-spacing:0.4px;">
              <b>${escapeHtml(w.textoEspecial || 'SEMANA ESPECIAL')}</b>
            </div>
            ${
              w.notaEspecial && w.notaEspecial.trim()
                ? `<div style="font-size:9.5pt; color:#444444; margin-top:4px;">${escapeHtml(w.notaEspecial)}</div>`
                : ''
            }
          </td>
        </tr>
      </table>
      <p style="margin:0; height:12px; font-size:6pt; line-height:12px;">&nbsp;</p>
      ${idx === 1 ? '<br style="page-break-before:always;" />' : ''}
    `;
        }
        return `
      <table style="width:19.4cm; table-layout:fixed; border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt; margin-bottom:6pt; font-family:Calibri, Carlito, sans-serif; font-size:10.5pt; page-break-inside:avoid;">
        ${colgroupHtml}
        <tr>
          <td colspan="2" style="border:none; padding:2pt 5pt; vertical-align:top;">
            <div style="margin:0; font-size:18pt; font-weight:bold; color:#000000; line-height:1.15;"><b>${escapeHtml(w.fecha)}</b></div>
            <div style="margin:0; font-size:13pt; font-weight:bold; color:#000000; line-height:1.15;"><b>| ${escapeHtml(w.lecturaBiblica)}</b></div>
          </td>
          <td style="border:none; padding:2pt 5pt; text-align:right; font-weight:bold; vertical-align:top; font-size:10.5pt; color:#000000;"><b>Presidente:</b></td>
          <td style="border:none; padding:2pt 5pt; vertical-align:top; font-size:10.5pt; color:#111111;">${escapeHtml(w.presidente)}</td>
        </tr>
        <tr>
          <td width="1.5cm" style="${tdHora} width:1.5cm;"><b>${escapeHtml(w.horaCancionInicio)}</b></td>
          <td width="7.0cm" style="${tdCell} width:7.0cm;"><span style="color:#54595f;">•</span> ${escapeHtml(w.cancionInicio)}</td>
          <td width="5.0cm" style="${tdCell} width:5.0cm; text-align:right; font-weight:bold; color:#54595f;"><b>Oración:</b></td>
          <td width="5.9cm" style="${tdCell} width:5.9cm;">${escapeHtml(w.oracionInicio)}</td>
        </tr>
        <tr>
          <td style="${tdHora}"><b>${escapeHtml(w.horaIntroduccion)}</b></td>
          <td colspan="3" style="${tdCell}"><span style="color:#54595f;">•</span> ${escapeHtml(w.introduccion)}</td>
        </tr>
        <tr>
          <td colspan="2" style="background-color:#54595f; color:#ffffff; font-weight:bold; padding:3px 7px; font-size:13pt;"><b>TESOROS DE LA BIBLIA</b></td>
          <td style="border:none; padding:3px;"></td>
          <td style="border:none; text-align:center; font-weight:bold; color:#54595f; padding:3px; font-size:10.5pt;"><b>SALA A</b></td>
        </tr>
        <tr>
          <td style="${tdHora}"><b>${escapeHtml(w.tesoro1Hora)}</b></td>
          <td style="${tdCell}">${escapeHtml(w.tesoro1Titulo)}</td>
          <td style="${tdCell}"></td>
          <td style="${tdCell}">${escapeHtml(w.tesoro1SalaA)}</td>
        </tr>
        <tr>
          <td style="${tdHora}"><b>${escapeHtml(w.tesoro2Hora)}</b></td>
          <td style="${tdCell}">${escapeHtml(w.tesoro2Titulo)}</td>
          <td style="${tdCell}"></td>
          <td style="${tdCell}">${escapeHtml(w.tesoro2SalaA)}</td>
        </tr>
        <tr>
          <td style="${tdHora}"><b>${escapeHtml(w.lecturaHora)}</b></td>
          <td style="${tdCell}">${escapeHtml(w.lecturaTitulo)}</td>
          <td style="${tdCell}">${escapeHtml(w.lecturaSalaB)}</td>
          <td style="${tdCell}">${escapeHtml(w.lecturaSalaA)}</td>
        </tr>
        <tr>
          <td colspan="2" width="8.5cm" style="background-color:#b08000; color:#ffffff; font-weight:bold; padding:3px 7px; font-size:13pt; width:8.5cm;"><b>SEAMOS MEJORES MAESTROS</b></td>
          <td width="5.0cm" style="border:none; text-align:center; font-weight:bold; color:#54595f; padding:3px; font-size:10.5pt; width:5.0cm;"><b>SALA B</b></td>
          <td width="5.9cm" style="border:none; text-align:center; font-weight:bold; color:#54595f; padding:3px; font-size:10.5pt; width:5.9cm;"><b>SALA A</b></td>
        </tr>
        ${w.maestros
          .map((m, mIdx) => {
            const { tipo, minutos } = getMaestroFields(m);
            const tituloFormatted = formatMaestroTitulo(mIdx, tipo, minutos);
            return `
          <tr>
            <td style="${tdHora}"><b>${escapeHtml(m.hora)}</b></td>
            <td style="${tdCell}">${escapeHtml(tituloFormatted)}</td>
            <td style="${tdCell}">${escapeHtml(m.salaB)}</td>
            <td style="${tdCell}">${escapeHtml(m.salaA)}</td>
          </tr>
        `;
          })
          .join('')}
        <tr>
          <td colspan="2" style="background-color:#7a0026; color:#ffffff; font-weight:bold; padding:3px 7px; font-size:13pt;"><b>NUESTRA VIDA CRISTIANA</b></td>
          <td colspan="2" style="border:none;"></td>
        </tr>
        <tr>
          <td style="${tdHora}"><b>${escapeHtml(w.horaCancionMedio)}</b></td>
          <td colspan="3" style="${tdCell}"><span style="color:#7a0026;">•</span> ${escapeHtml(w.cancionMedio)}</td>
        </tr>
        ${w.vidaPartes
          .map(
            (v) => `
          <tr>
            <td style="${tdHora}"><b>${escapeHtml(v.hora)}</b></td>
            <td colspan="2" style="${tdCell}">${escapeHtml(v.titulo)}</td>
            <td style="${tdCell}">${escapeHtml(v.asignado)}</td>
          </tr>
        `
          )
          .join('')}
        <tr>
          <td style="${tdHora}"><b>${escapeHtml(w.estudioHora)}</b></td>
          <td style="${tdCell}">${escapeHtml(w.estudioTitulo)}</td>
          <td style="${tdCell} text-align:right; font-weight:bold; color:#000000;"><b>Cond./Lector:</b></td>
          <td style="${tdCell}">${escapeHtml(w.estudioCondLector)}</td>
        </tr>
        <tr>
          <td style="${tdHora}"><b>${escapeHtml(w.conclusionHora)}</b></td>
          <td colspan="2" style="${tdCell}"><span style="color:#7a0026;">•</span> ${escapeHtml(w.conclusionTitulo)}</td>
          <td style="${tdCell}">${escapeHtml(w.conclusionAsignado)}</td>
        </tr>
        <tr>
          <td style="${tdHora}"><b>${escapeHtml(w.horaCancionFin)}</b></td>
          <td style="${tdCell}"><span style="color:#7a0026;">•</span> ${escapeHtml(w.cancionFin)}</td>
          <td style="${tdCell} text-align:right; font-weight:bold; color:#54595f;"><b>Oración:</b></td>
          <td style="${tdCell}">${escapeHtml(w.oracionFin)}</td>
        </tr>
      </table>
      <p style="margin:0; height:12px; font-size:6pt; line-height:12px;">&nbsp;</p>
      ${idx === 1 ? '<br style="page-break-before:always;" />' : ''}
    `;
      })
      .join('');

    const htmlDoc = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(documentTitle)}</title>
        <style>
          @page {
            size: A4;
            margin: 0.7cm 0.8cm;
          }
          body {
            font-family: Calibri, Carlito, sans-serif;
            color: #000000;
            margin: 0;
          }
          p, div {
            margin: 0;
          }
        </style>
      </head>
      <body>
        <div style="text-align:center; font-size:18pt; font-weight:bold; border-top:2px solid #54595f; border-bottom:2px solid #54595f; padding:4px 0; margin-bottom:10px; color:#000000;">
          <b>${escapeHtml(documentTitle)}</b>
        </div>
        ${weeksHtml}
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff', htmlDoc], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `REUNION_ENTRE_SEMANA_${MONTH_NAMES[selectedMonth].toUpperCase()}_${selectedYear}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const inlineInputStyle: React.CSSProperties = {
    width: '100%',
    background: 'transparent',
    border: 'none',
    borderBottom: '1px dashed #cbd5e1',
    padding: '2px 4px',
    fontSize: '13px',
    color: '#111827',
    outline: 'none',
    fontFamily: 'inherit',
  };

  const availableYears = [2026, 2027, 2028, 2029];

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto', paddingBottom: '3rem' }}>
      {/* Barra de herramientas (no se imprime) */}
      <div className="no-print" style={{ marginBottom: '1.25rem' }}>
        <div className="page-header" style={{ marginBottom: '1rem' }}>
          <div>
            <h1 className="title" style={{ fontSize: 'clamp(1.4rem, 3.5vw, 1.9rem)', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <CalendarDays size={26} color="var(--primary)" />
              <span>Programa Mensual</span>
            </h1>
            <p style={{ color: 'var(--secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
              Edita fechas, partes y nombres (puedes escribir libremente o elegir publicadores registrados).
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {syncStatus === 'loading' && (
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: 'var(--secondary)',
                background: 'var(--card-bg)',
                border: '1px solid var(--card-border)',
                padding: '4px 10px',
                borderRadius: '999px',
              }}>
                <Loader2 size={14} className="animate-spin" /> Cargando mes...
              </span>
            )}
            {syncStatus === 'saving' && (
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: '#b45309',
                background: 'rgba(245, 158, 11, 0.14)',
                padding: '4px 10px',
                borderRadius: '999px',
              }}>
                <Loader2 size={14} className="animate-spin" /> Guardando en la nube...
              </span>
            )}
            {syncStatus === 'saved' && (
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: 'var(--accent-text)',
                background: 'var(--accent-soft)',
                padding: '4px 10px',
                borderRadius: '999px',
              }}>
                <Cloud size={14} /> Guardado en la nube
              </span>
            )}
            {syncStatus === 'error' && (
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: '#b91c1c',
                background: 'rgba(239, 68, 68, 0.12)',
                padding: '4px 10px',
                borderRadius: '999px',
              }}>
                <CloudOff size={14} /> Error al sincronizar
              </span>
            )}
          </div>
        </div>

        <div
          className="glass"
          style={{
            padding: '1rem',
            borderRadius: '12px',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.75rem',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {/* Mes y Año */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <select
              className="select"
              value={selectedMonth}
              onChange={(e) => handleChangeMonth(Number(e.target.value))}
              style={{ width: 'auto', minWidth: '130px', padding: '0.5rem 0.75rem', height: '40px' }}
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx}>{m}</option>
              ))}
            </select>

            <select
              className="select"
              value={selectedYear}
              onChange={(e) => handleChangeYear(Number(e.target.value))}
              style={{ width: 'auto', minWidth: '90px', padding: '0.5rem 0.75rem', height: '40px' }}
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>{yr}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleAddWeek}
              className="btn btn-secondary"
              style={{ height: '40px', padding: '0 0.85rem', fontSize: '0.85rem' }}
            >
              <Plus size={16} />
              <span>Agregar semana</span>
            </button>

            <button
              type="button"
              onClick={handleResetMonth}
              className="btn btn-secondary"
              title="Restablecer lunes del mes"
              style={{ height: '40px', padding: '0 0.75rem', fontSize: '0.85rem' }}
            >
              <RotateCcw size={15} />
            </button>

            <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
              <button
                type="button"
                onClick={handleUndo}
                disabled={past.length === 0}
                className="btn btn-secondary"
                title="Deshacer (Atrás)"
                style={{
                  height: '40px',
                  padding: '0 0.75rem',
                  fontSize: '0.85rem',
                  opacity: past.length === 0 ? 0.45 : 1,
                  cursor: past.length === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                <Undo2 size={16} />
                <span>Atrás</span>
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={future.length === 0}
                className="btn btn-secondary"
                title="Rehacer (Adelante)"
                style={{
                  height: '40px',
                  padding: '0 0.75rem',
                  fontSize: '0.85rem',
                  opacity: future.length === 0 ? 0.45 : 1,
                  cursor: future.length === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                <Redo2 size={16} />
                <span>Adelante</span>
              </button>
            </div>
          </div>

          {/* Acciones */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <button
              type="button"
              onClick={handleManualSave}
              disabled={syncStatus === 'saving' || syncStatus === 'loading'}
              className="btn btn-secondary"
              title="Guardar ahora en la base de datos"
              style={{
                height: '40px',
                padding: '0 0.85rem',
                fontSize: '0.85rem',
                opacity: syncStatus === 'saving' || syncStatus === 'loading' ? 0.6 : 1,
              }}
            >
              <Save size={16} />
              <span>{syncStatus === 'saving' ? 'Guardando...' : 'Guardar'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPreviewMode(!previewMode)}
              className="btn btn-secondary"
              style={{ height: '40px', padding: '0 0.9rem', fontSize: '0.85rem' }}
            >
              {previewMode ? <Edit3 size={16} /> : <Eye size={16} />}
              <span>{previewMode ? 'Seguir editando' : 'Vista previa'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportWord}
              className="btn"
              style={{
                height: '40px',
                padding: '0 0.9rem',
                fontSize: '0.85rem',
                background: 'var(--accent)',
                color: 'white',
              }}
            >
              <FileDown size={16} />
              <span>Descargar Word</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="btn btn-primary"
              style={{ height: '40px', padding: '0 0.95rem', fontSize: '0.85rem' }}
            >
              <Printer size={16} />
              <span>Imprimir / PDF</span>
            </button>
          </div>
        </div>

        {/* Aviso si hay un borrador local en este dispositivo distinto al de la nube */}
        {localDraftConflict && (
          <div
            style={{
              marginTop: '0.75rem',
              padding: '0.85rem 1rem',
              borderRadius: '10px',
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(217, 119, 6, 0.35)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.86rem', color: '#92400e', fontWeight: 500 }}>
              <UploadCloud size={18} style={{ flexShrink: 0 }} />
              <span>
                Tienes un borrador guardado localmente en este dispositivo para{' '}
                <strong>{MONTH_NAMES[selectedMonth]} {selectedYear}</strong> distinto al de la nube.
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={handleUseLocalDraft}
                className="btn"
                style={{
                  height: '34px',
                  padding: '0 0.85rem',
                  fontSize: '0.8rem',
                  background: '#d97706',
                  color: '#ffffff',
                }}
              >
                <UploadCloud size={15} />
                <span>Cargar mi borrador local y subirlo a la nube</span>
              </button>
              <button
                type="button"
                onClick={handleKeepCloudVersion}
                className="btn btn-secondary"
                style={{ height: '34px', padding: '0 0.75rem', fontSize: '0.8rem' }}
              >
                Mantener versión de la nube
              </button>
            </div>
          </div>
        )}

        {/* Aviso cuando un borrador local se sincronizó automáticamente a la nube */}
        {migratedNotice && (
          <div
            style={{
              marginTop: '0.75rem',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              background: 'var(--accent-soft)',
              border: '1px solid var(--card-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              fontSize: '0.85rem',
              color: 'var(--accent-text)',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 500 }}>
              <Cloud size={16} style={{ flexShrink: 0 }} />
              {migratedNotice}
            </span>
            <button
              type="button"
              onClick={() => setMigratedNotice(null)}
              aria-label="Cerrar aviso"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'inherit',
                cursor: 'pointer',
                padding: '2px',
                display: 'inline-flex',
              }}
            >
              <X size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Hoja del Programa (Plantilla Fiel) */}
      <div
        className="programa-sheet"
        style={{
          background: '#ffffff',
          color: '#111827',
          fontFamily: "'Calibri', 'Carlito', 'Liberation Sans', sans-serif",
          borderRadius: '10px',
          border: '1px solid var(--card-border)',
          boxShadow: 'var(--shadow-md)',
          padding: '1.5rem',
          overflowX: 'auto',
        }}
      >
        <div style={{ minWidth: '760px' }}>
          {/* Título principal de la plantilla */}
          <div
            className="programa-title-print"
            style={{
              borderTop: '3px solid #555555',
              borderBottom: '2px solid #999999',
              padding: '6px 0',
              marginBottom: '16px',
              textAlign: 'center',
            }}
          >
            {previewMode ? (
              <div style={{ fontSize: '18pt', fontWeight: 700, letterSpacing: '0.02em', color: '#000' }}>
                {documentTitle}
              </div>
            ) : (
              <input
                type="text"
                autoComplete="off"
                value={documentTitle}
                onChange={(e) => handleTitleChange(e.target.value)}
                style={{
                  width: '100%',
                  textAlign: 'center',
                  fontSize: '18pt',
                  fontWeight: 700,
                  letterSpacing: '0.02em',
                  color: '#000',
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                }}
              />
            )}
          </div>

          {/* Semanas del mes */}
          {weeks.map((week, weekIndex) => (
            <div
              key={week.id}
              className={`programa-week-block${
                weekIndex % 2 === 1 && weekIndex < weeks.length - 1 ? ' programa-page-break' : ''
              }`}
              style={{
                marginBottom: '24px',
                border: '1px solid #cbd5e1',
                position: 'relative',
                pageBreakInside: 'avoid',
              }}
            >
              {/* Barra discreta de semana en modo edición */}
              {!previewMode && (
                <div
                  className="no-print"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '4px 10px',
                    background: '#f8fafc',
                    borderBottom: '1px solid #e2e8f0',
                    fontSize: '11.5px',
                    color: '#64748b',
                  }}
                >
                  <span style={{ fontWeight: 700 }}>
                    Semana {weekIndex + 1} {week.esEspecial ? '· Anuncio especial' : ''}
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => handleToggleEspecial(week.id)}
                      style={{
                        background: week.esEspecial ? 'rgba(202, 138, 4, 0.16)' : '#ffffff',
                        border: '1px solid rgba(202, 138, 4, 0.45)',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        color: '#a16207',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                      }}
                    >
                      <Megaphone size={13} />
                      {week.esEspecial ? 'Volver a programa normal' : 'Semana especial / Anuncio'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestRemoveWeek(week)}
                      style={{
                        background: 'rgba(185, 28, 28, 0.08)',
                        border: '1px solid rgba(185, 28, 28, 0.25)',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        color: '#b91c1c',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                      }}
                    >
                      <Trash2 size={13} /> Eliminar semana
                    </button>
                  </div>
                </div>
              )}

              {week.esEspecial ? (
                <div>
                  <div style={{ borderBottom: '1px solid #cbd5e1', padding: '8px 10px', background: '#ffffff' }}>
                    {previewMode ? (
                      <div style={{ fontSize: '18px', fontWeight: 800, color: '#000' }}>
                        {week.fecha}
                      </div>
                    ) : (
                      <input
                        type="text"
                        autoComplete="off"
                        value={week.fecha}
                        onChange={(e) =>
                          updateWeek(week.id, (w) => ({ ...w, fecha: e.target.value }))
                        }
                        placeholder="Ej: Lunes 18 de Enero"
                        style={{
                          ...inlineInputStyle,
                          fontSize: '17px',
                          fontWeight: 800,
                          color: '#000',
                        }}
                      />
                    )}
                  </div>
                  <div
                    style={{
                      borderTop: '3px solid #b08000',
                      background: '#fefce8',
                      padding: '20px 16px',
                      textAlign: 'center',
                    }}
                  >
                    {!previewMode && (
                      <div
                        className="no-print"
                        style={{
                          display: 'flex',
                          justifyContent: 'center',
                          gap: '6px',
                          flexWrap: 'wrap',
                          marginBottom: '12px',
                        }}
                      >
                        {[
                          'SEMANA DE LA VISITA DEL SUPERINTENDENTE',
                          'ASAMBLEA DE CIRCUITO',
                          'ASAMBLEA REGIONAL',
                        ].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              updateWeek(week.id, (w) => ({ ...w, textoEspecial: preset }), true)
                            }
                            style={{
                              fontSize: '11px',
                              fontWeight: 600,
                              padding: '3px 8px',
                              borderRadius: '999px',
                              border: '1px solid #d4a017',
                              background: week.textoEspecial === preset ? '#b08000' : '#ffffff',
                              color: week.textoEspecial === preset ? '#ffffff' : '#854d0e',
                              cursor: 'pointer',
                            }}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    )}
                    {previewMode ? (
                      <>
                        <div style={{ fontSize: '19px', fontWeight: 800, color: '#7a0026', letterSpacing: '0.03em' }}>
                          {week.textoEspecial || 'SEMANA ESPECIAL'}
                        </div>
                        {week.notaEspecial && week.notaEspecial.trim() && (
                          <div style={{ fontSize: '14px', color: '#444444', marginTop: '6px' }}>
                            {week.notaEspecial}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <input
                          type="text"
                          autoComplete="off"
                          value={week.textoEspecial || ''}
                          onChange={(e) =>
                            updateWeek(week.id, (w) => ({ ...w, textoEspecial: e.target.value }))
                          }
                          placeholder="Ej: SEMANA DE ASAMBLEA DE CIRCUITO"
                          style={{
                            width: '100%',
                            textAlign: 'center',
                            fontSize: '18px',
                            fontWeight: 800,
                            color: '#7a0026',
                            letterSpacing: '0.03em',
                            background: 'transparent',
                            border: 'none',
                            borderBottom: '1px dashed #d4a017',
                            padding: '4px',
                            outline: 'none',
                            fontFamily: 'inherit',
                          }}
                        />
                        <input
                          type="text"
                          autoComplete="off"
                          value={week.notaEspecial || ''}
                          onChange={(e) =>
                            updateWeek(week.id, (w) => ({ ...w, notaEspecial: e.target.value }))
                          }
                          placeholder="Aclaración opcional (ej: No habrá reunión de entre semana)"
                          style={{
                            width: '100%',
                            maxWidth: '520px',
                            marginTop: '8px',
                            textAlign: 'center',
                            fontSize: '13.5px',
                            color: '#444444',
                            background: 'transparent',
                            border: 'none',
                            borderBottom: '1px dashed #cbd5e1',
                            padding: '3px',
                            outline: 'none',
                            fontFamily: 'inherit',
                          }}
                        />
                      </>
                    )}
                  </div>
                </div>
              ) : (
              <table
                style={{
                  width: '100%',
                  minWidth: '100%',
                  borderCollapse: 'collapse',
                  tableLayout: 'fixed',
                  color: '#111827',
                }}
              >
                <colgroup>
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '43%' }} />
                  <col style={{ width: '25%' }} />
                  <col style={{ width: '25%' }} />
                </colgroup>
                <tbody>
                  {/* Fila 1: Fecha + Lectura Bíblica | Presidente */}
                  <tr>
                    <td
                      colSpan={2}
                      style={{
                        border: '1px solid #cbd5e1',
                        padding: '8px 10px',
                        verticalAlign: 'top',
                        background: '#ffffff',
                      }}
                    >
                      {previewMode ? (
                        <>
                          <div style={{ fontSize: '18pt', fontWeight: 800, color: '#000' }}>
                            {week.fecha}
                          </div>
                          <div style={{ fontSize: '13pt', fontWeight: 700, color: '#000', marginTop: '2px' }}>
                            | {week.lecturaBiblica}
                          </div>
                        </>
                      ) : (
                        <>
                          <input
                            type="text"
                            value={week.fecha}
                            onChange={(e) =>
                              updateWeek(week.id, (w) => ({ ...w, fecha: e.target.value }))
                            }
                            placeholder="Ej: Lunes 4 de Enero"
                            style={{
                              ...inlineInputStyle,
                              fontSize: '17px',
                              fontWeight: 800,
                              color: '#000',
                            }}
                          />
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '3px' }}>
                            <span style={{ fontWeight: 800, fontSize: '15px', color: '#000' }}>|</span>
                            <input
                              type="text"
                              value={week.lecturaBiblica}
                              onChange={(e) =>
                                updateWeek(week.id, (w) => ({ ...w, lecturaBiblica: e.target.value }))
                              }
                              placeholder="Ej: Ezequiel 11,12"
                              style={{
                                ...inlineInputStyle,
                                fontSize: '14.5px',
                                fontWeight: 700,
                                color: '#000',
                              }}
                            />
                          </div>
                        </>
                      )}
                    </td>
                    <td
                      style={{
                        border: '1px solid #cbd5e1',
                        padding: '8px 10px',
                        textAlign: 'right',
                        fontWeight: 700,
                        fontSize: '14px',
                        verticalAlign: 'top',
                        background: '#ffffff',
                        color: '#000',
                      }}
                    >
                      Presidente:
                    </td>
                    <td
                      style={{
                        border: '1px solid #cbd5e1',
                        padding: '8px 10px',
                        verticalAlign: 'top',
                        background: '#ffffff',
                      }}
                    >
                      {previewMode ? (
                        <span style={{ fontSize: '14px', color: '#111' }}>{week.presidente}</span>
                      ) : (
                        <NameComboInput
                          value={week.presidente}
                          onChange={(val) => updateWeek(week.id, (w) => ({ ...w, presidente: val }))}
                          personas={personasOptions}
                          placeholder="Presidente"
                        />
                      )}
                    </td>
                  </tr>

                  {/* Fila 2: 7:30 Canción | Oración */}
                  <tr>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? (
                        week.horaCancionInicio
                      ) : (
                        <input
                          type="text"
                          value={week.horaCancionInicio}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, horaCancionInicio: e.target.value }))}
                          style={{ ...inlineInputStyle, fontWeight: 700, color: '#555' }}
                        />
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? (
                        <span><span style={{ color: '#54595f' }}>•</span> {week.cancionInicio}</span>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ color: '#54595f' }}>•</span>
                          <input
                            type="text"
                            value={week.cancionInicio}
                            onChange={(e) => updateWeek(week.id, (w) => ({ ...w, cancionInicio: e.target.value }))}
                            style={inlineInputStyle}
                          />
                        </div>
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', textAlign: 'right', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13.5px' }}>
                      Oración:
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }}>
                      {previewMode ? (
                        <span style={{ fontSize: '13px' }}>{week.oracionInicio}</span>
                      ) : (
                        <NameComboInput
                          value={week.oracionInicio}
                          onChange={(val) => updateWeek(week.id, (w) => ({ ...w, oracionInicio: val }))}
                          personas={personasOptions}
                          placeholder="Oración inicial"
                        />
                      )}
                    </td>
                  </tr>

                  {/* Fila 3: 7:35 Palabras de introducción */}
                  <tr>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? (
                        week.horaIntroduccion
                      ) : (
                        <input
                          type="text"
                          value={week.horaIntroduccion}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, horaIntroduccion: e.target.value }))}
                          style={{ ...inlineInputStyle, fontWeight: 700, color: '#555' }}
                        />
                      )}
                    </td>
                    <td colSpan={3} style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? (
                        <span><span style={{ color: '#54595f' }}>•</span> {week.introduccion}</span>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ color: '#54595f' }}>•</span>
                          <input
                            type="text"
                            value={week.introduccion}
                            onChange={(e) => updateWeek(week.id, (w) => ({ ...w, introduccion: e.target.value }))}
                            style={inlineInputStyle}
                          />
                        </div>
                      )}
                    </td>
                  </tr>

                  {/* SECCIÓN 1: TESOROS DE LA BIBLIA */}
                  <tr>
                    <td
                      colSpan={2}
                      style={{
                        background: '#54595f',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '13pt',
                        padding: '5px 10px',
                        letterSpacing: '0.02em',
                      }}
                    >
                      <b>TESOROS DE LA BIBLIA</b>
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', background: '#fff', padding: '5px' }} />
                    <td style={{ border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 700, color: '#54595f', fontSize: '13px', background: '#fff', padding: '5px' }}>
                      SALA A
                    </td>
                  </tr>

                  {/* Punto 1 */}
                  <tr>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? week.tesoro1Hora : (
                        <input
                          type="text"
                          value={week.tesoro1Hora}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, tesoro1Hora: e.target.value }))}
                          style={{ ...inlineInputStyle, fontWeight: 700, color: '#555' }}
                        />
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? week.tesoro1Titulo : (
                        <input
                          type="text"
                          value={week.tesoro1Titulo}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, tesoro1Titulo: e.target.value }))}
                          style={inlineInputStyle}
                        />
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }} />
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }}>
                      {previewMode ? (
                        <span style={{ fontSize: '13px' }}>{week.tesoro1SalaA}</span>
                      ) : (
                        <NameComboInput
                          value={week.tesoro1SalaA}
                          onChange={(val) => updateWeek(week.id, (w) => ({ ...w, tesoro1SalaA: val }))}
                          personas={personasOptions}
                          placeholder="Sala A"
                        />
                      )}
                    </td>
                  </tr>

                  {/* Punto 2 */}
                  <tr>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? week.tesoro2Hora : (
                        <input
                          type="text"
                          value={week.tesoro2Hora}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, tesoro2Hora: e.target.value }))}
                          style={{ ...inlineInputStyle, fontWeight: 700, color: '#555' }}
                        />
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? week.tesoro2Titulo : (
                        <input
                          type="text"
                          value={week.tesoro2Titulo}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, tesoro2Titulo: e.target.value }))}
                          style={inlineInputStyle}
                        />
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }} />
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }}>
                      {previewMode ? (
                        <span style={{ fontSize: '13px' }}>{week.tesoro2SalaA}</span>
                      ) : (
                        <NameComboInput
                          value={week.tesoro2SalaA}
                          onChange={(val) => updateWeek(week.id, (w) => ({ ...w, tesoro2SalaA: val }))}
                          personas={personasOptions}
                          placeholder="Sala A"
                        />
                      )}
                    </td>
                  </tr>

                  {/* Punto 3: Lectura de la Biblia (Sala B y Sala A - escribir o seleccionar) */}
                  <tr>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? week.lecturaHora : (
                        <input
                          type="text"
                          value={week.lecturaHora}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, lecturaHora: e.target.value }))}
                          style={{ ...inlineInputStyle, fontWeight: 700, color: '#555' }}
                        />
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? week.lecturaTitulo : (
                        <input
                          type="text"
                          value={week.lecturaTitulo}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, lecturaTitulo: e.target.value }))}
                          style={inlineInputStyle}
                        />
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }}>
                      {previewMode ? (
                        <span style={{ fontSize: '13px' }}>{week.lecturaSalaB}</span>
                      ) : (
                        <NameComboInput
                          value={week.lecturaSalaB}
                          onChange={(val) => updateWeek(week.id, (w) => ({ ...w, lecturaSalaB: val }))}
                          personas={personasOptions}
                          openOnType
                          placeholder="Sala B (escribir o elegir)"
                        />
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }}>
                      {previewMode ? (
                        <span style={{ fontSize: '13px' }}>{week.lecturaSalaA}</span>
                      ) : (
                        <NameComboInput
                          value={week.lecturaSalaA}
                          onChange={(val) => updateWeek(week.id, (w) => ({ ...w, lecturaSalaA: val }))}
                          personas={personasOptions}
                          openOnType
                          placeholder="Sala A (escribir o elegir)"
                        />
                      )}
                    </td>
                  </tr>

                  {/* SECCIÓN 2: SEAMOS MEJORES MAESTROS */}
                  <tr>
                    <td
                      colSpan={2}
                      style={{
                        background: '#b08000',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '13pt',
                        padding: '5px 10px',
                        letterSpacing: '0.02em',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span><b>SEAMOS MEJORES MAESTROS</b></span>
                        {!previewMode && (
                          <button
                            type="button"
                            className="no-print"
                            onClick={() => handleAddMaestroPart(week.id)}
                            style={{
                              background: 'rgba(255,255,255,0.22)',
                              color: '#fff',
                              border: 'none',
                              borderRadius: '4px',
                              padding: '2px 7px',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            + Parte
                          </button>
                        )}
                      </div>
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 700, color: '#54595f', fontSize: '13px', background: '#fff', padding: '5px' }}>
                      SALA B
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 700, color: '#54595f', fontSize: '13px', background: '#fff', padding: '5px' }}>
                      SALA A
                    </td>
                  </tr>

                  {week.maestros.map((part, partIndex) => {
                    const { tipo: partTipo, minutos: partMinutos } = getMaestroFields(part);
                    const formattedTitulo = formatMaestroTitulo(partIndex, partTipo, partMinutos);
                    return (
                    <tr key={part.id}>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13px' }}>
                        {previewMode ? part.hora : (
                          <input
                            type="text"
                            autoComplete="off"
                            value={part.hora}
                            onChange={(e) =>
                              updateWeek(week.id, (w) => ({
                                ...w,
                                maestros: w.maestros.map((m) =>
                                  m.id === part.id ? { ...m, hora: e.target.value } : m
                                ),
                              }))
                            }
                            style={{ ...inlineInputStyle, fontWeight: 700, color: '#555' }}
                          />
                        )}
                      </td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff', fontSize: '13px' }}>
                        {previewMode ? (
                          formattedTitulo
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ fontWeight: 600, color: '#111827', flexShrink: 0 }}>
                              {partIndex + 4}.
                            </span>
                            <select
                              value={partTipo}
                              onChange={(e) => {
                                const newTipo = e.target.value;
                                updateWeek(week.id, (w) => ({
                                  ...w,
                                  maestros: w.maestros.map((m, idx) =>
                                    m.id === part.id
                                      ? {
                                          ...m,
                                          tipo: newTipo,
                                          minutos: partMinutos,
                                          titulo: formatMaestroTitulo(idx, newTipo, partMinutos),
                                        }
                                      : m
                                  ),
                                }), true);
                              }}
                              style={{
                                flex: 1,
                                minWidth: 0,
                                background: 'transparent',
                                border: 'none',
                                borderBottom: '1px dashed #cbd5e1',
                                padding: '2px 2px',
                                fontSize: '13px',
                                color: '#111827',
                                outline: 'none',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                              }}
                            >
                              {MAESTROS_SECCIONES.map((sec) => (
                                <option key={sec} value={sec}>
                                  {sec}
                                </option>
                              ))}
                            </select>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: 0, color: '#555', fontSize: '12.5px' }}>
                              <span>(</span>
                              <input
                                type="number"
                                min={1}
                                max={5}
                                value={partMinutos}
                                onChange={(e) => {
                                  const newMins = e.target.value;
                                  updateWeek(week.id, (w) => ({
                                    ...w,
                                    maestros: w.maestros.map((m, idx) =>
                                      m.id === part.id
                                        ? {
                                            ...m,
                                            tipo: partTipo,
                                            minutos: newMins,
                                            titulo: formatMaestroTitulo(idx, partTipo, newMins),
                                          }
                                        : m
                                    ),
                                  }));
                                }}
                                style={{
                                  width: '34px',
                                  textAlign: 'center',
                                  background: 'transparent',
                                  border: 'none',
                                  borderBottom: '1px dashed #cbd5e1',
                                  padding: '1px 2px',
                                  fontSize: '12.5px',
                                  color: '#111827',
                                  outline: 'none',
                                  fontFamily: 'inherit',
                                }}
                              />
                              <span>min)</span>
                            </div>
                            {week.maestros.length > 1 && (
                              <button
                                type="button"
                                className="no-print"
                                onClick={() => handleRemoveMaestroPart(week.id, part.id)}
                                title="Quitar parte"
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#94a3b8',
                                  cursor: 'pointer',
                                  padding: '2px',
                                  flexShrink: 0,
                                }}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }}>
                        {previewMode ? (
                          <span style={{ fontSize: '13px' }}>{part.salaB}</span>
                        ) : (
                          <NameComboInput
                            value={part.salaB}
                            onChange={(val) =>
                              updateWeek(week.id, (w) => ({
                                ...w,
                                maestros: w.maestros.map((m) =>
                                  m.id === part.id ? { ...m, salaB: val } : m
                                ),
                              }))
                            }
                            personas={personasOptions}
                            allowPair
                            shortLastName
                            openOnType
                            placeholder="Nombre / Ayudante"
                          />
                        )}
                      </td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }}>
                        {previewMode ? (
                          <span style={{ fontSize: '13px' }}>{part.salaA}</span>
                        ) : (
                          <NameComboInput
                            value={part.salaA}
                            onChange={(val) =>
                              updateWeek(week.id, (w) => ({
                                ...w,
                                maestros: w.maestros.map((m) =>
                                  m.id === part.id ? { ...m, salaA: val } : m
                                ),
                              }))
                            }
                            personas={personasOptions}
                            allowPair
                            shortLastName
                            openOnType
                            placeholder="Nombre / Ayudante"
                          />
                        )}
                      </td>
                    </tr>
                    );
                  })}

                  {/* SECCIÓN 3: NUESTRA VIDA CRISTIANA */}
                  <tr>
                    <td
                      colSpan={2}
                      style={{
                        background: '#7a0026',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '13pt',
                        padding: '5px 10px',
                        letterSpacing: '0.02em',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span><b>NUESTRA VIDA CRISTIANA</b></span>
                        {!previewMode && (
                          <button
                            type="button"
                            className="no-print"
                            onClick={() => handleAddVidaPart(week.id)}
                            style={{
                              background: 'rgba(255,255,255,0.22)',
                              color: '#fff',
                              border: 'none',
                              borderRadius: '4px',
                              padding: '2px 7px',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            + Parte
                          </button>
                        )}
                      </div>
                    </td>
                    <td colSpan={2} style={{ border: '1px solid #cbd5e1', background: '#fff' }} />
                  </tr>

                  {/* Canción intermedia */}
                  <tr>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? week.horaCancionMedio : (
                        <input
                          type="text"
                          value={week.horaCancionMedio}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, horaCancionMedio: e.target.value }))}
                          style={{ ...inlineInputStyle, fontWeight: 700, color: '#555' }}
                        />
                      )}
                    </td>
                    <td colSpan={3} style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? (
                        <span><span style={{ color: '#7a0026' }}>•</span> {week.cancionMedio}</span>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ color: '#7a0026' }}>•</span>
                          <input
                            type="text"
                            value={week.cancionMedio}
                            onChange={(e) => updateWeek(week.id, (w) => ({ ...w, cancionMedio: e.target.value }))}
                            style={inlineInputStyle}
                          />
                        </div>
                      )}
                    </td>
                  </tr>

                  {/* Partes de Vida Cristiana */}
                  {week.vidaPartes.map((vp) => (
                    <tr key={vp.id}>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13px' }}>
                        {previewMode ? vp.hora : (
                          <input
                            type="text"
                            value={vp.hora}
                            onChange={(e) =>
                              updateWeek(week.id, (w) => ({
                                ...w,
                                vidaPartes: w.vidaPartes.map((v) =>
                                  v.id === vp.id ? { ...v, hora: e.target.value } : v
                                ),
                              }))
                            }
                            style={{ ...inlineInputStyle, fontWeight: 700, color: '#555' }}
                          />
                        )}
                      </td>
                      <td colSpan={2} style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff', fontSize: '13px' }}>
                        {previewMode ? (
                          vp.titulo
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <input
                              type="text"
                              value={vp.titulo}
                              onChange={(e) =>
                                updateWeek(week.id, (w) => ({
                                  ...w,
                                  vidaPartes: w.vidaPartes.map((v) =>
                                    v.id === vp.id ? { ...v, titulo: e.target.value } : v
                                  ),
                                }))
                              }
                              style={inlineInputStyle}
                            />
                            {week.vidaPartes.length > 1 && (
                              <button
                                type="button"
                                className="no-print"
                                onClick={() => handleRemoveVidaPart(week.id, vp.id)}
                                title="Quitar parte"
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#94a3b8',
                                  cursor: 'pointer',
                                  padding: '2px',
                                }}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }}>
                        {previewMode ? (
                          <span style={{ fontSize: '13px' }}>{vp.asignado}</span>
                        ) : (
                          <NameComboInput
                            value={vp.asignado}
                            onChange={(val) =>
                              updateWeek(week.id, (w) => ({
                                ...w,
                                vidaPartes: w.vidaPartes.map((v) =>
                                  v.id === vp.id ? { ...v, asignado: val } : v
                                ),
                              }))
                            }
                            personas={personasOptions}
                            placeholder="Asignado"
                          />
                        )}
                      </td>
                    </tr>
                  ))}

                  {/* Estudio bíblico */}
                  <tr>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? week.estudioHora : (
                        <input
                          type="text"
                          value={week.estudioHora}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, estudioHora: e.target.value }))}
                          style={{ ...inlineInputStyle, fontWeight: 700, color: '#555' }}
                        />
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? week.estudioTitulo : (
                        <input
                          type="text"
                          value={week.estudioTitulo}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, estudioTitulo: e.target.value }))}
                          style={inlineInputStyle}
                        />
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', textAlign: 'right', fontWeight: 700, color: '#000', background: '#fff', fontSize: '13px' }}>
                      Cond./Lector:
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }}>
                      {previewMode ? (
                        <span style={{ fontSize: '13px' }}>{week.estudioCondLector}</span>
                      ) : (
                        <NameComboInput
                          value={week.estudioCondLector}
                          onChange={(val) => updateWeek(week.id, (w) => ({ ...w, estudioCondLector: val }))}
                          personas={personasOptions}
                          allowPair
                          placeholder="Conductor / Lector"
                        />
                      )}
                    </td>
                  </tr>

                  {/* Palabras de conclusión */}
                  <tr>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? week.conclusionHora : (
                        <input
                          type="text"
                          value={week.conclusionHora}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, conclusionHora: e.target.value }))}
                          style={{ ...inlineInputStyle, fontWeight: 700, color: '#555' }}
                        />
                      )}
                    </td>
                    <td colSpan={2} style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? (
                        <span><span style={{ color: '#7a0026' }}>•</span> {week.conclusionTitulo}</span>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ color: '#7a0026' }}>•</span>
                          <input
                            type="text"
                            value={week.conclusionTitulo}
                            onChange={(e) => updateWeek(week.id, (w) => ({ ...w, conclusionTitulo: e.target.value }))}
                            style={inlineInputStyle}
                          />
                        </div>
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }}>
                      {previewMode ? (
                        <span style={{ fontSize: '13px' }}>{week.conclusionAsignado}</span>
                      ) : (
                        <NameComboInput
                          value={week.conclusionAsignado}
                          onChange={(val) => updateWeek(week.id, (w) => ({ ...w, conclusionAsignado: val }))}
                          personas={personasOptions}
                          placeholder="Presidente"
                        />
                      )}
                    </td>
                  </tr>

                  {/* Canción final y Oración */}
                  <tr>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? week.horaCancionFin : (
                        <input
                          type="text"
                          value={week.horaCancionFin}
                          onChange={(e) => updateWeek(week.id, (w) => ({ ...w, horaCancionFin: e.target.value }))}
                          style={{ ...inlineInputStyle, fontWeight: 700, color: '#555' }}
                        />
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff', fontSize: '13px' }}>
                      {previewMode ? (
                        <span><span style={{ color: '#7a0026' }}>•</span> {week.cancionFin}</span>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ color: '#7a0026' }}>•</span>
                          <input
                            type="text"
                            value={week.cancionFin}
                            onChange={(e) => updateWeek(week.id, (w) => ({ ...w, cancionFin: e.target.value }))}
                            style={inlineInputStyle}
                          />
                        </div>
                      )}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', textAlign: 'right', fontWeight: 700, color: '#555', background: '#fff', fontSize: '13.5px' }}>
                      Oración:
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', background: '#fff' }}>
                      {previewMode ? (
                        <span style={{ fontSize: '13px' }}>{week.oracionFin}</span>
                      ) : (
                        <NameComboInput
                          value={week.oracionFin}
                          onChange={(val) => updateWeek(week.id, (w) => ({ ...w, oracionFin: val }))}
                          personas={personasOptions}
                          placeholder="Oración final"
                        />
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
              )}
            </div>
          ))}

          {weeks.length === 0 && (
            <div
              className="no-print"
              style={{
                textAlign: 'center',
                padding: '2.5rem 1rem',
                color: '#64748b',
                border: '1px dashed #cbd5e1',
                borderRadius: '8px',
              }}
            >
              <p style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>
                No hay semanas en este mes.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button type="button" onClick={handleAddWeek} className="btn btn-primary">
                  <Plus size={16} /> Agregar semana
                </button>
                <button type="button" onClick={handleResetMonth} className="btn btn-secondary">
                  <RotateCcw size={16} /> Generar lunes del mes
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de confirmación para eliminar semana */}
      {weekToDelete && (
        <div
          className="modal-overlay no-print"
          onClick={() => setWeekToDelete(null)}
        >
          <div
            className="modal-content"
            style={{ maxWidth: '420px', borderRadius: '14px', padding: '1.5rem' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--foreground)', marginBottom: '0.5rem' }}>
              ¿Eliminar semana?
            </h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--secondary)', lineHeight: 1.5, marginBottom: '1.25rem' }}>
              Se eliminará el bloque de <strong style={{ color: 'var(--foreground)' }}>{weekToDelete.fecha || 'esta semana'}</strong> del programa de {MONTH_NAMES[selectedMonth]} {selectedYear}. Esta acción no se puede deshacer.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setWeekToDelete(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirmRemoveWeek}
              >
                <Trash2 size={15} />
                <span>Sí, eliminar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
