import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { StepRail } from './components/StepRail';
const RecordStage = React.lazy(() => import('./components/RecordStage').then((m) => ({ default: m.RecordStage })));
const WaitStage = React.lazy(() => import('./components/WaitStage').then((m) => ({ default: m.WaitStage })));
const ListenStage = React.lazy(() => import('./components/ListenStage').then((m) => ({ default: m.ListenStage })));
const WatchStage = React.lazy(() => import('./components/WatchStage').then((m) => ({ default: m.WatchStage })));
const TranscriptStage = React.lazy(() => import('./components/TranscriptStage').then((m) => ({ default: m.TranscriptStage })));
const ArchiveView = React.lazy(() => import('./components/ArchiveView').then((m) => ({ default: m.ArchiveView })));
const MethodologyView = React.lazy(() => import('./components/MethodologyView').then((m) => ({ default: m.MethodologyView })));
const AudiobookLab = React.lazy(() => import('./components/AudiobookLab').then((m) => ({ default: m.AudiobookLab })));
import { LandingPage } from './components/LandingPage';
import { BrandLogo } from './components/BrandLogo';
import {
  clearAllLocalData,
  deleteSession,
  getAllSessions,
  getMediaBlobs,
  saveMediaBlobs,
  saveSession,
} from './lib/storage';
import { formatClock, formatSessionDate, isSessionUnlocked } from './lib/format';
import { createSampleSession } from './lib/sampleSession';;
import type {
  AppView,
  ListenChecklist,
  MirrorSession,
  MirrorStep,
  ObservationNote,
  SessionMediaBlobs,
  TranscriptAnalysis,
  VisualAudit,
  WatchChecklist,
} from './types/mirror';

// Hash routes make every view linkable/shareable (e.g. #/audiobook-lab for
// promotion, #/methodology for support) and keep refresh + back/forward on
// the view the user was on, instead of always landing back on the home page.
// Hash routing needs no server rewrites, so it works on any static host.
const VIEW_ROUTES: Record<AppView, { hash: string; title: string }> = {
  landing: { hash: '#/', title: 'VoiceMirror — The 5-Minute Mirror Communication Studio' },
  studio: { hash: '#/studio', title: 'Studio · VoiceMirror — The 5-Minute Mirror' },
  audiobook: { hash: '#/audiobook-lab', title: 'Audiobook Lab · VoiceMirror — The 5-Minute Mirror' },
  archive: { hash: '#/my-takes', title: 'My Takes · VoiceMirror — The 5-Minute Mirror' },
  methodology: { hash: '#/methodology', title: 'Methodology · VoiceMirror — The 5-Minute Mirror' },
};

const HASH_TO_VIEW: Record<string, AppView> = {
  '': 'landing',
  '#': 'landing',
  '#/': 'landing',
  '#/studio': 'studio',
  '#/audiobook-lab': 'audiobook',
  '#/audiobook': 'audiobook',
  '#/my-takes': 'archive',
  '#/archive': 'archive',
  '#/methodology': 'methodology',
};

function viewFromHash(hash: string): AppView {
  // Unknown hashes land on the home page rather than a dead view.
  return HASH_TO_VIEW[hash] ?? 'landing';
}

