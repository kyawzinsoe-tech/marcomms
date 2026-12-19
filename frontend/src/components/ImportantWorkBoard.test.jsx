import React from 'react';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {afterEach,test,expect,vi} from 'vitest';
import {ImportantWorkSection} from './ImportantWorkSection';
afterEach(cleanup);
const item={_id:'work1',title:'Campaign launch',designerName:'Designer',supervisorName:'Lead',businessUnit:'Bank',boardGroup:'WIP',dueDate:'2027-01-01',process:'Approved',__v:2};
test('search filters persisted board tasks',async()=>{
 render(<ImportantWorkSection user={{role:'viewer',email:'viewer@test.com'}} dataSource={{fetchImportantWork:async()=>[item]}}/>);
 await screen.findByRole('button',{name:'Campaign launch'});fireEvent.change(screen.getByLabelText('Search work'),{target:{value:'unmatched'}});expect(screen.queryByRole('button',{name:'Campaign launch'})).toBeNull();fireEvent.change(screen.getByLabelText('Search work'),{target:{value:'Designer'}});expect(screen.getByRole('button',{name:'Campaign launch'})).toBeTruthy();
});
test('manager column changes wait for database response and report saved',async()=>{
 const move=vi.fn(async()=>({...item,boardGroup:'Tomorrow',__v:3}));
 render(<ImportantWorkSection user={{role:'admin',canAssignDesignWork:true,email:'manager@test.com'}} dataSource={{fetchImportantWork:async()=>[item],moveImportantWork:move}}/>);
 const control=await screen.findByLabelText('Move Campaign launch');fireEvent.change(control,{target:{value:'Tomorrow'}});await waitFor(()=>expect(move).toHaveBeenCalledWith('work1','Tomorrow',2));await screen.findByText('Moved to Tomorrow. Saved.');expect(screen.getByLabelText('Move Campaign launch').value).toBe('Tomorrow');
});
test('failed database move keeps the card in its original column',async()=>{
 render(<ImportantWorkSection user={{role:'admin',canAssignDesignWork:true}} dataSource={{fetchImportantWork:async()=>[item],moveImportantWork:async()=>{throw Error('Connection lost')}}}/>);
 const control=await screen.findByLabelText('Move Campaign launch');fireEvent.change(control,{target:{value:'Tomorrow'}});await screen.findByText('Connection lost');expect(screen.getByLabelText('Move Campaign launch').value).toBe('WIP');
});
