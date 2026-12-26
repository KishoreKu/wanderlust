import { useEffect, useState } from 'react';
import { ArrowUpRight, Briefcase, Check, Globe, PawPrint, Plug, Users, Wallet } from 'lucide-react';

import { groups as catalog } from '../data/travelProducts';

const icons = { 'Budget picks': Wallet, 'Carry-on': Briefcase, International: Globe, Tech: Plug, 'Pet travel': PawPrint, Family: Users };
const groups = catalog.map(group => ({ ...group, icon: icons[group.name] }));

const storageKey = 'gubbu.packed.v1';
function readPacked() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}

export default function TravelEssentials() {
  const [filter, setFilter] = useState('All');
  const [packed, setPacked] = useState(readPacked);
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    const previous = document.title;
    document.title = 'Travel essentials & packing checklist | Westley Labs Travel';
    return () => { document.title = previous; };
  }, []);

  function toggle(name) {
    const next = new Set(packed);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setPacked(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...next]));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }

  const visible = groups.filter(group => filter === 'All' || filter === group.name);
  const count = groups.flatMap(group => group.items).filter(({ title }) => packed.has(title)).length;

  return (
    <div className="pt-16 text-[#102e56] bg-white">
      <header className="bg-[#eaf5ff]">
        <div className="max-w-6xl mx-auto flex items-center flex-col sm:flex-row px-5 md:px-8 py-7 sm:py-10">
          <div className="flex-1">
            <h1 className="font-bold text-4xl md:text-5xl lg:text-6xl tracking-tight">Travel essentials</h1>
            <p className="max-w-md mt-4 text-lg leading-relaxed">Check off what’s already in your bag. Browse 20 picks for what you still need.</p>
            <p role="status" className="mt-5 text-sm font-medium flex gap-2 items-center">
              <Check size={18} aria-hidden="true" />
              {count} packed · {saved ? 'Saved on this device' : 'Changes saved for this visit only'}
            </p>
          </div>
          <img src="/travel-case.svg" alt="" width="520" height="330" className="w-56 sm:w-2/5 mt-3 sm:mt-0" />
        </div>
      </header>
      <div className="max-w-6xl mx-auto px-5 md:px-8 py-8">
        <div role="group" aria-label="Filter travel essentials" className="flex flex-wrap gap-2">
          {['All', ...groups.map(group => group.name)].map(name => (
            <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}
              className="rounded-full border border-blue-200 px-4 py-3 font-medium text-sm hover:border-blue-700 aria-pressed:bg-blue-700 aria-pressed:text-white aria-pressed:border-blue-700">
              {name}
            </button>
          ))}
        </div>
        <p className="mt-5 text-sm text-slate-600">As an Amazon Associate, Gubbu earns from qualifying purchases. Product links open Amazon US.</p>
        {visible.map(group => (
          <section key={group.name} className="my-10">
            <h2 className="flex gap-3 items-center font-bold text-2xl tracking-tight"><group.icon className="text-blue-700" aria-hidden="true" />{group.name}</h2>
            <div className={`grid sm:grid-cols-2 gap-6 md:gap-9 mt-4 ${group.items.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
              {group.items.map(({ title, product, tip, asin }) => (
                <article key={title} className="flex flex-col items-start border-t border-slate-200 pt-3">
                  <label className="flex items-center gap-3 cursor-pointer py-2 text-lg font-semibold">
                    <input type="checkbox" checked={packed.has(title)} onChange={() => toggle(title)}
                      className="w-5 h-5 accent-blue-700" />
                    {title}
                  </label>
                  <h3 className="font-semibold text-blue-900">{product}</h3>
                  <p className="text-slate-600 leading-relaxed mt-1 mb-3 flex-1">{tip}</p>
                  <a href={`https://gubbu-api.westleylabs.com/go/amazon?${new URLSearchParams({ asin, market: 'US', source: 'travel-essentials' })}`}
                    rel="sponsored nofollow noopener" target="_blank" aria-label={`View on Amazon — ${product} (paid link)`}
                    className="inline-flex gap-2 items-center rounded-lg bg-blue-700 hover:bg-blue-800 px-4 py-3 text-sm font-semibold text-white">
                    View on Amazon <ArrowUpRight size={18} aria-hidden="true" />
                  </a>
                  <span className="mt-1 text-xs text-slate-600">Paid link</span>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
