import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  X, Volume2, VolumeX, Play, Pause, RotateCcw, SkipForward, Flag, Trophy, Clock, Repeat, Zap, Phone, ArrowRight, Info,
  Settings2, Maximize, Minimize, Gauge, Target, Mic,
} from 'lucide-react';
import { TECHNIQUES, TECHNIQUE_TYPES } from '../data/techniques';
import { HAS_PRERECORDED_AUDIO } from '../data/audioManifest';
import { buildSession, elapsedTotal, roundsCompleted, workSeconds } from '../lib/session';
import { techniqueLabel } from '../lib/combos';
import { CoachCaller } from '../lib/caller';
import { PACING_PRESETS, paceSeconds, CUSTOM_PACE_RANGE } from '../lib/pacing';
import { VoiceCoach } from '../lib/audio';
import { startSessionRecord, updateSessionRecord, getPreferences, setPreferences } from '../lib/storage';
import { resolvePlayerSetup, workoutFocusTags } from '../lib/workoutRegistry';
import { useWorkoutRunner } from '../hooks/useWorkoutRunner';
import { useWakeLock } from '../hooks/useWakeLock';
import { useAppData } from '../hooks/useAppData';
import LevelBadge from '../components/LevelBadge';
import { COACH } from '../config';
import NotFound from './NotFound';

