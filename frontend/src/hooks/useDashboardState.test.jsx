import {renderHook,act,waitFor} from '@testing-library/react';
import {it,expect,vi} from 'vitest';
vi.mock('../services/api',()=>({fetchDashboardData:vi.fn().mockResolvedValue({reportMonth:'2026-12',subscriptions:[],tokenEntries:[]}),fetchExecutiveSummary:vi.fn().mockResolvedValue({reportMonth:'2026-12'}),normalizeData:x=>x,DEMO_DATA:{reportMonth:'2026-12',subscriptions:[],tokenEntries:[]},saveDashboardData:vi.fn(),generateId:()=> 'browser-only',saveTokenRecord:vi.fn(),archiveTokenRecord:vi.fn(),deleteTokenRecord:vi.fn()}));
import {saveTokenRecord,saveDashboardData} from '../services/api';
import {useDashboardState} from './useDashboardState';
it('does not publish an unsaved token and uses the database id after acknowledgement',async()=>{
 const {result}=renderHook(()=>useDashboardState());await waitFor(()=>expect(result.current.isLoaded).toBe(true));
 saveTokenRecord.mockRejectedValueOnce(new Error('Access denied'));
 await act(async()=>{await expect(result.current.addTokenEntry({tokens:1800})).rejects.toThrow('Access denied');});
 expect(result.current.tokenEntries).toEqual([]);expect(saveDashboardData).not.toHaveBeenCalled();
 saveTokenRecord.mockResolvedValueOnce({id:'database-id',date:'2026-12-29',tokens:1800,cost:1});
 await act(async()=>{await result.current.addTokenEntry({tokens:1800});});
 expect(result.current.tokenEntries[0].id).toBe('database-id');
});
