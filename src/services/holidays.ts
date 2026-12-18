export interface ItalianHoliday {
  name: string;
  type: 'nazionale' | 'Milano' | 'aziendale';
}

function easterSunday(year: number): Date {
  // Computus gregoriano: algoritmo di Meeus/Jones/Butcher.
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

export function getItalianHoliday(date: Date): ItalianHoliday | null {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const fixed: Record<string, ItalianHoliday> = {
    '1-1': { name: 'Capodanno', type: 'nazionale' },
    '6-1': { name: 'Epifania', type: 'nazionale' },
    '25-4': { name: 'Liberazione', type: 'nazionale' },
    '1-5': { name: 'Festa del Lavoro', type: 'nazionale' },
    '2-6': { name: 'Festa della Repubblica', type: 'nazionale' },
    '15-8': { name: 'Ferragosto', type: 'nazionale' },
    '16-8': { name: 'Festa del Commercio', type: 'aziendale' },
    '1-11': { name: 'Ognissanti', type: 'nazionale' },
    '7-12': { name: 'Sant’Ambrogio', type: 'Milano' },
    '8-12': { name: 'Immacolata', type: 'nazionale' },
    '25-12': { name: 'Natale', type: 'nazionale' },
    '26-12': { name: 'Santo Stefano', type: 'nazionale' }
  };
  const fixedHoliday = fixed[`${day}-${month}`];
  if (fixedHoliday) return fixedHoliday;

  const easterMonday = easterSunday(date.getFullYear());
  easterMonday.setDate(easterMonday.getDate() + 1);
  if (
    date.getFullYear() === easterMonday.getFullYear() &&
    date.getMonth() === easterMonday.getMonth() &&
    date.getDate() === easterMonday.getDate()
  ) {
    return { name: 'Pasquetta', type: 'nazionale' };
  }
  return null;
}


/**
 * Chiusure filiale oltre le festività di calendario.
 * - Ponte Capodanno: se Capodanno cade di venerdì, il sabato 2 gennaio la filiale resta chiusa.
 * - closedDates in rules (YYYY-MM-DD) per chiusure manuali/ponte aziendali.
 */
export function getBranchClosure(
  date: Date,
  closedDates?: string[]
): ItalianHoliday | null {
  const calendar = getItalianHoliday(date);
  if (calendar) return calendar;

  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  if (closedDates && closedDates.includes(key)) {
    return { name: 'Chiusura filiale', type: 'aziendale' };
  }

  // Ponte Capodanno: 2 gennaio se l'1 è Capodanno (sempre) e oggi è sabato
  // oppure in generale il 2 gennaio come chiusura commerciale di ponte quando Capodanno è ven/sab.
  if (m === 0 && d === 2) {
    const capodanno = new Date(y, 0, 1);
    const capDow = capodanno.getDay(); // 0 dom ... 5 ven 6 sab
    // Venerdì (5) o Giovedì (4): ponte tipico sul sabato 2
    if (capDow === 5 || capDow === 4) {
      return { name: 'Ponte Capodanno', type: 'aziendale' };
    }
  }

  return null;
}