const fmtClock = (sec) => {
  const s = Math.max(0, Math.ceil(sec - 1e-6));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const CHIP_COLORS = {
  punch: 'bg-brand-500/20 border-brand-400/50',
  kick: 'bg-flame-500/20 border-flame-400/50',
  teep: 'bg-amber-400/15 border-amber-300/50',
  knee: 'bg-yellow-400/15 border-yellow-300/40',
  elbow: 'bg-rose-500/20 border-rose-400/50',
  defense: 'bg-sky-500/15 border-sky-400/50',
  footwork: 'bg-emerald-500/15 border-emerald-400/50',
  clinch: 'bg-violet-500/20 border-violet-400/50',
};

const PHASE_STYLE = {
  prep: { label: 'Get ready', ring: 'text-amber-400', pill: 'bg-amber-400/15 text-amber-300', bar: 'bg-amber-400', glow: 'bg-amber-400/25' },
  round: { label: 'Fight', ring: 'text-brand-500', pill: 'bg-brand-500/20 text-brand-300', bar: 'bg-brand-500', glow: 'bg-brand-600/40' },
  rest: { label: 'Rest', ring: 'text-sky-400', pill: 'bg-sky-400/15 text-sky-300', bar: 'bg-sky-400', glow: 'bg-sky-500/25' },
};

const FOCUS_LABELS = {
  boxing: 'Boxing', kicks: 'Kicks', teeps: 'Teeps', knees: 'Knees', elbows: 'Elbows', defense: 'Defense',
  footwork: 'Footwork', clinch: 'Clinch', mixed: 'All weapons',
};

export default function Player() {
  const { id } = useParams();
  const [params] = useSearchParams();
  // Resolve once per route id so the session never changes mid-workout.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const setup = useMemo(() => resolvePlayerSetup(id, params), [id]);
  if (!setup) return <NotFound message="That workout doesn't exist (or was deleted)." />;
  return <PlayerScreen {...setup} />;
}

function PlayerScreen({ workout, stance, audio, seed, planDate }) {
  const navigate = useNavigate();
  const { preferences: prefs } = useAppData();
  const session = useMemo(() => buildSession(workout, { stance, seed }), [workout, stance, seed]);
  const coachRef = useRef(null);
  if (!coachRef.current) coachRef.current = new VoiceCoach();
  const coach = coachRef.current;
  const callerRef = useRef(null);

  const [audioOn, setAudioOn] = useState(audio);
  const [combo, setCombo] = useState(null);
  const [nextCombo, setNextCombo] = useState(null);
  const [cue, setCue] = useState(null);
  const [blockIndex, setBlockIndex] = useState(0);
  const [comboCount, setComboCount] = useState(0);
  const [confirm, setConfirm] = useState(null); // 'finish' | 'restart' | 'exit'
  const [outcome, setOutcome] = useState(null); // 'completed' | 'ended-early'
  const [showSettings, setShowSettings] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const recordRef = useRef(null);
  const audioOnRef = useRef(audioOn);
  audioOnRef.current = audioOn;

  const pace = paceSeconds(prefs.pacing, prefs.customPace);
  const callerOpts = useMemo(
    () => ({ pace, rate: prefs.voiceRate, technical: prefs.cuesTechnical, motivation: prefs.cuesMotivation }),
    [pace, prefs.voiceRate, prefs.cuesTechnical, prefs.cuesMotivation],
  );
  const callerOptsRef = useRef(callerOpts);
  callerOptsRef.current = callerOpts;

  // Live-apply settings to the voice and the current caller.
  useEffect(() => {
    coach.configure({ rate: prefs.voiceRate, volume: prefs.volume, voiceURI: prefs.voiceURI, sounds: prefs.sounds });
    callerRef.current?.setPace(callerOpts.pace);
    callerRef.current?.setOptions(callerOpts);
  }, [coach, prefs.voiceRate, prefs.volume, prefs.voiceURI, prefs.sounds, callerOpts]);

  useEffect(() => () => coach.stop(), [coach]);

  const newCaller = useCallback((segIndex) => {
    callerRef.current = new CoachCaller(session.segments[segIndex], callerOptsRef.current);
    setNextCombo(callerRef.current.peekNextCombo());
  }, [session]);

  const persist = useCallback(
    (state, status) => {
      if (!recordRef.current) return;
      updateSessionRecord(recordRef.current, {
        elapsedSeconds: Math.round(elapsedTotal(session, state)),
        workSeconds: Math.round(workSeconds(session, state)),
        roundsCompleted: roundsCompleted(session, state),
        ...(status ? { status } : {}),
      });
    },
    [session],
  );

  const runnerRef = useRef(null);

  const speakAction = useCallback(
    (action, t) => {
      const caller = callerRef.current;
      const spoken =
        audioOnRef.current &&
        coach.speak(action.text, {
          onEnd: () => {
            if (callerRef.current === caller) caller.speechEnded(runnerRef.current.engineRef.current.elapsed);
          },
        });
      caller.started(action, t, { virtual: !spoken });
    },
    [coach],
  );

  const handleTick = useCallback(
    (fired, state) => {
      for (const ev of fired) {
        switch (ev.type) {
          case 'segment':
            coach.stop(); // nothing carries over into rest / the next round
            newCaller(state.segIndex);
            setCombo(null);
            setCue(null);
            setBlockIndex(0);
            persist(state);
            break;
          case 'say':
            callerRef.current?.enqueue(ev, state.elapsed);
            break;
          case 'block':
            setBlockIndex(ev.index);
            setCombo(null);
            break;
          case 'bell':
            if (ev.late < 1) coach.bell(ev.sound);
            break;
          case 'beep':
            if (ev.late < 0.6) coach.beep(ev.count);
            break;
          case 'finish':
            coach.stop();
            if (audioOnRef.current) coach.speak('Time! Workout complete. Outstanding work.');
            setOutcome('completed');
            persist(state, 'completed');
            return;
          default:
        }
      }
      const caller = callerRef.current;
      if (!caller || state.finished) return;
      const action = caller.tick(state.elapsed);
      if (!action) return;
      speakAction(action, state.elapsed);
      if (action.type === 'combo') {
        setCombo(action.combo);
        setComboCount((n) => n + 1);
        setCue(null);
        setNextCombo(caller.peekNextCombo());
      } else {
        setCue({ text: action.text, kind: action.kind, key: `${state.segIndex}-${state.elapsed}` });
      }
    },
    [coach, newCaller, persist, speakAction],
  );

  const runner = useWorkoutRunner(session, handleTick);
  runnerRef.current = runner;
  const { status, engine } = runner;
  useWakeLock(status === 'running');

  const seg = session.segments[engine.segIndex];
  const remaining = seg.duration - engine.elapsed;
  const phase = PHASE_STYLE[seg.kind];
  const overall = Math.min(1, elapsedTotal(session, engine) / session.totalSeconds);
  const segProgress = Math.min(1, engine.elapsed / seg.duration);

  useEffect(() => {
    const save = () => {
      if (recordRef.current && !outcome) persist(runner.engineRef.current);
    };
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [persist, outcome, runner.engineRef]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const begin = () => {
    coach.unlock();
    if (!recordRef.current) {
      recordRef.current = startSessionRecord({
        workoutId: workout.id,
        title: workout.title,
        category: workout.category,
        focusTags: workoutFocusTags(workout),
        intensity: workout.intensity ?? null,
        discipline: workout.discipline,
        level: workout.level,
        custom: !!workout.custom,
        source: workout.source ?? (workout.custom ? 'custom' : 'library'),
        stance,
        planDate,
        plannedSeconds: session.totalSeconds,
        totalRounds: session.totalRounds,
      });
    }
    setOutcome(null);
    newCaller(0);
    runner.start();
  };

  const togglePause = useCallback(() => {
    if (status === 'running') {
      runner.pause();
      coach.stop();
      callerRef.current?.interrupt(runner.engineRef.current.elapsed);
    } else if (status === 'paused') {
      coach.unlock();
      runner.resume();
    }
  }, [status, runner, coach]);

  const toggleAudio = useCallback(() => {
    setAudioOn((on) => {
      const next = !on;
      coach.setMuted(!next);
      callerRef.current?.interrupt(runner.engineRef.current.elapsed);
      return next;
    });
  }, [coach, runner.engineRef]);

  const doRestart = () => {
    coach.stop();
    if (recordRef.current) {
      const elapsed = elapsedTotal(session, runner.engineRef.current);
      if (outcome) {
        recordRef.current = null;
      } else if (elapsed >= 15) {
        persist(runner.engineRef.current, 'ended-early');
        recordRef.current = null;
      } else {
        updateSessionRecord(recordRef.current, { elapsedSeconds: 0, workSeconds: 0, roundsCompleted: 0 });
      }
    }
    setCombo(null);
    setCue(null);
    setComboCount(0);
    setOutcome(null);
    setConfirm(null);
    runner.restart();
  };

  const doFinish = () => {
    coach.stop();
    runner.finishNow();
    if (!runner.engineRef.current.finished) {
      persist(runner.engineRef.current, 'ended-early');
      setOutcome('ended-early');
    }
    setConfirm(null);
  };

  const doExit = () => {
    coach.stop();
    if (status === 'running') runner.pause();
    if (window.history.length > 1) navigate(-1);
    else navigate('/workouts');
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || confirm) return;
      if (e.code === 'Space' && (status === 'running' || status === 'paused')) {
        e.preventDefault();
        togglePause();
      } else if (e.key === 'm' || e.key === 'M') toggleAudio();
      else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [status, togglePause, toggleAudio, confirm]);

  if (status === 'ready') {
    return (
      <ReadyScreen
        workout={workout}
        session={session}
        stance={stance}
        audioOn={audioOn}
        setAudioOn={setAudioOn}
        prefs={prefs}
        onStart={begin}
        onBack={doExit}
      />
    );
  }

  if (status === 'finished' && outcome) {
    return (
      <SummaryScreen
        workout={workout}
        outcome={outcome}
        seconds={elapsedTotal(session, engine)}
        rounds={roundsCompleted(session, engine)}
        totalRounds={session.totalRounds}
        combos={comboCount}
        planDate={planDate}
        onAgain={doRestart}
      />
    );
  }

  const block = seg.kind === 'round' && seg.blocks?.length ? seg.blocks[blockIndex] : null;
  const nextSeg = session.segments[engine.segIndex + 1];
  const focusLabel = seg.kind === 'round' ? (block ? block.label : (seg.focus ?? []).map((f) => FOCUS_LABELS[f] ?? f).join(' · ')) : '';
  const fullscreenSupported = typeof document !== 'undefined' && !!document.documentElement.requestFullscreen;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ink-950" data-testid="player">
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-80 opacity-40 blur-3xl transition-colors duration-700 ${phase.glow}`} />

      <header className="relative flex items-center justify-between gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-1 sm:px-6">
        <button type="button" onClick={() => setConfirm('exit')} className="btn btn-secondary h-12 w-12 p-0" aria-label="Exit workout">
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
        <div className="min-w-0 text-center">
          <p className="truncate text-sm font-semibold text-white/85">{workout.title}</p>
          <p className="text-xs text-white/50" data-testid="remaining-total">
            {fmtClock(session.totalSeconds - elapsedTotal(session, engine))} left · {PACING_PRESETS.find((p) => p.id === prefs.pacing)?.label ?? 'Normal'} pace
          </p>
        </div>
        <div className="flex gap-2">
          {fullscreenSupported && (
            <button type="button" onClick={toggleFullscreen} className="btn btn-secondary hidden h-12 w-12 p-0 sm:inline-flex" aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}>
              {isFullscreen ? <Minimize className="h-5 w-5" aria-hidden="true" /> : <Maximize className="h-5 w-5" aria-hidden="true" />}
            </button>
          )}
          <button type="button" onClick={() => setShowSettings(true)} className="btn btn-secondary h-12 w-12 p-0" aria-label="Workout settings" data-testid="player-settings">
            <Settings2 className="h-6 w-6" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={toggleAudio}
            className={`btn h-12 w-12 p-0 ${audioOn ? 'btn-secondary' : 'border border-amber-400/40 bg-amber-400/15 text-amber-300'}`}
            aria-label={audioOn ? 'Mute voice' : 'Unmute voice'}
            aria-pressed={!audioOn}
            data-testid="mute"
          >
            {audioOn ? <Volume2 className="h-6 w-6" aria-hidden="true" /> : <VolumeX className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>
      </header>

      <main className="relative flex flex-1 flex-col items-center justify-center-safe overflow-y-auto px-4 py-2 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-bold tracking-[0.2em] uppercase ${phase.pill}`} data-testid="phase">
            {status === 'paused' ? 'Paused' : phase.label}
          </span>
          <span className="rounded-full bg-white/5 px-3 py-1 text-xs font-bold tracking-[0.15em] text-white/75 uppercase" data-testid="round-indicator">
            Round {seg.roundIndex + 1} / {session.totalRounds}
          </span>
          {focusLabel && (
            <span className="hidden items-center gap-1 rounded-full bg-white/5 px-3 py-1 text-xs font-semibold text-white/60 sm:inline-flex" data-testid="focus">
              <Target className="h-3.5 w-3.5" aria-hidden="true" /> {focusLabel}
            </span>
          )}
        </div>

        <div className="relative mt-3 flex items-center justify-center">
          <ProgressRing progress={segProgress} className={phase.ring} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p
              className={`font-display leading-none font-bold tabular-nums tracking-tight ${status === 'paused' ? 'animate-pulse text-white/50' : ''} text-[clamp(3.5rem,min(24vw,14dvh),9.5rem)]`}
              role="timer"
              aria-live="off"
              data-testid="timer"
            >
              {fmtClock(remaining)}
            </p>
            <p className="mt-1 max-w-[15rem] truncate text-sm font-semibold text-white/65">
              {seg.kind === 'round' ? seg.label : seg.kind === 'rest' ? `Next: ${seg.next}` : `First: ${seg.next}`}
            </p>
          </div>
        </div>

        <div className="mt-4 flex min-h-[7rem] w-full max-w-3xl flex-col items-center justify-start" aria-live="polite">
          {seg.kind === 'round' && combo ? (
            <ComboDisplay key={`${engine.segIndex}-${comboCount}`} ids={combo.ids} stance={stance} />
          ) : seg.kind === 'round' && seg.mode !== 'combos' && !(block && block.mode === 'combos') ? (
            <p key={cue?.key} className="animate-pop font-display text-3xl font-semibold tracking-wide sm:text-4xl" data-testid="cue">
              {cue?.text ?? (block ? block.cue : seg.instruction)}
            </p>
          ) : seg.kind === 'round' ? (
            <p className="text-lg text-white/70">{seg.instruction}</p>
          ) : (
            <div className="animate-fade-up">
              <p className="text-sm font-semibold tracking-wider text-white/45 uppercase">{seg.kind === 'rest' ? 'Up next' : 'Round 1'}</p>
              <p className="mt-1 font-display text-3xl font-bold tracking-wide uppercase sm:text-4xl">{seg.next}</p>
              {seg.nextInstruction && <p className="mt-2 text-white/60">{seg.nextInstruction}</p>}
              {seg.kind === 'rest' && <p className="mt-3 text-sm text-white/45">Breathe deep. Shake out your arms. Sip water.</p>}
            </div>
          )}
          {seg.kind === 'round' && combo && cue && (
            <p key={cue.key} className="mt-3 animate-fade-up text-sm font-semibold text-flame-400" data-testid="coach-cue">{cue.text}</p>
          )}
          {seg.kind === 'round' && prefs.showNext && nextCombo && combo && (
            <p className="mt-3 text-xs text-white/40" data-testid="next-combo">
              Next: {nextCombo.ids.map((i) => techniqueLabel(i, stance)).join(' · ')}
            </p>
          )}
        </div>

        {!audioOn && <p className="mt-1 text-xs text-amber-300/80">Voice muted — follow the on-screen callouts.</p>}
      </main>

      <footer className="pb-safe relative px-4 pt-2 sm:px-6">
        <div className="mx-auto flex max-w-md items-center justify-between gap-4 pb-3">
          <button type="button" onClick={() => setConfirm('restart')} className="btn btn-secondary h-16 w-16 rounded-full p-0" aria-label="Restart workout" data-testid="restart">
            <RotateCcw className="h-7 w-7" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={togglePause}
            className="btn btn-primary h-24 w-24 rounded-full p-0 shadow-2xl shadow-brand-600/40"
            aria-label={status === 'running' ? 'Pause' : 'Resume'}
            data-testid="pause-resume"
          >
            {status === 'running' ? <Pause className="h-11 w-11 fill-current" aria-hidden="true" /> : <Play className="ml-1 h-11 w-11 fill-current" aria-hidden="true" />}
          </button>
          {nextSeg ? (
            <button
              type="button"
              onClick={() => (seg.kind === 'round' ? setConfirm('skip') : runner.skip())}
              className="btn btn-secondary h-16 w-16 flex-col gap-0 rounded-full p-0 text-[10px]"
              aria-label={seg.kind === 'rest' ? 'Skip rest' : seg.kind === 'prep' ? 'Skip countdown' : 'Skip round'}
              data-testid="skip"
            >
              <SkipForward className="h-6 w-6" aria-hidden="true" />
              Skip
            </button>
          ) : (
            <button type="button" onClick={() => setConfirm('finish')} className="btn btn-secondary h-16 w-16 flex-col gap-0 rounded-full p-0 text-[10px]" aria-label="Finish workout" data-testid="finish">
              <Flag className="h-6 w-6" aria-hidden="true" />
              Finish
            </button>
          )}
        </div>
        {nextSeg && (
          <div className="-mt-1 mb-2 text-center">
            <button type="button" onClick={() => setConfirm('finish')} className="text-xs font-semibold text-white/45 underline-offset-4 hover:text-white hover:underline" data-testid="finish">
              End workout
            </button>
          </div>
        )}
        <SessionBar session={session} engine={engine} overall={overall} />
      </footer>

      {showSettings && <PlayerSettings prefs={prefs} onClose={() => setShowSettings(false)} />}

      {confirm && (
        <ConfirmDialog
          title={{ finish: 'End workout now?', restart: 'Restart from the beginning?', exit: 'Leave this workout?', skip: 'Skip this round?' }[confirm]}
          body={{
            finish: 'Your time and completed rounds are saved as an ended-early session.',
            restart: 'The timer goes back to the start with the same combinations.',
            exit: 'Your progress so far is saved as a started (not finished) session.',
            skip: 'Jump straight to the next segment. This round will not count as completed.',
          }[confirm]}
          confirmLabel={{ finish: 'End workout', restart: 'Restart', exit: 'Leave', skip: 'Skip round' }[confirm]}
          onCancel={() => setConfirm(null)}
          onConfirm={{
            finish: doFinish,
            restart: doRestart,
            exit: doExit,
            skip: () => {
              setConfirm(null);
              runner.skip();
            },
          }[confirm]}
        />
      )}
    </div>
  );
}

