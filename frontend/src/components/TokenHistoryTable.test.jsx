import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {it,expect,afterEach} from 'vitest';
import {TokenHistoryTable} from './TokenHistoryTable';
afterEach(cleanup);
it('shows every month by default and supports a separate month filter while keeping destructive controls restricted',()=>{
 render(<TokenHistoryTable reportMonth="2026-08" isAdmin canManage={false} entries={[{id:'a',date:'2026-08-01',project:'August project',account:'a',businessUnit:'Bank',tokens:10},{id:'b',date:'2026-12-01',project:'December project',account:'a',businessUnit:'Pay',tokens:20}]}/>);
 expect(screen.getByText('August project')).toBeTruthy();expect(screen.getByText('December project')).toBeTruthy();expect(screen.queryByRole('button',{name:'Archive token entry'})).toBeNull();
 expect(screen.getAllByRole('button',{name:'Edit token entry'})).toHaveLength(2);
 fireEvent.change(screen.getByLabelText('Usage month'),{target:{value:'2026-12'}});
 expect(screen.queryByText('August project')).toBeNull();expect(screen.getByText('December project')).toBeTruthy();
});
