import { create } from 'zustand';
import type { Phase, ServerMsg, Stage, TrialInfo, TrialSummary, VoteInfo } from '../../shared/protocol.ts';

export interface Speech { text: string; vote?: VoteInfo; at: number }
export interface ChatLine { from: 'you' | 'actor' | 'system'; actor: string; text: string; at: number }
export interface Verdict { guilty: number; notGuilty: number; noVote: number; result: 'GUILTY' | 'NOT_GUILTY' | 'HUNG'; folder: string; quiet?: boolean }

interface State {
  conn: 'connecting' | 'open' | 'closed';
  claude: string | null | undefined;
  trial: TrialInfo | null;
  phase: Phase;
  speeches: Record<string, Speech>;
  working: Record<string, Stage>;
  failed: Record<string, string>;
  verdict: Verdict | null;
  error: string | null;
  selected: string | null;
  gavelAt: number;
  trials: TrialSummary[] | null;
  showHistory: boolean;
  setHistory: (v: boolean) => void;
  chat: ChatLine[];
  thinking: string | null;
  lastReply: { actor: string; text: string; at: number } | null;
  apply: (m: ServerMsg) => void;
  reset: () => void;
  select: (id: string | null) => void;
  setConn: (c: State['conn']) => void;
}

const blank = { trial: null, phase: 'idle' as Phase, speeches: {}, working: {}, failed: {}, verdict: null, error: null, selected: null, gavelAt: -1, chat: [] as ChatLine[], thinking: null as string | null, lastReply: null as State['lastReply'] };

export const useCourt = create<State>((set) => ({
  conn: 'connecting', claude: undefined, trials: null, showHistory: false, ...blank,
  setHistory: (showHistory) => set({ showHistory }),
  setConn: (conn) => set({ conn }),
  select: (selected) => set({ selected }),
  reset: () => set({ ...blank }),
  apply: (m) => set((s) => {
    switch (m.type) {
      case 'hello': return { claude: m.claude, conn: 'open' };
      case 'trial': return { ...blank, chat: (m.trial.round ?? 1) > 1 && !m.trial.restored ? s.chat : [], trial: m.trial, phase: 'opening' };
      case 'phase': return { phase: m.phase };
      case 'work': return { working: { ...s.working, [m.actor]: m.stage } };
      case 'speech': { const w = { ...s.working }; delete w[m.actor]; return { working: w, speeches: { ...s.speeches, [`${m.stage}/${m.actor}`]: { text: m.text, vote: m.vote, at: m.quiet ? 0 : Date.now() } } }; }
      case 'fail': { const w = { ...s.working }; delete w[m.actor]; return { working: w, failed: { ...s.failed, [`${m.stage}/${m.actor}`]: m.error } }; }
      case 'verdict': return { verdict: { guilty: m.guilty, notGuilty: m.notGuilty, noVote: m.noVote, result: m.result, folder: m.folder, quiet: m.quiet }, gavelAt: m.quiet ? -1 : Date.now() };
      case 'ask': return { chat: [...s.chat, { from: 'you', actor: m.actor, text: m.text, at: Date.now() }] };
      case 'trials': return { trials: m.list };
      case 'thinking': return { thinking: m.actor };
      case 'reply': return { thinking: null, chat: [...s.chat, { from: 'actor', actor: m.actor, text: m.text, at: Date.now() }], lastReply: m.quiet ? s.lastReply : { actor: m.actor, text: m.text, at: Date.now() } };
      case 'chatError': return { thinking: null, chat: [...s.chat, { from: 'system', actor: m.actor, text: m.message, at: Date.now() }] };
      case 'error': return { error: m.message, working: {} };
      default: return {};
    }
  }),
}));

/** Le dernier vote d'un juré, s'il a voté. */
export function voteOf(speeches: Record<string, Speech>, id: string) { return speeches[`jury/${id}`]?.vote ?? null; }
