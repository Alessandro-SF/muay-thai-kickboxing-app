# Thai Coach

**Your personal combat sports coach. Anytime. Anywhere.**

Thai Coach is a web app for guided Muay Thai and Kickboxing training: audio-coached workouts that call out
combinations, a library of 60 sessions, and an AI voice coach you can talk to in the browser or by phone.
It is meant to support training, not replace a qualified instructor.

Live site: https://thai-coach-kick.netlify.app

## Features

- **Workout library:** 60 sessions in six categories (Fundamentals, Boxing, Muay Thai, Kickboxing, Defense,
  Conditioning), covering beginner to advanced, 5–45 minutes and 8 formats. You can filter by style, level, duration,
  format, goal, intensity and equipment, search, and save favorites.
- **Workout player:** spoken combinations, cues and round, rest and 30-second warnings. It shows the current and next
  combination, lets you pause, skip and mute, change settings mid-workout, go fullscreen, and keeps the screen awake.
- **Combination pacing:** the next call comes a set time *after the coach finishes speaking*. The default is
  **2.5 s (Normal)**, with Beginner 3.75 s, Fast 2 s, Advanced 1.5 s and a custom 0.8–8 s slider. Longer or kick-heavy
  combinations get a little extra time automatically.
- **AI Coach:** browser voice sessions with the existing Thai Coach Vapi assistant (when configured), and the
  original phone line **+1 (561) 813-8430**.
- **Pricing:** a proposed Free / Pro ($14.99/month) model. No payments are processed and nothing is locked.
- **Also included:** Quick Training (build a session from a few choices), a workout builder that turns a short
  description into a workout using a rule-based generator, an optional profile, a simple weekly plan and local
  progress history.
- **No accounts:** there is no login, signup or payment. Data stays in the browser's local storage.

## Tech stack

React 18, Vite 6, Tailwind CSS 4, React Router 6, lucide-react, Recharts (lazy-loaded), `@vapi-ai/web`
(lazy-loaded only when a voice session starts). Tests: Vitest, plus a Playwright smoke test.

## Development

```bash
npm install
npm run dev            # http://localhost:5173
npm test               # unit tests (Vitest)
npm run build          # production build → dist/
npm run preview        # serve dist/ on :4173
npm run test:e2e       # Playwright smoke test against BASE_URL (default http://localhost:4173)
```

The smoke test needs the `playwright` package and a Chromium browser.

## Browser voice coach (Vapi) setup

Browser sessions use the **existing** Thai Coach assistant; no second assistant is created.

1. In the [Vapi dashboard](https://dashboard.vapi.ai), open **Organization Settings → API Keys** (or the API Keys page)
   and copy the **Public Key**. Never use the private key in the frontend. If the dashboard allows it, restrict the
   public key to your site's origin (`https://thai-coach-kick.netlify.app`) and to the Thai Coach assistant.
2. Open **Assistants**, select the Thai Coach assistant (the one connected to +1 (561) 813-8430), and copy its
   **Assistant ID**.
3. On that assistant, set **Max Duration** (for example 600 seconds). This is the limit Vapi enforces on its side.
   Also consider a usage or spend limit in your Vapi billing settings.
4. In Netlify: **Site configuration → Environment variables**, add `VITE_VAPI_PUBLIC_KEY` and
   `VITE_VAPI_ASSISTANT_ID` (and optionally `VITE_VAPI_MAX_CALL_SECONDS`), then trigger a new deploy.
   Vite bakes these into the build, so a redeploy is required.

Safeguards in the app:
- A session starts only when the user presses **Start voice session**, and it asks for the microphone first.
- Every call sends `maxDurationSeconds`, and the app ends the call itself at the same limit.
- A soft per-browser limit allows 5 sessions per day.
- Each session sends optional profile context (level, stance, goals) as a system message.
- If the keys are missing, the page says browser sessions are not enabled and points to the phone line. It never
  simulates a conversation.

## Deployment (Netlify)

`netlify.toml` builds with `npm run build`, publishes `dist`, uses Node 22, and rewrites all routes to
`index.html` for client-side routing. Push to `main` to deploy the existing site.

## Notes and limitations

- Progress, favorites, saved workouts and the profile live in `localStorage` on one device and are not synced.
- Spoken callouts use the browser's speech synthesis. Voices differ by device, and some browsers need a tap
  before audio can play.
- The workout builder is rule-based. It is labelled as such and does not call an AI model.
- The AI coach gives general training guidance only. It cannot see the user, assess technique or diagnose injuries.
- Phone calls go over the regular phone network. Carrier charges may apply.
- Pricing is a proposed business model for presentation purposes. No payments, checkout or subscriptions exist.
