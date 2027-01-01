import React from 'react';
import {it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {PrintReport} from './PrintReport';
it('prints purchased allocation separately from project totals and flags excess',()=>{const html=renderToStaticMarkup(<PrintReport type="year" selectedYear="2026" scopeLabel="Bank" ledgerSubscriptions={[{product:'KBZ Bank',email:'bank@example.com',initialTokens:600000}]} ledgerEntries={[{account:'bank@example.com',tokens:1068940}]} tokenEntries={[{businessUnit:'Bank & Pay',account:'creative@example.com',tokens:241100,date:'2026-08-24'}]}/>);expect(html).toContain('600,000');expect(html).toContain('468,940');expect(html).toContain('CHECK ENTRIES');expect(html).toContain('241,100');expect(html).toContain('Project-team usage');});
