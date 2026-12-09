import type { ReactNode } from 'react';

/** Jamais de chemin complet ni de nom d'utilisateur à l'écran. */
export function tilde(p: string) { return p.replace(/^\/Users\/[^/]+/, '~').replace(/^\/home\/[^/]+/, '~').replace(/^[A-Z]:\\Users\\[^\\]+/, '~'); }

function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p));
}

/** Un mini rendu de texte : titres « ## », listes, gras. Suffit pour les plaidoiries et le jugement. */
export function Md({ text }: { text: string }) {
  const out: ReactNode[] = []; let list: ReactNode[] = [];
  const flush = () => { if (list.length) { out.push(<ul key={out.length}>{list}</ul>); list = []; } };
  text.split('\n').forEach((raw, i) => {
    const l = raw.trim();
    if (!l) { flush(); return; }
    const h = /^#{1,4}\s+(.*)$/.exec(l);
    if (h) { flush(); out.push(<h4 key={`h${i}`}>{inline(h[1]!)}</h4>); return; }
    const li = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(l);
    if (li) { list.push(<li key={`l${i}`}>{inline(li[1]!)}</li>); return; }
    flush(); out.push(<p key={`p${i}`}>{inline(l)}</p>);
  });
  flush();
  return <div className="md">{out}</div>;
}

export function short(text: string, n: number) {
  const t = text.replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t;
}