export default function App() {
  const [view, setViewState] = useState<AppView>(() =>
    typeof window === 'undefined' ? 'landing' : viewFromHash(window.location.hash)
  );
  const [sessions, setSessions] = useState<MirrorSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState<MirrorStep>(1);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [dataEpoch, setDataEpoch] = useState(0);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? null,
    [sessions, activeSessionId]
  );

  // Single navigation entry point: update the hash (pushes a history entry so
  // Back works) and let the hashchange listener sync state. If the hash is
  // already correct (e.g. re-clicking the current tab), just set state.
  const navigateToView = (next: AppView) => {
    const { hash } = VIEW_ROUTES[next];
    if (window.location.hash === hash) {
      setViewState(next);
      return;
    }
    window.location.hash = hash;
  };

  // Sync view state from the URL on back/forward and pasted deep links.
  useEffect(() => {
    const onHashChange = () => {
      setViewState(viewFromHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    document.title = VIEW_ROUTES[view].title;
  }, [view]);

  // Load saved sessions from IndexedDB on mount. A storage failure (another
  // tab blocking the DB upgrade, private-mode limits) must surface with a
  // retry, not leave the studio on "Loading..." forever.
  const loadSessions = async () => {
    try {
      const saved = await getAllSessions();
      setSessions(saved);
      if (saved.length > 0) {
        const latest = saved[0];
        setActiveSessionId(latest.id);
        setActiveStep(latest.currentStep);
      }
      setLoadError('');
    } catch {
      setLoadError(
        'Your saved takes could not be loaded from this browser. Close other VoiceMirror tabs, then try again — your recordings have not been deleted.'
      );
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => {
    void loadSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load media blobs for the active session and manage Object URLs cleanly
  useEffect(() => {
    let cancelled = false;
    let nextAudioUrl: string | null = null;
    let nextVideoUrl: string | null = null;

    (async () => {
      if (!activeSessionId) {
        setAudioBlob(null);
        setVideoBlob(null);
        setAudioUrl(null);
        setVideoUrl(null);
        return;
      }

      let blobs;
      try {
        blobs = await getMediaBlobs(activeSessionId);
      } catch {
        if (!cancelled) {
          setSaveError('The recording for this take could not be loaded from this browser. Try reloading; the take itself has not been deleted.');
        }
        return;
      }
      if (cancelled) return;

      if (blobs) {
        setAudioBlob(blobs.audioBlob);
        setVideoBlob(blobs.videoBlob ?? null);
        nextAudioUrl = URL.createObjectURL(blobs.audioBlob);
        nextVideoUrl = blobs.videoBlob ? URL.createObjectURL(blobs.videoBlob) : null;
        setAudioUrl(nextAudioUrl);
        setVideoUrl(nextVideoUrl);
      } else {
        setAudioBlob(null);
        setVideoBlob(null);
        setAudioUrl(null);
        setVideoUrl(null);
      }
    })();

    return () => {
      cancelled = true;
      if (nextAudioUrl) URL.revokeObjectURL(nextAudioUrl);
      if (nextVideoUrl) URL.revokeObjectURL(nextVideoUrl);
    };
  }, [activeSessionId]);

  const persistSession = async (updated: MirrorSession) => {
    try {
      await saveSession(updated);
      setSaveError('');
    } catch {
      // Keep working in memory, but never pretend the change was saved.
      setSaveError('This change could not be saved in this browser (storage may be full or blocked). It will be lost on refresh until saving works again.');
    }
    setSessions((prev) => {
      const exists = prev.some((s) => s.id === updated.id);
      const next = exists
        ? prev.map((s) => (s.id === updated.id ? updated : s))
        : [updated, ...prev];
      return next.sort((a, b) => b.createdAt - a.createdAt);
    });
  };

  const handleSessionCreated = async (
    session: MirrorSession,
    media: SessionMediaBlobs
  ) => {
    await saveMediaBlobs(media);
    await persistSession(session);
    setActiveSessionId(session.id);
    setActiveStep(2);
    navigateToView('studio');
  };

  const handleStartNewTake = () => {
    setActiveSessionId(null);
    setActiveStep(1);
    navigateToView('studio');
  };

  const handleLoadSample = async () => {
    const sample = createSampleSession();
    await persistSession(sample);
    setActiveSessionId(sample.id);
    setActiveStep(sample.currentStep);
    navigateToView('studio');
  };

  const handleSelectStep = async (step: MirrorStep) => {
    if (step === 1 && activeStep !== 1 && activeSession) {
      // Clicking Step 01 lets user start a fresh take
      handleStartNewTake();
      return;
    }
    setActiveStep(step);
    if (activeSession && activeSession.currentStep !== step) {
      await persistSession({ ...activeSession, currentStep: step });
    }
  };

  const handleUnlockEarly = async () => {
    if (!activeSession) return;
    const completed = Array.from(new Set<MirrorStep>([...activeSession.completedSteps, 2]));
    const updated: MirrorSession = {
      ...activeSession,
      bypassWait: true,
      currentStep: 3,
      completedSteps: completed,
    };
    await persistSession(updated);
    setActiveStep(3);
  };

  const handleProceedToListen = async () => {
    if (!activeSession) return;
    const completed = Array.from(new Set<MirrorStep>([...activeSession.completedSteps, 2]));
    const updated: MirrorSession = {
      ...activeSession,
      currentStep: 3,
      completedSteps: completed,
    };
    await persistSession(updated);
    setActiveStep(3);
  };

  const handleUpdateListenChecklist = async (listenChecklist: ListenChecklist) => {
    if (!activeSession) return;
    await persistSession({ ...activeSession, listenChecklist });
  };

  const handleUpdateWatchChecklist = async (watchChecklist: WatchChecklist) => {
    if (!activeSession) return;
    await persistSession({ ...activeSession, watchChecklist });
  };

  const handleAddNote = async (noteInput: Omit<ObservationNote, 'id' | 'createdAt'>) => {
    if (!activeSession) return;
    const newNote: ObservationNote = {
      ...noteInput,
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
    };
    await persistSession({
      ...activeSession,
      notes: [...activeSession.notes, newNote],
    });
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!activeSession) return;
    await persistSession({
      ...activeSession,
      notes: activeSession.notes.filter((n) => n.id !== noteId),
    });
  };

  const handleCompleteStep = async (completedStep: MirrorStep, nextStep: MirrorStep) => {
    if (!activeSession) return;
    const completed = Array.from(
      new Set<MirrorStep>([...activeSession.completedSteps, completedStep])
    );
    await persistSession({
      ...activeSession,
      currentStep: nextStep,
      completedSteps: completed,
    });
    setActiveStep(nextStep);
  };

  const handleSaveTranscript = async (transcript: TranscriptAnalysis) => {
    if (!activeSession) return;
    const completed = Array.from(new Set<MirrorStep>([...activeSession.completedSteps, 5]));
    await persistSession({
      ...activeSession,
      transcript,
      currentStep: 5,
      completedSteps: completed,
    });
  };

  const handleSaveVisualAudit = async (visualAudit: VisualAudit) => {
    if (!activeSession) return;
    await persistSession({
      ...activeSession,
      visualAudit,
    });
  };

  const handleSelectSessionFromArchive = (id: string) => {
    const found = sessions.find((s) => s.id === id);
    if (!found) return;
    setActiveSessionId(id);
    const unlocked = isSessionUnlocked(found.unlockAt, found.bypassWait);
    const targetStep: MirrorStep =
      !unlocked && found.currentStep > 2 ? 2 : found.currentStep;
    setActiveStep(targetStep);
    navigateToView('studio');
  };

  const handleDeleteSession = async (id: string) => {
    await deleteSession(id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) {
      setActiveSessionId(null);
      setActiveStep(1);
    }
  };

  const handleDeleteAllData = async () => {
    await clearAllLocalData();
    setSessions([]);
    setActiveSessionId(null);
    setActiveStep(1);
    // Remount components holding cached local state (e.g. focus habits).
    setDataEpoch((epoch) => epoch + 1);
  };

  const isUnlocked = activeSession
    ? isSessionUnlocked(activeSession.unlockAt, activeSession.bypassWait)
    : false;

  return (
  <div className={`min-h-screen flex flex-col transition-colors ${view === 'landing' ? 'bg-[#FAF7F2] text-[#111318]' : 'bg-[#0B0C0E] text-[#F5F5F4]'}`}>  
      {/* Strict 3-Zone Top Bar */}
      <header className={`w-full sticky top-0 z-30 backdrop-blur-md transition-colors ${view === 'landing' ? 'bg-[#FAF7F2]/90 border-b border-stone-200' : 'bg-[#0B0C0E]/90 border-b border-zinc-800'}`}>
       <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-5 whitespace-nowrap"> 
          <button
            type="button"
            onClick={() => navigateToView('landing')}
            className="shrink-0 cursor-pointer"
          >
            <BrandLogo variant={view === 'landing' ? 'light' : 'dark'} />
          </button>

          <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium overflow-x-auto whitespace-nowrap">
            <button
              type="button"
              onClick={() => navigateToView('studio')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'studio'
                  ? 'border-[#FACC15] text-[#F5F5F4]'
                 : view === 'landing' ? 'border-transparent text-stone-600 hover:text-[#111318]' : 'border-transparent text-[#9CA3AF] hover:text-[#F5F5F4]' 
              }`}
            >
              Studio
            </button>
            <button
              type="button"
              onClick={() => navigateToView('audiobook')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'audiobook'
                  ? 'border-[#FACC15] text-[#F5F5F4]'
                 : view === 'landing' ? 'border-transparent text-stone-600 hover:text-[#111318]' : 'border-transparent text-[#9CA3AF] hover:text-[#F5F5F4]' 
              }`}
            >
              Audiobook Lab
            </button>
      {sessions.length > 0 && (
    <button
              type="button"
              onClick={() => navigateToView('archive')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'archive'
                  ? 'border-[#FACC15] text-[#F5F5F4]'
                 : view === 'landing' ? 'border-transparent text-stone-600 hover:text-[#111318]' : 'border-transparent text-[#9CA3AF] hover:text-[#F5F5F4]' 
              }`}
            >
              My Takes ({sessions.length})
            </button>
      )}
            <button
              type="button"
              onClick={() => navigateToView('methodology')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'methodology'
                  ? 'border-[#FACC15] text-[#F5F5F4]'
                 : view === 'landing' ? 'border-transparent text-stone-600 hover:text-[#111318]' : 'border-transparent text-[#9CA3AF] hover:text-[#F5F5F4]' 
              }`}
            >
              Methodology
            </button>
          </nav>
          {view !== 'landing' && (
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleStartNewTake}
              className="px-4 py-2 rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Take
            </button>
          </div>
       )}
       </div>
      </header>

      {/* 5-Step Workflow Rail shown in Studio */}
      {view === 'studio' && (<div className="pt-3">
        <StepRail
          activeStep={activeStep}
          completedSteps={activeSession?.completedSteps ?? []}
          hasSession={Boolean(activeSession)}
          isUnlocked={isUnlocked}
          onSelectStep={handleSelectStep}
        /></div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
        <Suspense fallback={<div className="py-20 text-center text-sm text-zinc-400">Loading...</div>}>
        {saveError && (
          <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
            <span>{saveError}</span>
            <button type="button" onClick={() => setSaveError('')} className="font-medium underline underline-offset-2">Dismiss</button>
          </div>
        )}
        {!loaded ? (
          <div className="py-16 text-center text-sm text-[#9CA3AF]" role="status">
            Loading studio workspace...
          </div>
        ) : loadError ? (
          <div role="alert" className="mx-auto max-w-md space-y-4 py-16 text-center">
            <p className="text-sm text-[#9CA3AF]">{loadError}</p>
            <button
              type="button"
              onClick={() => { setLoaded(false); void loadSessions(); }}
              className="rounded-lg bg-[#FACC15] px-4 py-2 text-sm font-semibold text-[#0B0C0E] hover:bg-[#FDE047]"
            >
              Try loading my takes again
            </button>
          </div>
        ) : view === 'landing' ? (
          <LandingPage
            sessionCount={sessions.length}
            onStartStudio={() => navigateToView('studio')}
            onOpenArchive={() => navigateToView('archive')}
            onOpenMethodology={() => navigateToView('methodology')}
            onOpenAudiobook={() => navigateToView('audiobook')}
            onLoadSample={handleLoadSample}
          />
        ) : view === 'audiobook' ? (
          <AudiobookLab />
        ) : view === 'archive' ? (
          <ArchiveView
            sessions={sessions}
            activeSessionId={activeSessionId}
            onSelectSession={handleSelectSessionFromArchive}
            onDeleteSession={handleDeleteSession}
            onDeleteAllData={handleDeleteAllData}
            dataEpoch={dataEpoch}
            onStartNewTake={handleStartNewTake}
            onLoadSample={handleLoadSample}
          />
        ) : view === 'methodology' ? (
          <MethodologyView onStartNewTake={handleStartNewTake} />
        ) : (
          <>
            {/* Quiet Unboxed Session Context Strip when reviewing an active session */}
            {activeSession && activeStep > 1 && (
              <div className="mb-6 pb-4 border-b border-[#22262E] flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                  <span className="text-sm font-semibold text-[#F5F5F4]">
                    {activeSession.title}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatSessionDate(activeSession.createdAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {formatClock(activeSession.durationSeconds)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeSession.hasVideo ? 'Camera + Mic' : 'Audio Only'}</span>
                </div>

                {sessions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => navigateToView('archive')}
                    className="text-xs font-medium text-[#9CA3AF] hover:text-[#FACC15] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Switch Take
                  </button>
                )}
              </div>
            )}

            {activeStep === 1 || !activeSession ? (
              <RecordStage onSessionCreated={handleSessionCreated} />
            ) : activeStep === 2 ? (
              <WaitStage
                session={activeSession}
                onUnlockEarly={handleUnlockEarly}
                onProceedToListen={handleProceedToListen}
              />
            ) : activeStep === 3 ? (
              <ListenStage
                session={activeSession}
                audioBlob={audioBlob}
                audioUrl={audioUrl}
                onUpdateChecklist={handleUpdateListenChecklist}
                onAddNote={handleAddNote}
                onDeleteNote={handleDeleteNote}
                onCompleteStep={() => handleCompleteStep(3, 4)}
              />
            ) : activeStep === 4 ? (
              <WatchStage
                session={activeSession}
                videoUrl={videoUrl}
                onUpdateChecklist={handleUpdateWatchChecklist}
                onAddNote={handleAddNote}
                onDeleteNote={handleDeleteNote}
                onSaveVisualAudit={handleSaveVisualAudit}
                onCompleteStep={() => handleCompleteStep(4, 5)}
              />
            ) : (
              <TranscriptStage
                session={activeSession}
                audioBlob={audioBlob}
                videoBlob={videoBlob}
                audioUrl={audioUrl}
                videoUrl={videoUrl}
                onSaveTranscript={handleSaveTranscript}
                onOpenArchive={() => navigateToView('archive')}
                onStartNewTake={handleStartNewTake}
              />
            )}
          </>
        )}
      </Suspense>
      </main><footer className={`border-t py-6 text-center text-xs ${view === 'landing' ? 'border-stone-200 text-stone-500' : 'border-[#22262F] text-[#9CA3AF]'}`}>VoiceMirror · The 5-Minute Mirror · Recordings stay in your browser until you request an AI audit
        <span aria-hidden="true"> · </span>
        <a href="/privacy.html" className="underline underline-offset-2 hover:opacity-80">Privacy</a>
        <span aria-hidden="true"> · </span>
        <a href="/terms.html" className="underline underline-offset-2 hover:opacity-80">Terms</a>
      </footer>
    </div>
  );
}
