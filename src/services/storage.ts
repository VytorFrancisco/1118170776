import type { AppState, Colecao } from '@/types';
import { STORAGE_PREFIX } from '@/lib/constants';

/**
 * Camada única de persistência.
 *
 * Toda leitura/escrita do app passa por aqui. O resto do código não conhece
 * LocalStorage: conhece apenas a interface `PersistenceDriver`. Migrar para o
 * Supabase é escrever um driver novo e trocar uma linha no fim do arquivo —
 * nenhum componente ou serviço precisa mudar.
 */

export interface PersistenceDriver {
  readonly nome: string;
  ler<T>(chave: string): Promise<T | null>;
  escrever<T>(chave: string, valor: T): Promise<void>;
  apagar(chave: string): Promise<void>;
  listarChaves(): Promise<string[]>;
}

const disponivel = (): boolean => typeof window !== 'undefined' && !!window.localStorage;

class LocalStorageDriver implements PersistenceDriver {
  readonly nome = 'local-storage';

  async ler<T>(chave: string): Promise<T | null> {
    if (!disponivel()) return null;
    try {
      const raw = window.localStorage.getItem(chave);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch (err) {
      console.warn(`[storage] falha ao ler ${chave}`, err);
      return null;
    }
  }

  async escrever<T>(chave: string, valor: T): Promise<void> {
    if (!disponivel()) return;
    try {
      window.localStorage.setItem(chave, JSON.stringify(valor));
    } catch (err) {
      // Cota cheia: mantém o app funcionando em memória.
      console.warn(`[storage] falha ao gravar ${chave}`, err);
    }
  }

  async apagar(chave: string): Promise<void> {
    if (!disponivel()) return;
    window.localStorage.removeItem(chave);
  }

  async listarChaves(): Promise<string[]> {
    if (!disponivel()) return [];
    return Object.keys(window.localStorage);
  }
}

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * PONTO DE EXTENSÃO — SUPABASE (migração futura, já prevista no design)
 * ─────────────────────────────────────────────────────────────────────────────
 * Basta implementar a mesma interface e trocar o driver exportado abaixo:
 *
 *   import { createClient } from '@supabase/supabase-js';
 *   const sb = createClient(url, anonKey);
 *
 *   class SupabaseDriver implements PersistenceDriver {
 *     readonly nome = 'supabase';
 *     // Cada coleção vira uma linha única em `focoedital_state (chave text primary key, dados jsonb)`.
 *     // Alternativa mais normalizada: uma tabela por coleção, com user_id = auth.uid().
 *     async ler<T>(chave: string) {
 *       const { data } = await sb.from('focoedital_state').select('dados').eq('chave', chave).single();
 *       return (data?.dados as T) ?? null;
 *     }
 *     async escrever<T>(chave: string, valor: T) {
 *       await sb.from('focoedital_state').upsert({ chave, dados: valor, user_id: (await sb.auth.getUser()).data.user?.id });
 *     }
 *     async apagar(chave: string) { await sb.from('focoedital_state').delete().eq('chave', chave); }
 *     async listarChaves() {
 *       const { data } = await sb.from('focoedital_state').select('chave');
 *       return (data ?? []).map((r) => r.chave);
 *     }
 *   }
 *
 * Como o contrato é assíncrono, o `AppProvider` já foi escrito pensando em
 * latência de rede (hidrata em efeito, mantém estado em memória, grava com debounce).
 * ─────────────────────────────────────────────────────────────────────────────
 */

const COLECOES: Colecao[] = [
  'materias',
  'erros',
  'revisoes',
  'sessoes',
  'fixacoes',
  'ciclo',
  'edital',
  'config',
  'meta',
];

export const chaveColecao = (c: Colecao): string => `${STORAGE_PREFIX}:${c}`;

export class StorageService {
  constructor(private driver: PersistenceDriver) {}

  get driverNome(): string {
    return this.driver.nome;
  }

  async carregar(): Promise<AppState | null> {
    const partes = await Promise.all(
      COLECOES.map(async (c) => [c, await this.driver.ler<unknown>(chaveColecao(c))] as const),
    );
    const map = new Map(partes);
    const meta = map.get('meta') as AppState['meta'] | null;
    const config = map.get('config') as AppState['config'] | null;
    if (!meta || !config) return null; // primeira abertura → precisa de seed
    return {
      materias: (map.get('materias') as AppState['materias']) ?? [],
      erros: (map.get('erros') as AppState['erros']) ?? [],
      revisoes: (map.get('revisoes') as AppState['revisoes']) ?? [],
      sessoes: (map.get('sessoes') as AppState['sessoes']) ?? [],
      fixacoes: (map.get('fixacoes') as AppState['fixacoes']) ?? [],
      ciclo: (map.get('ciclo') as AppState['ciclo']) ?? null,
      edital: (map.get('edital') as AppState['edital']) ?? null,
      config,
      meta,
    };
  }

  /** Gravação em paralelo: uma chave por coleção, sem reescrever o estado inteiro. */
  async persistir(state: AppState): Promise<void> {
    await Promise.all(
      COLECOES.map((c) => this.driver.escrever(chaveColecao(c), state[c])),
    );
  }

  async persistirColecao<K extends Colecao>(c: K, valor: AppState[K]): Promise<void> {
    await this.driver.escrever(chaveColecao(c), valor);
  }

  async limpar(): Promise<void> {
    await Promise.all(COLECOES.map((c) => this.driver.apagar(chaveColecao(c))));
  }

  /** Backup exportável (JSON) — funciona igual com driver remoto. */
  async exportar(): Promise<string> {
    const state = await this.carregar();
    return JSON.stringify(
      { app: 'focoedital', versao: 1, driver: this.driver.nome, gerado_em: new Date().toISOString(), state },
      null,
      2,
    );
  }

  async importar(raw: string): Promise<AppState> {
    const parsed = JSON.parse(raw) as { state?: AppState };
    if (!parsed.state?.config || !Array.isArray(parsed.state.materias)) {
      throw new Error('Arquivo de backup inválido para o FocoEdital.');
    }
    await this.persistir(parsed.state);
    return parsed.state;
  }
}

export const storage = new StorageService(new LocalStorageDriver());
