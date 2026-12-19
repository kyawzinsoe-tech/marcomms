import React from 'react';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {it,expect,vi,afterEach} from 'vitest';
import {ImportantWorkSection} from '../components/ImportantWorkSection';
afterEach(()=>{cleanup();vi.restoreAllMocks()});
it('approved print keeps review link separate and sends an explicitly selected print link',async()=>{
const item={_id:'w',title:'Print campaign',designerName:'Designer',designerEmail:'designer@example.com',process:'Approved',approvalStatus:'Approved',designType:'Print',designDriveUrl:'https://drive.google.com/file/d/review/view',merchandisingEmail:'merch@example.com'};
const sendPrintFiles=vi.fn().mockResolvedValue({});const dataSource={fetchImportantWork:async()=>[item],sendPrintFiles};
render(<ImportantWorkSection user={{email:item.designerEmail,role:'bank_design'}} dataSource={dataSource}/>);
fireEvent.click(await screen.findByRole('button',{name:'Print campaign'}));
fireEvent.click(await screen.findByRole('button',{name:'Add Print-ready Link & Send'}));
expect(screen.getByLabelText('Print-ready Drive Link').value).toBe('');
fireEvent.click(screen.getByRole('button',{name:'Use same link as Review'}));
expect(screen.getByLabelText('Print-ready Drive Link').value).toBe(item.designDriveUrl);
fireEvent.change(screen.getByLabelText('Print-ready Drive Link'),{target:{value:'https://drive.google.com/file/d/print/view'}});
window.confirm=vi.fn(()=>true);fireEvent.click(screen.getByRole('button',{name:'Send to Merchandising'}));
await waitFor(()=>expect(sendPrintFiles).toHaveBeenCalledWith('w','https://drive.google.com/file/d/print/view'));
});
