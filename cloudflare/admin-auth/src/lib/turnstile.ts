import { getTurnstileConfig } from '@/db';

type TurnstileResponse = {
  success?: boolean;
  action?: string;
  hostname?: string;
  'error-codes'?: string[];
};

const TURNSTILE_VERIFY_TIMEOUT_MS = 5_000;

export type TurnstileVerification =
  | { ok: true; enforced: boolean }
  | { ok: false; status: 400 | 503; error: string };

export async function verifyTurnstile(
  request: Request,
  token: unknown,
  expectedAction: 'invitation_access' | 'admin_login' | 'rsvp_submit',
): Promise<TurnstileVerification> {
  const config = getTurnstileConfig();
  if (!config.enforce) return { ok: true, enforced: false };
  if (!config.siteKey || !config.secretKey)
    return {
      ok: false,
      status: 503,
      error: 'Security verification is temporarily unavailable.',
    };
  if (typeof token !== 'string' || token.length < 20 || token.length > 2048)
    return {
      ok: false,
      status: 400,
      error: 'Please complete the security verification and try again.',
    };

  const form = new FormData();
  form.set('secret', config.secretKey);
  form.set('response', token);
  const remoteIp = request.headers.get('cf-connecting-ip');
  if (remoteIp) form.set('remoteip', remoteIp);

  try {
    const response = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(TURNSTILE_VERIFY_TIMEOUT_MS),
      },
    );
    if (!response.ok) {
      console.warn('[Turnstile] Siteverify returned a non-success HTTP status', {
        status: response.status,
        expectedAction,
      });
      return {
        ok: false,
        status: 503,
        error: 'Security verification is temporarily unavailable.',
      };
    }
    const result = (await response.json()) as TurnstileResponse;
    const expectedHostname = new URL(request.url).hostname.toLowerCase();
    const verifiedHostname = (result.hostname || '').toLowerCase();
    if (
      !result.success ||
      result.action !== expectedAction ||
      !verifiedHostname ||
      verifiedHostname !== expectedHostname
    ) {
      console.warn('[Turnstile] Siteverify rejected a challenge', {
        errorCodes: result['error-codes'] || [],
        actionMatched: result.action === expectedAction,
        hostnameMatched: Boolean(verifiedHostname) && verifiedHostname === expectedHostname,
      });
      return {
        ok: false,
        status: 400,
        error: 'Security verification failed. Please try again.',
      };
    }
    return { ok: true, enforced: true };
  } catch (error) {
    console.warn('[Turnstile] Siteverify request failed', {
      expectedAction,
      reason: error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'network_error',
    });
    return {
      ok: false,
      status: 503,
      error: 'Security verification is temporarily unavailable.',
    };
  }
}
