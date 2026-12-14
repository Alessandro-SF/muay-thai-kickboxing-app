import { useCallback, useEffect, useRef, useState } from 'react';
import { VAPI, VAPI_CONFIGURED } from '../config';

/**
 * Browser voice call with the existing Thai Coach Vapi assistant.
 *
 * - Nothing loads or starts until the user presses Start (the SDK is imported on demand).
 * - Every call carries `maxDurationSeconds`, and the client also ends the call at that limit.
 *   The assistant's "Max Duration" setting in the Vapi dashboard is the provider-side limit.
 * - A small per-browser daily allowance prevents accidental repeated calls (soft guard).
 */

const USAGE_KEY = 'thaicoach:voice-usage';

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function callsUsedToday() {
  try {
    const u = JSON.parse(localStorage.getItem(USAGE_KEY) || '{}');
    return u.date === todayKey() ? u.count : 0;
  } catch {
    return 0;
  }
}

function recordCall() {
  try {
    localStorage.setItem(USAGE_KEY, JSON.stringify({ date: todayKey(), count: callsUsedToday() + 1 }));
  } catch {
    /* storage unavailable: the provider-side limit still applies */
  }
}

function describeError(err) {
  // Keep the raw error visible in the browser console for troubleshooting.
  console.warn('[Thai Coach] voice session error', err);
  let text = '';
  try {
    text = typeof err === 'string' ? err : JSON.stringify(err?.error ?? err) ?? '';
  } catch {
    text = String(err?.message ?? err ?? '');
  }
  if (/assistant.*(not found|couldn'?t get|does not exist)|404/i.test(text)) {
    return 'The voice coach assistant could not be found. Check the assistant ID setting. You can still call the coach by phone.';
  }
  if (/permission|notallowed|denied/i.test(text)) {
    return 'Microphone access was blocked. Allow the microphone for this site in your browser settings, then try again.';
  }
  if (/notfound|no.*(device|microphone)/i.test(text)) return 'No microphone was found. Connect one and try again.';
  if (/401|403|unauthori|invalid key|forbidden/i.test(text)) return 'The voice coach could not be authorized. Please use the phone line for now.';
  if (/network|fetch|connection/i.test(text)) return 'Could not reach the voice service. Check your connection and try again.';
  return 'The voice session could not continue. Please try again, or call the coach by phone.';
}

export function useVapiCall() {
  const [status, setStatus] = useState('idle'); // idle | connecting | active | ending | ended | error
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [volume, setVolume] = useState(0);
  const [transcript, setTranscript] = useState([]); // [{ role, text, final }]
  const [elapsed, setElapsed] = useState(0);
  const vapiRef = useRef(null);
  const startedAtRef = useRef(0);
  const pendingMessageRef = useRef(null);

  const limitReached = callsUsedToday() >= VAPI.dailyCallLimit;

  // Call timer + client-side hard stop at the duration limit.
  useEffect(() => {
    if (status !== 'active') return undefined;
    const t = setInterval(() => {
      const s = Math.floor((Date.now() - startedAtRef.current) / 1000);
      setElapsed(s);
      if (s >= VAPI.maxCallSeconds) vapiRef.current?.stop();
    }, 500);
    return () => clearInterval(t);
  }, [status]);

  // End any call when leaving the page.
  useEffect(() => () => {
    vapiRef.current?.stop().catch(() => {});
    vapiRef.current?.removeAllListeners?.();
  }, []);

  const onMessage = useCallback((m) => {
    if (m?.type !== 'transcript' || !m.transcript) return;
    const role = m.role === 'assistant' ? 'coach' : 'you';
    const final = m.transcriptType === 'final';
    setTranscript((list) => {
      const last = list[list.length - 1];
      // Replace the running partial line of the same speaker.
      if (last && last.role === role && !last.final) return [...list.slice(0, -1), { role, text: m.transcript, final }];
      return [...list, { role, text: m.transcript, final }].slice(-60);
    });
  }, []);

  const start = useCallback(
    async ({ context = '', opener = '' } = {}) => {
      if (!VAPI_CONFIGURED || status === 'connecting' || status === 'active') return;
      if (callsUsedToday() >= VAPI.dailyCallLimit) {
        setError(`You've reached today's limit of ${VAPI.dailyCallLimit} browser sessions. You can still call the coach by phone.`);
        setStatus('error');
        return;
      }
      setError('');
      setTranscript([]);
      setElapsed(0);
      setMuted(false);
      setStatus('connecting');
      pendingMessageRef.current = { context, opener };
      try {
        if (!vapiRef.current) {
          const { default: Vapi } = await import('@vapi-ai/web');
          const vapi = new Vapi(VAPI.publicKey);
          vapi.on('call-start', () => {
            startedAtRef.current = Date.now();
            setStatus('active');
            const pending = pendingMessageRef.current;
            pendingMessageRef.current = null;
            // Personal context for the coach (not spoken aloud), then the chosen opener.
            if (pending?.context) vapi.send({ type: 'add-message', message: { role: 'system', content: pending.context }, triggerResponseEnabled: false });
            if (pending?.opener) vapi.send({ type: 'add-message', message: { role: 'user', content: pending.opener }, triggerResponseEnabled: true });
          });
          vapi.on('call-end', () => {
            setStatus((s) => (s === 'error' ? s : 'ended'));
            setSpeaking(false);
            setVolume(0);
          });
          vapi.on('speech-start', () => setSpeaking(true));
          vapi.on('speech-end', () => setSpeaking(false));
          vapi.on('volume-level', (v) => setVolume(v));
          vapi.on('message', onMessage);
          vapi.on('error', (e) => {
            setError(describeError(e));
            setStatus('error');
          });
          vapiRef.current = vapi;
        }
        recordCall();
        const call = await vapiRef.current.start(VAPI.assistantId, {
          maxDurationSeconds: VAPI.maxCallSeconds,
          variableValues: { athleteContext: context },
        });
        if (!call) throw new Error('The call could not be started.');
      } catch (e) {
        setError(describeError(e));
        setStatus('error');
      }
    },
    [status, onMessage],
  );

  const stop = useCallback(async () => {
    if (!vapiRef.current) return;
    setStatus('ending');
    try {
      await vapiRef.current.stop();
    } finally {
      setStatus((s) => (s === 'ending' ? 'ended' : s));
    }
  }, []);

  const toggleMute = useCallback(() => {
    const v = vapiRef.current;
    if (!v) return;
    v.setMuted(!v.isMuted());
    setMuted(v.isMuted());
  }, []);

  const say = useCallback((text) => {
    vapiRef.current?.send({ type: 'add-message', message: { role: 'user', content: text }, triggerResponseEnabled: true });
  }, []);

  return { status, error, muted, speaking, volume, transcript, elapsed, limitReached, start, stop, toggleMute, say };
}
