import 'server-only';

/**
 * reCAPTCHA Enterprise, the same score-based check the South County Chamber
 * site uses. Invisible to visitors: the browser asks Google for a token on
 * submit (components/form/Fields.tsx, BotTrap) and the server scores it here.
 *
 *   NEXT_PUBLIC_RECAPTCHA_SITE_KEY  the Enterprise site key (public); the key
 *                                   must list thenexcore.com and www.thenexcore.com
 *   RECAPTCHA_API_KEY               a Cloud API key limited to the reCAPTCHA
 *                                   Enterprise API (server only)
 *   RECAPTCHA_PROJECT_ID            the Cloud project the key belongs to
 *
 * With any of them unset the check is skipped, so previews and local dev keep
 * working. Before turning it on, the privacy policy (app/privacy/page.tsx,
 * "Automated protections") needs a line about Google reCAPTCHA: it was
 * written for honeypot, timing and rate-limit checks only. A failed check does not bounce the visitor: the message goes to the
 * Spam folder, where staff can still find it.
 */

export const CAPTCHA_ACTION = 'contact';
const MIN_SCORE = 0.5;

type Assessment = {
  tokenProperties?: { valid?: boolean; invalidReason?: string; action?: string };
  riskAnalysis?: { score?: number };
};

export function captchaConfigured() {
  return !!(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY && process.env.RECAPTCHA_API_KEY && process.env.RECAPTCHA_PROJECT_ID);
}

/** '' when the token passes (or the check is off or Google is unreachable); otherwise why it failed. */
export async function captchaProblem(token: unknown): Promise<string> {
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim();
  const apiKey = process.env.RECAPTCHA_API_KEY?.trim();
  const projectId = process.env.RECAPTCHA_PROJECT_ID?.trim();
  if (!siteKey || !apiKey || !projectId) return '';
  if (typeof token !== 'string' || !token || token.length > 4000) return 'no captcha token';
  try {
    const res = await fetch(
      `https://recaptchaenterprise.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/assessments?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: { token, siteKey, expectedAction: CAPTCHA_ACTION } }),
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      },
    );
    if (!res.ok) {
      console.error(`[recaptcha] HTTP ${res.status}`);
      return '';
    }
    const body = (await res.json()) as Assessment;
    const p = body.tokenProperties ?? {};
    if (!p.valid) return `captcha token invalid (${p.invalidReason ?? 'unknown'})`;
    if (p.action !== CAPTCHA_ACTION) return 'captcha wrong action';
    const score = body.riskAnalysis?.score ?? null;
    if (score === null || score < MIN_SCORE) return `captcha score ${score}`;
    return '';
  } catch (e) {
    console.error('[recaptcha] unreachable:', e instanceof Error ? e.message : e);
    return '';
  }
}
