'use client';

import { useState } from 'react';

interface WednesdayPickerProps {
  value: string;
  onChange: (date: string) => void;
  style?: React.CSSProperties;
}

const MIN_YEAR = 2026;
const DAY_NAMES = [
  'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'
];
const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

function parseValueDate(value: string): { year: number; month: number } | null {
  if (!value) return null;
  const dateStr = value.includes('T') ? value.split('T')[0] : value;
  const parts = dateStr.split('-').map(Number);
  if (parts.length === 3 && !parts.some(isNaN)) {
    return { year: parts[0], month: parts[1] - 1 };
  }
  return null;
}

export default function WednesdayPicker({ value, onChange, style }: WednesdayPickerProps) {
  const now = new Date();
  const initialDate = parseValueDate(value);
  const [selectedMonth, setSelectedMonth] = useState<number>(
    initialDate ? initialDate.month : now.getMonth()
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    initialDate ? Math.max(MIN_YEAR, initialDate.year) : Math.max(MIN_YEAR, now.getFullYear())
  );
  const [isOpen, setIsOpen] = useState(false);

  const maxYear = Math.max(2028, now.getFullYear() + 2);
  const availableYears = Array.from(
    { length: maxYear - MIN_YEAR + 1 },
    (_, i) => MIN_YEAR + i
  );

  // Días de reunión según el año:
  // Hasta 2026: Miércoles (3)
  // Desde 2027 en adelante: Lunes (1) y Sábado (6)
  const getMeetingDaysOfMonth = (year: number, month: number): Date[] => {
    const meetingDays: Date[] = [];
    const allowedWeekdays = year >= 2027 ? [1, 6] : [3];
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      if (allowedWeekdays.includes(date.getDay())) {
        meetingDays.push(date);
      }
    }

    return meetingDays;
  };

  const meetingDays = getMeetingDaysOfMonth(selectedYear, selectedMonth);

  const isAtMinBoundary = selectedYear <= MIN_YEAR && selectedMonth === 0;
  const isAtMaxBoundary = selectedYear >= maxYear && selectedMonth === 11;

  const handlePrevMonth = () => {
    if (isAtMinBoundary) return;
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (isAtMaxBoundary) return;
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const handleToggleOpen = () => {
    if (!isOpen) {
      const parsed = parseValueDate(value);
      if (parsed) {
        setSelectedYear(Math.max(MIN_YEAR, parsed.year));
        setSelectedMonth(parsed.month);
      }
    }
    setIsOpen(!isOpen);
  };

  const formatDate = (date: Date): string => {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const formatDateISO = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const handleSelectDate = (date: Date) => {
    // Send date in YYYY-MM-DD format to match database format
    onChange(formatDateISO(date));
    setIsOpen(false);
  };

  // Handle both ISO string and YYYY-MM-DD format
  const getDisplayDate = (): string => {
    if (!value) return 'Seleccionar...';
    try {
      const dateStr = value.includes('T') ? value.split('T')[0] : value;
      const date = new Date(dateStr + 'T00:00:00');
      if (isNaN(date.getTime())) return 'Seleccionar...';
      return formatDate(date);
    } catch {
      return 'Seleccionar...';
    }
  };

  const displayValue = getDisplayDate();

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        onClick={handleToggleOpen}
        style={{
          ...style,
          width: '100%',
          textAlign: 'left',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--accent)',
          color: 'white',
          fontWeight: '600',
          padding: '6px 10px',
          minHeight: '36px',
          borderRadius: '6px',
          border: 'none',
          transition: 'all 0.2s',
          fontSize: '0.9rem'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--accent-hover)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'var(--accent)';
        }}
      >
        <span style={{ fontSize: '0.875rem' }}>{displayValue}</span>
        <span style={{ fontSize: '0.75rem', marginLeft: '6px' }}>▼</span>
      </button>

      {isOpen && (
        <>
          {/* Overlay para cerrar al hacer clic fuera */}
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 999,
              background: 'rgba(0,0,0,0.1)',
            }}
            onClick={() => setIsOpen(false)}
          />

          {/* Dropdown - Responsive */}
          <div
            style={{
              position: 'fixed',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              background: 'var(--card-bg)',
              border: '2px solid var(--accent)',
              borderRadius: '12px',
              boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
              zIndex: 1000,
              width: 'calc(100vw - 2rem)',
              maxWidth: '400px',
              maxHeight: '80vh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Selector de mes y año */}
            <div style={{ 
              padding: '1rem 1.25rem',
              borderBottom: '1px solid var(--card-border)',
              background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 100%)',
              flexShrink: 0,
            }}>
              {/* Selector rápido de año */}
              <div style={{
                display: 'flex',
                justifyContent: 'center',
                gap: '0.4rem',
                marginBottom: '0.75rem',
                flexWrap: 'wrap',
              }}>
                {availableYears.map((yr) => {
                  const isActiveYear = yr === selectedYear;
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setSelectedYear(yr)}
                      style={{
                        padding: '0.25rem 0.7rem',
                        borderRadius: '999px',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                        fontWeight: '700',
                        background: isActiveYear ? 'white' : 'rgba(255,255,255,0.2)',
                        color: isActiveYear ? 'var(--accent)' : 'white',
                        transition: 'all 0.15s',
                      }}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  disabled={isAtMinBoundary}
                  style={{
                    padding: '0.75rem',
                    background: isAtMinBoundary ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.9)',
                    color: isAtMinBoundary ? 'rgba(255,255,255,0.5)' : 'var(--accent)',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: isAtMinBoundary ? 'not-allowed' : 'pointer',
                    fontSize: '1rem',
                    fontWeight: '700',
                    minWidth: '44px',
                    height: '44px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    if (!isAtMinBoundary) {
                      e.currentTarget.style.background = 'white';
                      e.currentTarget.style.transform = 'scale(1.05)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isAtMinBoundary) {
                      e.currentTarget.style.background = 'rgba(255,255,255,0.9)';
                      e.currentTarget.style.transform = 'scale(1)';
                    }
                  }}
                >
                  ◀
                </button>
                <div style={{ 
                  flex: 1, 
                  textAlign: 'center',
                  fontWeight: '700',
                  fontSize: 'clamp(1rem, 4vw, 1.25rem)',
                  color: 'white',
                  textShadow: '0 2px 4px rgba(0,0,0,0.1)',
                }}>
                  {MONTH_NAMES[selectedMonth]} {selectedYear}
                </div>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  disabled={isAtMaxBoundary}
                  style={{
                    padding: '0.75rem',
                    background: isAtMaxBoundary ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.9)',
                    color: isAtMaxBoundary ? 'rgba(255,255,255,0.5)' : 'var(--accent)',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: isAtMaxBoundary ? 'not-allowed' : 'pointer',
                    fontSize: '1rem',
                    fontWeight: '700',
                    minWidth: '44px',
                    height: '44px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    if (!isAtMaxBoundary) {
                      e.currentTarget.style.background = 'white';
                      e.currentTarget.style.transform = 'scale(1.05)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isAtMaxBoundary) {
                      e.currentTarget.style.background = 'rgba(255,255,255,0.9)';
                      e.currentTarget.style.transform = 'scale(1)';
                    }
                  }}
                >
                  ▶
                </button>
              </div>
            </div>

            {/* Lista de días de reunión - Scrollable */}
            <div style={{ 
              padding: '0.85rem 1rem',
              overflowY: 'auto',
              flex: 1,
            }}>
              {meetingDays.length === 0 ? (
                <div style={{ 
                  padding: '2rem 1rem',
                  textAlign: 'center',
                  color: 'var(--secondary)',
                  fontSize: '0.95rem',
                }}>
                  No hay días de reunión en este mes
                </div>
              ) : (
                meetingDays.map((meetingDate) => {
                  const dateISO = formatDateISO(meetingDate);
                  const valueDate = value ? (value.includes('T') ? value.split('T')[0] : value) : '';
                  const isSelected = dateISO === valueDate;
                  const dayOfWeek = meetingDate.getDay();
                  const dayLabel = DAY_NAMES[dayOfWeek];
                  const isSaturday = dayOfWeek === 6;

                  return (
                    <button
                      key={dateISO}
                      type="button"
                      onClick={() => handleSelectDate(meetingDate)}
                      style={{
                        width: '100%',
                        padding: '0.8rem 1.1rem',
                        textAlign: 'left',
                        background: isSelected 
                          ? 'linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 100%)' 
                          : 'var(--muted-bg)',
                        color: isSelected ? 'white' : 'var(--foreground)',
                        border: isSelected ? '2px solid var(--accent-hover)' : '1px solid var(--card-border)',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        fontSize: 'clamp(0.875rem, 3vw, 1rem)',
                        fontWeight: isSelected ? '700' : '500',
                        transition: 'all 0.2s',
                        marginBottom: '0.55rem',
                        boxShadow: isSelected 
                          ? 'var(--shadow-md)' 
                          : 'var(--shadow)',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.borderColor = 'var(--accent)';
                          e.currentTarget.style.transform = 'translateY(-2px)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.borderColor = 'var(--card-border)';
                          e.currentTarget.style.transform = 'translateY(0)';
                        }
                      }}
                    >
                      <div style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center',
                        gap: '0.5rem',
                        flexWrap: 'wrap',
                      }}>
                        <span style={{ fontWeight: '700' }}>{formatDate(meetingDate)}</span>
                        <span style={{ 
                          fontSize: 'clamp(0.75rem, 2.5vw, 0.875rem)',
                          opacity: isSelected ? 0.95 : 1,
                          fontWeight: '600',
                          background: isSelected
                            ? 'rgba(255,255,255,0.2)'
                            : isSaturday
                              ? 'var(--accent-soft)'
                              : 'var(--primary-soft)',
                          color: isSelected
                            ? 'white'
                            : isSaturday
                              ? 'var(--accent-text)'
                              : 'var(--primary-text)',
                          padding: '0.25rem 0.75rem',
                          borderRadius: '999px',
                        }}>
                          {dayLabel}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
