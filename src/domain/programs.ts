// Рекомендация программы по анкете. Перенос логики quizSubmit из index.html.

export interface QuizAnswers {
  goal: string; // 'loss' | 'gain' | 'maintain' | 'strength' | 'sport'
  sport: string; // 'cf' | 'pl' | 'bb' | 'run' | 'fight'
  lvl: string; // 'nov' | 'mid' | 'exp'
  days: number;
  place: string; // 'gym' | 'home'
}

const SPORT_MAP: Record<string, string> = { pl: 'pl4', bb: 'bb5', cf: 'cf3', run: 'run2', fight: 'fight3' };

export function recommendProgramId(q: QuizAnswers): string {
  if (q.goal === 'sport') return SPORT_MAP[q.sport] || 'cf3';
  if (q.goal === 'loss') return q.place === 'home' ? 'home3' : 'metab3';
  if (q.goal === 'maintain') return 'maint2';
  if (q.goal === 'strength') return q.lvl === 'nov' ? 'five5' : q.lvl === 'exp' ? 'pl4' : 'str4';
  // gain
  if (q.lvl === 'exp' && q.days >= 5) return 'bb5';
  if (q.days >= 6) return 'ppl6';
  if (q.days >= 4 && q.lvl !== 'nov') return 'ul4';
  return 'fb3';
}
