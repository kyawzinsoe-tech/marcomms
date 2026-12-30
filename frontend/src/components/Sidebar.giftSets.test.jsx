import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {it,expect,vi,afterEach} from 'vitest';
import {Sidebar} from './Sidebar';
afterEach(cleanup);
it('places the separate Gift Sets link under Merchandising and navigates inside Portal',()=>{
 const onNavigate=vi.fn();render(<Sidebar user={{role:'super_admin'}} isSuperAdmin activeSection="gift-sets" onNavigate={onNavigate}/>);
 const link=screen.getByRole('link',{name:'Gift Sets & Orders'});
 expect(link.getAttribute('href')).toBe('/#gift-sets');expect(link.closest('.nav-links').parentElement.textContent).toContain('Merchandising');
 fireEvent.click(link);expect(onNavigate).toHaveBeenCalledWith('gift-sets');
});
it('does not expose Gift Sets to staff without its assigned menu',()=>{
 render(<Sidebar user={{role:'viewer',assignedMenus:['dashboard']}} onNavigate={vi.fn()}/>);
 expect(screen.queryByRole('link',{name:'Gift Sets & Orders'})).toBeNull();
});
