export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

let seq = 0;
export function uid(prefix = 'id'): string {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}${seq.toString(36)}${Math.floor(
    Math.random() * 1e6,
  ).toString(36)}`;
}

/** Remove acentos e caixa — base de toda a comparação heurística. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function tokens(texto: string): string[] {
  return normalizar(texto)
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

export function chaveDia(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d) : d;
  const m = `${x.getMonth() + 1}`.padStart(2, '0');
  const dia = `${x.getDate()}`.padStart(2, '0');
  return `${x.getFullYear()}-${m}-${dia}`;
}

export function inicioDia(d = new Date()): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Segunda-feira da semana da data informada. */
export function inicioSemana(d = new Date()): Date {
  const x = inicioDia(d);
  const dow = (x.getDay() + 6) % 7; // 0 = segunda
  x.setDate(x.getDate() - dow);
  return x;
}

export function addMin(d: Date | string, minutos: number): Date {
  const x = new Date(typeof d === 'string' ? Date.parse(d) : d.getTime());
  x.setMinutes(x.getMinutes() + minutos);
  return x;
}

export function addDias(d: Date | string, dias: number): Date {
  return addMin(d, dias * 24 * 60);
}

/** 92 -> "01h32" */
export function formatarMinutos(min: number): string {
  const total = Math.max(0, Math.round(min));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${`${h}`.padStart(2, '0')}h${`${m}`.padStart(2, '0')}`;
}

/** 12 -> "12min"; 75 -> "1h15" */
export function formatarDuracao(min: number): string {
  const total = Math.max(0, Math.round(min));
  if (total < 60) return `${total}min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h}h` : `${h}h${`${m}`.padStart(2, '0')}`;
}

export function formatarRelogio(seg: number): string {
  const s = Math.max(0, Math.round(seg));
  return `${`${Math.floor(s / 60)}`.padStart(2, '0')}:${`${s % 60}`.padStart(2, '0')}`;
}

export function diaCurto(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit' }).replace('.', '');
}

export function desdeQuando(iso: string): string {
  const diff = Date.now() - Date.parse(iso);
  const min = Math.round(diff / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min}min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.round(h / 24);
  if (d < 30) return `há ${d}d`;
  return new Date(iso).toLocaleDateString('pt-BR');
}

/** Espelho de desdeQuando para datas futuras: "em 3h", "em 2d". */
export function paraQuando(iso: string): string {
  const diff = Date.parse(iso) - Date.now();
  const min = Math.round(diff / 60000);
  if (min <= 0) return 'agora';
  if (min < 60) return `em ${min}min`;
  const h = Math.round(min / 60);
  if (h < 24) return `em ${h}h`;
  const d = Math.round(h / 24);
  if (d < 30) return `em ${d}d`;
  return new Date(iso).toLocaleDateString('pt-BR');
}

/** Vence a revisão? negativo = ainda falta. */
export function minutosAte(iso: string): number {
  return Math.round((Date.parse(iso) - Date.now()) / 60000);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Arredonda para o múltiplo mais próximo (usado para durações de bloco). */
export function arredondar(n: number, passo: number): number {
  return Math.round(n / passo) * passo;
}

/** Embaralhamento determinístico — a mesma análise sempre dá as mesmas questões. */
export function embaralharSeed<T>(lista: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const arr = [...lista];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    const j = ((h >>> 0) % (i + 1)) | 0;
    [arr[i], arr[j]] = [arr[j] as T, arr[i] as T];
  }
  return arr;
}

export function titleCase(texto: string): string {
  return texto.replace(/\b\w/g, (c) => c.toUpperCase());
}