function ComboDisplay({ ids, stance }) {
  return (
    <div className="animate-pop" data-testid="combo">
      <ul className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        {ids.map((id, i) => {
          const tech = TECHNIQUES[id];
          return (
            <li key={`${id}-${i}`} className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-white sm:px-5 sm:py-3.5 ${CHIP_COLORS[tech.type]}`}>
              {tech.number && <span className="font-display text-lg font-bold text-white/60 sm:text-xl">{tech.number.replace('b', '')}</span>}
              <span className="font-display text-xl font-semibold tracking-wide uppercase sm:text-3xl">{techniqueLabel(id, stance)}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-white/40">{[...new Set(ids.map((id) => TECHNIQUE_TYPES[TECHNIQUES[id].type].label))].join(' · ')}</p>
    </div>
  );
}

function ProgressRing({ progress, className }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" className="h-[min(78vw,22rem,36dvh)] w-[min(78vw,22rem,36dvh)] -rotate-90" aria-hidden="true">
      <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="3" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - progress)}
        className={`${className} transition-[stroke-dashoffset] duration-100 ease-linear`}
      />
    </svg>
  );
}

function SessionBar({ session, engine, overall }) {
  return (
    <div className="mx-auto max-w-3xl pb-3">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" role="progressbar" aria-label="Workout progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(overall * 100)}>
        {session.segments.map((s, i) => {
          const done = i < engine.segIndex ? 1 : i === engine.segIndex ? Math.min(1, engine.elapsed / s.duration) : 0;
          return (
            <div key={i} className="relative h-full bg-white/10" style={{ flexGrow: s.duration }}>
              <div className={`absolute inset-y-0 left-0 ${PHASE_STYLE[s.kind].bar}`} style={{ width: `${done * 100}%` }} />
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-center text-[11px] text-white/40">
        {Math.round(overall * 100)}% complete · Voice: {HAS_PRERECORDED_AUDIO ? 'recorded clips + synthesized' : 'synthesized (browser text-to-speech)'}
      </p>
    </div>
  );
}

/** In-workout settings sheet: pacing, voice and cue options apply immediately. */
export function PlayerSettings({ prefs, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const Toggle = ({ label, field }) => (
    <label className="flex items-center justify-between gap-4 rounded-xl bg-white/[0.03] px-4 py-3 text-sm">
      <span>{label}</span>
      <input type="checkbox" className="h-5 w-5 accent-brand-500" checked={!!prefs[field]} onChange={(e) => setPreferences({ [field]: e.target.checked })} />
    </label>
  );
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Workout settings" onClick={onClose}>
      <div className="card max-h-[88dvh] w-full max-w-md animate-pop overflow-y-auto rounded-b-none bg-ink-850 p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Settings2 className="h-5 w-5 text-brand-400" aria-hidden="true" /> Workout settings</h2>
          <button type="button" className="btn btn-ghost h-10 w-10 p-0" onClick={onClose} aria-label="Close settings"><X className="h-5 w-5" aria-hidden="true" /></button>
        </div>
        <PacingControl prefs={prefs} className="mt-5" />
        <div className="mt-5 grid gap-4">
          <label className="grid gap-2 text-sm">
            <span className="flex items-center justify-between font-semibold text-white/80"><span className="flex items-center gap-1.5"><Volume2 className="h-4 w-4" aria-hidden="true" /> Volume</span><span className="text-white/50">{Math.round(prefs.volume * 100)}%</span></span>
            <input type="range" min="0.1" max="1" step="0.05" value={prefs.volume} onChange={(e) => setPreferences({ volume: Number(e.target.value) })} className="accent-brand-500" aria-label="Volume" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex items-center justify-between font-semibold text-white/80"><span className="flex items-center gap-1.5"><Mic className="h-4 w-4" aria-hidden="true" /> Voice speed</span><span className="text-white/50">{prefs.voiceRate.toFixed(2)}×</span></span>
            <input type="range" min="0.8" max="1.4" step="0.05" value={prefs.voiceRate} onChange={(e) => setPreferences({ voiceRate: Number(e.target.value) })} className="accent-brand-500" aria-label="Voice speed" />
          </label>
          <Toggle label="Technical cues (guard, balance, form)" field="cuesTechnical" />
          <Toggle label="Motivational cues" field="cuesMotivation" />
          <Toggle label="Show next combination" field="showNext" />
          <Toggle label="Bell & countdown beeps" field="sounds" />
        </div>
        <p className="mt-4 text-xs text-white/45">Changes apply immediately and are saved on this device.</p>
      </div>
    </div>
  );
}

/** Pacing presets + custom value. Shared by the player and pre-workout settings. */
export function PacingControl({ prefs, className = '' }) {
  return (
    <fieldset className={className}>
      <legend className="flex items-center gap-1.5 text-sm font-semibold text-white/80"><Gauge className="h-4 w-4" aria-hidden="true" /> Combination pacing</legend>
      <p className="mt-1 text-xs text-white/45">Time to execute after each call ends. Longer combinations automatically get extra time.</p>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Combination pacing">
        {PACING_PRESETS.map((p) => {
          const active = prefs.pacing === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPreferences({ pacing: p.id })}
              className={`rounded-xl border px-2 py-2.5 text-center transition ${active ? 'border-brand-500 bg-brand-500/15' : 'border-white/10 bg-white/[0.03] hover:border-white/25'}`}
              data-testid={`pace-${p.id}`}
            >
              <span className="block text-sm font-semibold">{p.label}</span>
              <span className="block text-[11px] text-white/50">{p.id === 'custom' ? `${prefs.customPace.toFixed(1)} s` : p.hint}</span>
            </button>
          );
        })}
      </div>
      {prefs.pacing === 'custom' && (
        <label className="mt-3 grid gap-2 text-sm">
          <span className="flex justify-between text-white/70"><span>Custom interval</span><span>{prefs.customPace.toFixed(1)} s</span></span>
          <input
            type="range"
            min={CUSTOM_PACE_RANGE.min}
            max={CUSTOM_PACE_RANGE.max}
            step={CUSTOM_PACE_RANGE.step}
            value={prefs.customPace}
            onChange={(e) => setPreferences({ customPace: Number(e.target.value) })}
            className="accent-brand-500"
            aria-label="Custom pacing interval in seconds"
          />
        </label>
      )}
    </fieldset>
  );
}

function ConfirmDialog({ title, body, confirmLabel, onCancel, onConfirm }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="card w-full max-w-sm animate-pop bg-ink-850 p-6">
        <h2 id="confirm-title" className="text-xl font-bold">{title}</h2>
        <p className="mt-2 text-sm text-white/65">{body}</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button type="button" className="btn btn-secondary py-3.5" onClick={onCancel} autoFocus>Keep training</button>
          <button type="button" className="btn btn-primary py-3.5" onClick={onConfirm} data-testid="confirm">{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

function ReadyScreen({ workout, session, stance, audioOn, setAudioOn, prefs, onStart, onBack }) {
  const speech = typeof window !== 'undefined' && 'speechSynthesis' in window;
  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-ink-950" data-testid="ready">
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[40rem] -translate-x-1/2 rounded-full bg-brand-600/30 blur-3xl" />
      <header className="relative flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),0.75rem)] sm:px-6">
        <button type="button" onClick={onBack} className="btn btn-secondary h-12 w-12 p-0" aria-label="Back">
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => setAudioOn((v) => !v)} className="btn btn-secondary h-12 px-4 text-sm" aria-pressed={!audioOn}>
          {audioOn ? <Volume2 className="h-5 w-5" aria-hidden="true" /> : <VolumeX className="h-5 w-5 text-amber-300" aria-hidden="true" />}
          {audioOn ? 'Voice on' : 'Voice off'}
        </button>
      </header>
      <div className="relative mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 py-8 text-center">
        <LevelBadge level={workout.level} />
        <h1 className="mt-4 font-display text-4xl font-bold tracking-wide uppercase sm:text-5xl">{workout.title}</h1>
        <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-white/65">
          <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden="true" /> {Math.round(session.totalSeconds / 60)} min</span>
          <span className="flex items-center gap-1.5"><Repeat className="h-4 w-4" aria-hidden="true" /> {session.totalRounds} rounds</span>
          <span>{stance === 'southpaw' ? 'Southpaw' : 'Orthodox'}</span>
        </div>
        <button type="button" onClick={onStart} className="btn btn-primary animate-pulse-ring mt-8 h-36 w-36 flex-col rounded-full text-xl" data-testid="begin">
          <Play className="h-12 w-12 fill-current" aria-hidden="true" />
          Start
        </button>
        <div className="card mt-8 w-full p-4 text-left">
          <PacingControl prefs={prefs} />
        </div>
        <p className="mt-6 flex max-w-sm items-start gap-2 text-left text-xs leading-relaxed text-white/50">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {speech
              ? "Turn your volume up. Combinations are called by your browser's synthesized voice and shown on screen. Keep this screen open while you train — some phones pause speech when the screen locks."
              : "Spoken instructions aren't supported in this browser — combinations will be shown on screen."}
          </span>
        </p>
      </div>
    </div>
  );
}

function SummaryScreen({ workout, outcome, seconds, rounds, totalRounds, combos, planDate, onAgain }) {
  const completed = outcome === 'completed';
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink-950" data-testid="summary">
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[40rem] -translate-x-1/2 rounded-full bg-brand-600/30 blur-3xl" />
      <div className="relative mx-auto flex min-h-full max-w-xl flex-col items-center justify-center px-6 py-12 text-center">
        <span className={`flex h-24 w-24 animate-pop items-center justify-center rounded-full ${completed ? 'bg-gradient-to-br from-brand-500 to-flame-500' : 'bg-white/10'}`}>
          {completed ? <Trophy className="h-12 w-12" aria-hidden="true" /> : <Flag className="h-11 w-11" aria-hidden="true" />}
        </span>
        <h1 className="mt-6 font-display text-4xl font-bold tracking-wide uppercase sm:text-5xl" data-testid="summary-title">
          {completed ? 'Workout complete!' : 'Session ended'}
        </h1>
        <p className="mt-2 text-white/65">
          {workout.title}
          {completed ? ' — outstanding work.' : ' — saved as ended early.'}
          {completed && planDate ? ' Your plan has been updated.' : ''}
        </p>

        <dl className="mt-8 grid w-full grid-cols-3 gap-3">
          {[
            { label: 'Time', value: fmtClock(seconds) },
            { label: 'Rounds', value: `${rounds}/${totalRounds}` },
            { label: 'Combos', value: combos },
          ].map((s) => (
            <div key={s.label} className="card p-4">
              <dt className="text-xs font-semibold tracking-wider text-white/45 uppercase">{s.label}</dt>
              <dd className="mt-1 font-display text-2xl font-bold">{s.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-8 grid w-full gap-3 sm:grid-cols-2">
          <button type="button" onClick={onAgain} className="btn btn-primary py-4"><RotateCcw className="h-5 w-5" aria-hidden="true" /> Train again</button>
          <Link to="/progress" className="btn btn-secondary py-4">View progress <ArrowRight className="h-5 w-5" aria-hidden="true" /></Link>
          <Link to="/dashboard" className="btn btn-secondary py-4">Dashboard</Link>
          <Link to="/builder" className="btn btn-secondary py-4"><Zap className="h-5 w-5" aria-hidden="true" /> Build a workout</Link>
        </div>

        <div className="card mt-8 w-full p-5 text-left">
          <p className="font-semibold">Questions about your session?</p>
          <p className="mt-1 text-sm text-white/60">Talk it through with the Thai Coach AI — in your browser or by phone.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Link to="/ai-coach" className="btn btn-primary">Talk to your AI coach</Link>
            <a href={COACH.telHref} className="btn btn-secondary"><Phone className="h-5 w-5" aria-hidden="true" /> {COACH.phoneDisplay}</a>
          </div>
        </div>
      </div>
    </div>
  );
}
