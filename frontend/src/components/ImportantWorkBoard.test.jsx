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
 fireEvent.click(await screen.findByRole('button',{name:'Campaign launch'}));const control=await screen.findByLabelText('Move Campaign launch');fireEvent.change(control,{target:{value:'Tomorrow'}});await waitFor(()=>expect(move).toHaveBeenCalledWith('work1','Tomorrow',2));await screen.findAllByText('Moved to Tomorrow. Saved.');expect(screen.getByLabelText('Move Campaign launch').value).toBe('Tomorrow');
});
test('failed database move keeps the card in its original column',async()=>{
 render(<ImportantWorkSection user={{role:'admin',canAssignDesignWork:true}} dataSource={{fetchImportantWork:async()=>[item],moveImportantWork:async()=>{throw Error('Connection lost')}}}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Campaign launch'}));const control=await screen.findByLabelText('Move Campaign launch');fireEvent.change(control,{target:{value:'Tomorrow'}});await screen.findAllByText('Connection lost');expect(screen.getByLabelText('Move Campaign launch').value).toBe('WIP');
});

test('opens a task inspector beside the board and closes with Escape',async()=>{
 render(<ImportantWorkSection user={{role:'viewer'}} dataSource={{fetchImportantWork:async()=>[item]}}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Campaign launch'}));expect(screen.getByRole('dialog',{name:'Task details'})).toBeTruthy();expect(screen.getByText('KBZPay Market')).toBeTruthy();fireEvent.keyDown(window,{key:'Escape'});expect(screen.queryByRole('dialog')).toBeNull();expect(screen.getByRole('button',{name:'Campaign launch'})).toBeTruthy();
});
test('task comments and completion use the persisted task action endpoint',async()=>{
 const action=vi.fn(async(id,type,version,fields)=>({...item,__v:3,taskCompleted:type==='complete',comments:type==='comment'?[{text:fields.text,actorName:'Manager'}]:[]}));
 render(<ImportantWorkSection user={{role:'admin',canAssignDesignWork:true}} dataSource={{fetchImportantWork:async()=>[item],actOnImportantWork:action}}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Campaign launch'}));fireEvent.change(screen.getByLabelText('Task comment'),{target:{value:'Ready for review'}});fireEvent.click(screen.getByRole('button',{name:'Post comment'}));await screen.findByText('Ready for review');expect(action).toHaveBeenCalledWith('work1','comment',2,{text:'Ready for review'});
 fireEvent.click(screen.getByRole('button',{name:'✓ Mark complete'}));await screen.findByRole('button',{name:'✓ Completed'});expect(action).toHaveBeenLastCalledWith('work1','complete',3,{completed:true});
});

test('task drawer keeps unlinked roster members out of assignment and cancels without saving',async()=>{const create=vi.fn();render(<ImportantWorkSection user={{role:'super_admin'}} dataSource={{fetchImportantWork:async()=>[],fetchDesignTeams:async()=>({Designer:['linked@test.com','unlinked@test.com'],Copy:[],'Video & Photography':[],Merchandising:[]}),fetchCreativeMembers:async()=>[{email:'linked@test.com',name:'Linked member',hasPortalAccount:true},{email:'unlinked@test.com',name:'Unlinked member',hasPortalAccount:false}],createImportantWork:create}}/>);await waitFor(()=>expect(screen.queryByText('Loading important work…')).toBeNull());fireEvent.click(screen.getAllByRole('button',{name:'+ Add task'})[0]);expect(screen.getByRole('dialog',{name:'Add task'})).toBeTruthy();const select=screen.getByLabelText('Assigned Designer / Creator');expect(select.textContent).toContain('Linked member');expect(select.textContent).not.toContain('Unlinked member');expect(screen.getByLabelText('Start Date')).toBeTruthy();expect(screen.getByLabelText('End Date')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Close task form'}));expect(screen.queryByRole('dialog')).toBeNull();expect(create).not.toHaveBeenCalled();});
test('column menu persists the name with board version and protects occupied columns',async()=>{const change=vi.fn(async()=>({columns:[{key:'WIP',name:'In progress'},{key:'Tomorrow',name:'Tomorrow'}],version:4}));render(<ImportantWorkSection user={{role:'super_admin'}} dataSource={{fetchImportantWork:async()=>[item],fetchWorkBoard:async()=>({columns:[{key:'WIP',name:'WIP'},{key:'Tomorrow',name:'Tomorrow'}],version:3}),changeWorkBoard:change}}/>);fireEvent.click(await screen.findByRole('button',{name:'Edit column WIP'}));expect(screen.getByRole('button',{name:'Delete column'}).disabled).toBe(true);fireEvent.change(screen.getByLabelText('Column name'),{target:{value:'In progress'}});fireEvent.click(screen.getByRole('button',{name:'Save name'}));await waitFor(()=>expect(change).toHaveBeenCalledWith({key:'WIP',version:3,action:'rename',name:'In progress'}));await screen.findByRole('button',{name:'Edit column In progress'});expect(screen.getByRole('button',{name:'Campaign launch'})).toBeTruthy();});
