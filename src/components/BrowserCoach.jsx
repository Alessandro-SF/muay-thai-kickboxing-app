import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Play, Loader2, CircleAlert, Headphones, Info, Phone } from 'lucide-react';
import { useVapiCall } from '../hooks/useVapiCall';
import { useAppData } from '../hooks/useAppData';
import { VAPI, VAPI_CONFIGURED, COACH } from '../config';

export const STARTERS = [
  'Teach me the basic Muay Thai stance.',
  'Give me three rounds of beginner combinations.',
  'Help me improve my roundhouse kick.',
  'Create a 15-minute heavy bag workout.',
  'Push me through a conditioning round.',
  'Teach me how to check a low kick.',
  'Help me build a weekly training routine.',
];

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function athleteContext(athlete, preferences) {
  if (!athlete) return '';
  const parts = [
    athlete.name && `The athlete's name is ${athlete.name}.`,
    `Experience level: ${athlete.level}.`,
    athlete.discipline && `Preferred discipline: ${athlete.discipline.replace('-', ' ')}.`,
    `Stance: ${preferences?.stance ?? 'orthodox'}.`,
    athlete.goals?.length && `Goals: ${athlete.goals.join(', ')}.`,
    athlete.equipment?.length && `Equipment: ${athlete.equipment.join(', ')}.`,
  ].filter(Boolean);
  return `Context from the Thai Coach app (use it to tailor the session; do not read it out): ${parts.join(' ')}`;
}

function Waveform({ level, active }) {
  const bars = 24;
  return (
    <div className="flex h-14 items-center justify-center gap-1" aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => {
        const shape = Math.sin((i / (bars - 1)) * Math.PI);
        const h = active ? Math.max(0.08, Math.min(1, level * 2.2 * shape + 0.06 * Math.random())) : 0.08;
        return <span key={i} className="w-1.5 rounded-full bg-brand-500 transition-[height] duration-100" style={{ height: `${h * 100}%` }} />;
      })}
    </div>
  );
}

function NotConfigured() {
  return (
    <div className="card p-6" data-testid="browser-coach-unavailable">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/5"><Headphones className="h-5 w-5 text-white/60" aria-hidden="true" /></span>
        <div>
          <h2 className="font-semibold">Talk in your browser</h2>
          <p className="text-sm text-white/55">Not enabled on this site yet</p>
        </div>
      </div>
      <p className="mt-4 text-sm text-white/65">
        Browser voice sessions need the site&apos;s voice settings to be configured. Until then, the same AI coach is available by phone
        at <a href={COACH.telHref} className="font-semibold text-white underline decoration-brand-500 underline-offset-4">{COACH.phoneDisplay}</a>.
      </p>
    </div>
  );
}

/** Live browser voice session with the existing Thai Coach assistant. Never starts on its own. */
export default function BrowserCoach() {
  if (!VAPI_CONFIGURED) return <NotConfigured />;
  return <BrowserCoachPanel />;
}

