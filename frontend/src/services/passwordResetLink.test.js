import {test,expect,vi} from 'vitest';
import {consumePasswordResetLink} from './passwordResetLink';
test('fragment credential is removed immediately and never included in replacement URL',()=>{
 const token='a'.repeat(43),history={replaceState:vi.fn()};
 expect(consumePasswordResetLink({hash:`#reset-password=${token}`,pathname:'/',search:''},history)).toBe(token);
 expect(history.replaceState).toHaveBeenCalledWith(null,'','/');
});
test('malformed reset fragments are removed without accepting a credential',()=>{
 const history={replaceState:vi.fn()};expect(consumePasswordResetLink({hash:'#reset-password=invalid',pathname:'/',search:''},history)).toBe('');expect(history.replaceState).toHaveBeenCalled();
});
