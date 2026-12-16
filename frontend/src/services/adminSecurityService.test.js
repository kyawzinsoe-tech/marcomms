import {it,expect,vi,afterEach} from 'vitest';
import {adminSecurityRequest} from './adminSecurityService';
import {setCsrfToken} from './secureFetch';
afterEach(()=>vi.restoreAllMocks());
it('uses the Worker proof rather than Portal CSRF and never sends bearer credentials',async()=>{
 setCsrfToken('portal-proof');
 globalThis.fetch=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({csrfToken:'worker-proof'}))).mockResolvedValueOnce(new Response('{"ok":true}'));
 await adminSecurityRequest('sessions','DELETE',{id:'test-session',code:'test-only'});
 const [url,options]=fetch.mock.calls[1];expect(url).toBe('/api/admin/sessions');expect(options.headers['X-CSRF-Token']).toBe('worker-proof');expect(options.credentials).toBe('same-origin');expect(options.headers.Authorization).toBeUndefined();
});
it('does not send a sensitive mutation when CSRF proof is unavailable',async()=>{
 globalThis.fetch=vi.fn().mockResolvedValue(new Response('{}',{status:401}));
 await expect(adminSecurityRequest('password','PATCH',{newPassword:'test-only'})).rejects.toThrow('sign in again');expect(fetch).toHaveBeenCalledTimes(1);
});
it('does not allow an external request path',async()=>{globalThis.fetch=vi.fn();await expect(adminSecurityRequest('https://external.test')).rejects.toThrow('Invalid');expect(fetch).not.toHaveBeenCalled();});