function BrowserCoachPanel() {
  const { athlete, preferences } = useAppData();
  const call = useVapiCall();
  const [opener, setOpener] = useState('');
  const logRef = useRef(null);
  const live = call.status === 'active';
  const busy = call.status === 'connecting' || call.status === 'ending';
  const remaining = Math.max(0, VAPI.maxCallSeconds - call.elapsed);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [call.transcript]);

  return (
    <div className="card p-5 sm:p-6" data-testid="browser-coach">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={`grid h-11 w-11 place-items-center rounded-xl ${live ? 'bg-brand-500/20' : 'bg-white/5'}`}>
            <Headphones className={`h-5 w-5 ${live ? 'text-brand-400' : 'text-white/60'}`} aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-semibold">Talk in your browser</h2>
            <p className="text-sm text-white/55" role="status" aria-live="polite" data-testid="call-status">
              {call.status === 'idle' && 'Ready when you are'}
              {call.status === 'connecting' && 'Connecting… allow the microphone if asked'}
              {live && (call.speaking ? 'Coach is speaking' : 'Listening')}
              {call.status === 'ending' && 'Ending session…'}
              {call.status === 'ended' && 'Session ended'}
              {call.status === 'error' && 'Something went wrong'}
            </p>
          </div>
        </div>
        {live && (
          <div className="text-right font-mono text-sm tabular-nums" data-testid="call-timer">
            <span className="text-white">{fmt(call.elapsed)}</span>
            <span className="block text-xs text-white/45">{fmt(remaining)} left</span>
          </div>
        )}
      </div>

      {(live || busy) && <div className="mt-4"><Waveform level={call.volume} active={live} /></div>}

      {call.error && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-red-500/10 p-3 text-sm text-red-300" role="alert" data-testid="call-error">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {call.error}
        </p>
      )}

      {!live && !busy && (
        <>
          <p className="mt-5 text-sm font-semibold text-white/80">Start with <span className="font-normal text-white/45">(optional)</span></p>
          <div className="mt-2 flex flex-wrap gap-2">
            {STARTERS.map((s) => (
              <button key={s} type="button" onClick={() => setOpener(opener === s ? '' : s)} aria-pressed={opener === s} className={`chip text-left text-xs ${opener === s ? 'chip-active' : ''}`} data-testid="starter">
                {s}
              </button>
            ))}
          </div>
        </>
      )}

      {live && (
        <div className="mt-4 flex flex-wrap gap-2">
          {STARTERS.slice(0, 4).map((s) => (
            <button key={s} type="button" onClick={() => call.say(s)} className="chip text-xs">{s}</button>
          ))}
        </div>
      )}

      {call.transcript.length > 0 && (
        <div ref={logRef} className="mt-4 max-h-64 space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-ink-900/60 p-3 text-sm" aria-label="Transcript" data-testid="transcript">
          {call.transcript.map((line, i) => (
            <p key={i} className={line.final ? '' : 'opacity-60'}>
              <span className={`mr-2 text-xs font-bold uppercase ${line.role === 'coach' ? 'text-brand-400' : 'text-sky-400'}`}>{line.role === 'coach' ? 'Coach' : 'You'}</span>
              {line.text}
            </p>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {live || busy ? (
          <>
            <button type="button" className="btn btn-primary bg-red-600 hover:bg-red-500" onClick={call.stop} disabled={call.status === 'ending'} data-testid="end-call">
              <PhoneOff className="h-5 w-5" aria-hidden="true" /> End session
            </button>
            <button type="button" className="btn btn-secondary" onClick={call.toggleMute} disabled={!live} aria-pressed={call.muted} data-testid="mute">
              {call.muted ? <MicOff className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
              {call.muted ? 'Unmute' : 'Mute'}
            </button>
            {call.status === 'connecting' && <Loader2 className="h-5 w-5 animate-spin self-center text-white/50" aria-hidden="true" />}
          </>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            disabled={call.limitReached}
            onClick={() => call.start({ context: athleteContext(athlete, preferences), opener })}
            data-testid="start-call"
          >
            <Play className="h-5 w-5" aria-hidden="true" /> {call.status === 'ended' || call.status === 'error' ? 'Start a new session' : 'Start voice session'}
          </button>
        )}
        <a href={COACH.telHref} className="btn btn-ghost"><Phone className="h-4 w-4" aria-hidden="true" /> Use the phone line</a>
      </div>

      <p className="mt-4 flex items-start gap-2 text-xs text-white/45">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Uses your microphone. Sessions end automatically after {Math.round(VAPI.maxCallSeconds / 60)} minutes, with up to {VAPI.dailyCallLimit} sessions per day in this browser.
        The coach gives training guidance only. It can&apos;t see you, assess your technique or diagnose injuries, and it doesn&apos;t replace a qualified instructor.
      </p>
    </div>
  );
}
