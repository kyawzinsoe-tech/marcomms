import React from 'react';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {it,expect,vi,afterEach} from 'vitest';
import {TokenModal} from './TokenModal';
afterEach(cleanup);
it('recalculates cost when tokens change and saves the server-rate value',async()=>{
 const save=vi.fn().mockResolvedValue(),close=vi.fn();
 render(<TokenModal isOpen onSave={save} onClose={close} tokenEntry={{date:'2026-12-29',account:'fixture@kbzbank.com',businessUnit:'Bank',project:'Fixture',tokens:1800,cost:999}}/>);
 const tokens=screen.getByLabelText('Tokens Used *'),cost=screen.getByLabelText('Estimated Cost (USD)');
 expect(cost.value).toBe('1');expect(cost.readOnly).toBe(true);
 fireEvent.change(tokens,{target:{value:'3600'}});expect(cost.value).toBe('2');
 fireEvent.submit(tokens.closest('form'));await waitFor(()=>expect(save).toHaveBeenCalledWith(expect.objectContaining({tokens:'3600',cost:2})));
});
