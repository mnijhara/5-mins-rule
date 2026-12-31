import React, { useEffect, useState } from 'react';
import { BookMarked, Plus, Trash2 } from 'lucide-react';
import { sanitizeStoryEntries, type StoryEntry } from '../lib/localData';

export type { StoryEntry };

const STORAGE_KEY = 'five_minute_mirror_story_bank_v1';

const CATEGORY_STYLES: Record<StoryEntry['category'], string> = {
  'high-stakes': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  vulnerable: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  humorous: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

export function StoryBankPanel() {
  const [stories, setStories] = useState<StoryEntry[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      // Persisted data is untrusted: malformed entries must not crash render.
      return raw ? sanitizeStoryEntries(JSON.parse(raw)) : [];
    } catch {
      return [];
    }
  });

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<StoryEntry['category']>('high-stakes');
  const [when, setWhen] = useState('');
  const [where, setWhere] = useState('');
  const [who, setWho] = useState('');
  const [what, setWhat] = useState('');
  const [spark, setSpark] = useState('');
  const [point, setPoint] = useState('');
  const [link, setLink] = useState('');
  const [saveError, setSaveError] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeStoryEntries(stories)));
      setSaveError('');
    } catch {
      // Never claim a story is banked when the browser refused to store it.
      setSaveError('This browser could not save your story bank (storage may be full or blocked). New stories will not survive a refresh until space is freed.');
    }
  }, [stories]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !point.trim()) return;
    setStories((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim(),
        category,
        when: when.trim(),
        where: where.trim(),
        who: who.trim(),
        what: what.trim(),
        spark: spark.trim(),
        point: point.trim(),
        link: link.trim(),
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    setTitle('');
    setWhen('');
    setWhere('');
    setWho('');
    setWhat('');
    setSpark('');
    setPoint('');
    setLink('');
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-yellow-400">
            <BookMarked className="h-3.5 w-3.5" />
            <span>Your Story Bank · Spark → Point → Link</span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Capture real moments you&apos;ve lived through. For vulnerable stories, share your scars—not your wounds.
          </p>
        </div>
        <span className="text-xs font-mono text-zinc-500">{stories.length} banked</span>
      </div>

      {saveError && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">{saveError}</p>
      )}
      <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
       <div><label htmlFor="story-title" className="text-[11px] font-medium text-zinc-400 mb-1 block">Working Title *</label>
         <input
          type="text"
          id="story-title" maxLength={300} value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Working title (e.g., The Night Before Orlando)"
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-400 focus:border-yellow-400 focus:outline-none"
        /></div><div><label htmlFor="story-category" className="text-[11px] font-medium text-zinc-400 mb-1 block">Category</label>
          
        <select
          id="story-category" value={category}
          onChange={(e) => setCategory(e.target.value as StoryEntry['category'])}
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-yellow-400 focus:outline-none"
        >
          <option value="high-stakes">High-Stakes (Inspire)</option>
          <option value="vulnerable">Vulnerable (Trust · Scars not wounds)</option>
          <option value="humorous">Humorous (Connect)</option>
        </select></div>

        <input
          type="text"
          id="story-when" aria-label="When" maxLength={300} value={when}
          onChange={(e) => setWhen(e.target.value)}
          placeholder="When (e.g., 30 mins before the pitch)"
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-400 focus:border-yellow-400 focus:outline-none"
        />
        <input
          type="text"
          id="story-where" aria-label="Where" maxLength={300} value={where}
          onChange={(e) => setWhere(e.target.value)}
          placeholder="Where (e.g., Backstage hallway)"
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-400 focus:border-yellow-400 focus:outline-none"
        />
        <input
          type="text"
          id="story-who" aria-label="Who" maxLength={300} value={who}
          onChange={(e) => setWho(e.target.value)}
          placeholder="Who (specific character & voice)"
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-400 focus:border-yellow-400 focus:outline-none"
        />
        <input
          type="text"
          id="story-what" aria-label="What happened" maxLength={1000} value={what}
          onChange={(e) => setWhat(e.target.value)}
          placeholder="What happened (chain of events)"
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-400 focus:border-yellow-400 focus:outline-none"
        />
       <div className="sm:col-span-2"><label htmlFor="story-spark" className="text-[11px] font-medium text-zinc-400 mb-1 block">The Spark</label>
         <input
          type="text"
          id="story-spark" maxLength={1000} value={spark}
          onChange={(e) => setSpark(e.target.value)}
          placeholder="The Spark (Peak emotion, action, or insight)"
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-400 focus:border-yellow-400 focus:outline-none"
        /></div><div><label htmlFor="story-point" className="text-[11px] font-medium text-zinc-400 mb-1 block">The Point *</label>
          
        <input
          type="text"
          id="story-point" maxLength={1000} value={point}
          onChange={(e) => setPoint(e.target.value)}
          placeholder="The Point: The reason I'm telling you this is because..."
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-400 focus:border-yellow-400 focus:outline-none"
        /></div><div><label htmlFor="story-link" className="text-[11px] font-medium text-zinc-400 mb-1 block">The Link</label>
          
        <div className="flex gap-2">
          <input
            type="text"
            id="story-link" maxLength={1000} value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="The Link (how it applies to the listener)"
            className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-400 focus:border-yellow-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!title.trim() || !point.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-yellow-400 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-yellow-300 disabled:bg-zinc-800 disabled:text-zinc-400 disabled:opacity-100"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Save</span>
          </button><span className="text-[11px] text-zinc-500 self-center whitespace-nowrap">* Title and Point required</span>
        </div></div>
      </form>

      {stories.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {stories.map((story) => (
            <div
              key={story.id}
              className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <span
                    className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase ${
                      CATEGORY_STYLES[story.category]
                    }`}
                  >
                    {story.category}
                  </span>
                  <h3 className="text-sm font-semibold text-zinc-100">{story.title}</h3>
                </div>
                {pendingDeleteId === story.id ? (
                  <span className="flex items-center gap-1 text-[11px]">
                    <button type="button" onClick={() => { setStories((prev) => prev.filter((s) => s.id !== story.id)); setPendingDeleteId(null); }} className="rounded bg-red-500/15 px-2 py-1 font-medium text-red-300 hover:bg-red-500/25">Delete</button>
                    <button type="button" onClick={() => setPendingDeleteId(null)} className="rounded px-2 py-1 text-zinc-400 hover:bg-zinc-800">Keep</button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPendingDeleteId(story.id)}
                    className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300"
                    aria-label={`Delete story ${story.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {story.spark && (
                <p className="text-xs text-zinc-400">
                  <strong className="text-zinc-200">Spark:</strong> {story.spark}
                </p>
              )}
              <p className="text-xs text-zinc-300">
                <strong className="text-yellow-400">Point:</strong> {story.point}
              </p>
              {story.link && (
                <p className="text-xs text-zinc-400">
                  <strong className="text-zinc-200">Link:</strong> {story.link}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
