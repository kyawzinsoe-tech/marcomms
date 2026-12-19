import {describe,it,expect,beforeEach,vi} from 'vitest';
import {getCurrentUser,hasSession,loginUser,logoutUser,touchActiveSession,connectPortalSession} from './authService';
import {secureFetch,setCsrfToken} from './secureFetch';
beforeEach(()=>{localStorage.clear();vi.restoreAllMocks();setCsrfToken('');});
it('discards legacy bearer credentials',()=>{localStorage.setItem('creativeHubAuthUser',JSON.stringify({token:'legacy'}));expect(getCurrentUser()).toBeNull();expect(hasSession()).toBe(false);});
it('keeps pending MFA out of authenticated storage',async()=>{globalThis.fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify({mfaRequired:true,csrfToken:'csrf'})));expect((await loginUser('admin@example.test','ExamplePassword!')).mfaRequired).toBe(true);expect(hasSession()).toBe(false);});
it('never persists server tokens and sends cookie-bound CSRF on mutations',async()=>{globalThis.fetch=vi.fn().mockResolvedValue(new Response('{}'));setCsrfToken('proof');await secureFetch('/api/users',{method:'POST',headers:{Authorization:'Bearer stale'}});const options=globalThis.fetch.mock.calls[0][1];expect(options.credentials).toBe('same-origin');expect(options.headers.get('authorization')).toBeNull();expect(options.headers.get('x-csrf-token')).toBe('proof');});
it('preserves password whitespace',async()=>{globalThis.fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify({mfaRequired:true})));await loginUser('a@example.test','  twelve characters  ');expect(JSON.parse(globalThis.fetch.mock.calls[0][1].body).password).toBe('  twelve characters  ');});
it('clears profile on logout',async()=>{localStorage.setItem('creativeHubAuthUser',JSON.stringify({id:'1'}));globalThis.fetch=vi.fn().mockResolvedValue(new Response('{}'));await logoutUser();expect(hasSession()).toBe(false);});
it('validates empty credentials',async()=>{await expect(loginUser('','')).rejects.toThrow('Please enter both');});

it('does not confuse a temporary session service failure with sign-out',async()=>{localStorage.setItem('creativeHubAuthUser',JSON.stringify({id:'fixture'}));globalThis.fetch=vi.fn().mockResolvedValue(new Response('{"error":"Service unavailable"}',{status:503}));await expect(touchActiveSession()).rejects.toMatchObject({status:503});expect(getCurrentUser().id).toBe('fixture');});
it('clears an expired session only after an explicit authorization failure',async()=>{localStorage.setItem('creativeHubAuthUser',JSON.stringify({id:'fixture'}));globalThis.fetch=vi.fn().mockResolvedValue(new Response('{"error":"Sign in"}',{status:401}));expect(await touchActiveSession()).toBe(false);expect(getCurrentUser()).toBeNull();});

it('does not discard a valid identity when Portal permissions need linking',async()=>{localStorage.setItem('creativeHubAuthUser',JSON.stringify({id:'fixture'}));globalThis.fetch=vi.fn().mockResolvedValue(new Response('{"error":"Link portal permissions"}',{status:403}));await expect(touchActiveSession()).rejects.toMatchObject({status:403});expect(getCurrentUser().id).toBe('fixture');});

it('automatically reconnects on temporary failure and accepts only the server session',async()=>{
 globalThis.fetch=vi.fn().mockResolvedValueOnce(new Response('{"error":"Temporarily unavailable"}',{status:503})).mockResolvedValueOnce(new Response('{"user":{"id":"fixture","role":"admin"},"csrfToken":"fixture-csrf"}'));
 await connectPortalSession({delayMs:0});expect(globalThis.fetch).toHaveBeenCalledTimes(2);expect(getCurrentUser().id).toBe('fixture');
});
it('does not retry or accept an unauthorized or unlinked Portal session',async()=>{
 for(const status of [401,403]){globalThis.fetch=vi.fn().mockResolvedValue(new Response('{"error":"Sign in or link your profile"}',{status}));await expect(connectPortalSession({delayMs:0})).rejects.toMatchObject({status});expect(globalThis.fetch).toHaveBeenCalledTimes(1);expect(getCurrentUser()).toBeNull();}
});
it('bounds temporary retries and never revives a missing session',async()=>{
 globalThis.fetch=vi.fn().mockResolvedValue(new Response('{"error":"Unavailable"}',{status:503}));await expect(connectPortalSession({delayMs:0})).rejects.toMatchObject({status:503});expect(globalThis.fetch).toHaveBeenCalledTimes(3);expect(getCurrentUser()).toBeNull();
 globalThis.fetch=vi.fn().mockResolvedValue(new Response('{}'));await expect(connectPortalSession({delayMs:0})).rejects.toMatchObject({status:401});expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});
