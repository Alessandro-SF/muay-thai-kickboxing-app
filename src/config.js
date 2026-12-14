/** Live AI coach (existing Vapi assistant). Phone line is always available. */
export const COACH = {
  name: 'Thai Coach — Live AI Training',
  phoneDisplay: '+1 (561) 813-8430',
  phoneE164: '+15618138430',
  telHref: 'tel:+15618138430',
};

/**
 * Browser voice coach (Vapi Web SDK). Both values are public by design: the Vapi
 * public key is meant for client-side use and should be restricted to this site's
 * origin and this assistant in the Vapi dashboard. Never put the private key here.
 */
export const VAPI = {
  publicKey: import.meta.env.VITE_VAPI_PUBLIC_KEY ?? '',
  assistantId: import.meta.env.VITE_VAPI_ASSISTANT_ID ?? '',
  /** Hard ceiling sent with every call; the dashboard "Max Duration" setting is the provider-side limit. */
  maxCallSeconds: Number(import.meta.env.VITE_VAPI_MAX_CALL_SECONDS ?? 600) || 600,
  /** Per-browser daily allowance (soft guard; provider-side limits are authoritative). */
  dailyCallLimit: 5,
};

export const VAPI_CONFIGURED = Boolean(VAPI.publicKey && VAPI.assistantId);

export const APP = {
  name: 'Thai Coach',
  tagline: 'Your personal combat sports coach. Anytime. Anywhere.',
};

export const PRICING = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    blurb: 'Everything you need to train with structure between gym sessions.',
    features: [
      'Access to guided workouts',
      'Round timers',
      'Spoken combinations',
      'Adjustable combination pacing',
      'Basic workout customization',
      'Basic progress tracking',
      'Limited conversational AI coach access',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 14.99,
    blurb: 'Personal coaching, planning and analytics for athletes who train most days.',
    features: [
      'Everything included in Free',
      'Personalized conversational AI coaching',
      'Expanded AI voice allowance',
      'Personalized workout generation',
      'Weekly training plans',
      'Advanced progress analytics',
      'Premium workout content',
      'Additional customization options',
    ],
  },
];
