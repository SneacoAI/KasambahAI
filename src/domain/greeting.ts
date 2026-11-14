/**
 * The words the dashboards open with. The app speaks to a person by name and says where
 * the day stands in one plain sentence, before any list.
 */
const HONORIFICS = new Set(['ate', 'kuya', 'manang', 'manong', 'nanay', 'tatay', 'tita', 'tito', 'lola', 'lolo', 'yaya', 'aling', 'mang', 'ma', 'sir', 'maam', "ma'am"]);

/** "Carmen Reyes" -> "Carmen"; "Ate Lorna Dizon" -> "Ate Lorna". */
export function shortName(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  if (words.length > 1 && HONORIFICS.has(words[0].toLowerCase().replace(/\.$/, ''))) return `${words[0]} ${words[1]}`;
  return words[0];
}

function hourIn(timezone: string, now: Date): number {
  const hour = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', hour12: false }).format(now);
  return Number(hour) % 24;
}

export type GreetingLanguage = 'en' | 'fil';

/** Time-of-day greeting in the household's timezone, not the phone's. */
export function greeting(timezone: string, name: string | null | undefined, language: GreetingLanguage = 'en', now: Date = new Date()): string {
  const hour = hourIn(timezone, now);
  const part = hour < 12 ? 0 : hour < 18 ? 1 : 2;
  const words = language === 'fil' ? ['Magandang umaga', 'Magandang hapon', 'Magandang gabi'] : ['Good morning', 'Good afternoon', 'Good evening'];
  const who = shortName(name);
  return who ? `${words[part]}, ${who}.` : `${words[part]}.`;
}

const WORDS = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const word = (n: number) => WORDS[n] ?? String(n);

/** The owner's day in a sentence. Work waiting for review is not counted as done. */
export function ownerDayLine(done: number, due: number): string {
  if (due === 0) return 'Nothing is due today.';
  if (done >= due) return due === 1 ? 'Today’s chore is done.' : `All ${word(due).toLowerCase()} done today.`;
  if (done === 0) return due === 1 ? 'One chore today.' : `${word(due)} chores today.`;
  return `${word(done)} of ${word(due).toLowerCase()} done.`;
}

/** The helper's day in a sentence. */
export function helperDayLine(left: number, today: number): string {
  if (today === 0 && left === 0) return 'No chores today.';
  if (left === 0) return 'Tapos na lahat. All done.';
  return left === 1 ? 'One left today.' : `${word(left)} left today.`;
}
