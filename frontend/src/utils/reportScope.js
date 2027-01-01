import {subscriptionUnit,tokenUnits} from './tokenScope';
export const REPORT_SCOPES=['All','Bank','Pay','Creative','Comms','Shared','Other'];
export const reportScopeLabel=scope=>({All:'All teams',Bank:'Bank',Pay:'Pay',Creative:'Creative',Comms:'Comms',Shared:'Joint projects',Other:'Other'}[scope]||scope);
export function reportScopeData(subscriptions,entries,scope='All'){
 const matches=units=>scope==='All'||(scope==='Shared'?units.length>1:scope==='Other'?(!units.length||units.every(unit=>!['Bank','Pay','Creative','Comms'].includes(unit))):units.includes(scope));
 return {subscriptions:subscriptions.filter(row=>!row.archived&&matches(tokenUnits(row).length?tokenUnits(row):[subscriptionUnit(row)])),entries:entries.filter(row=>!row.archived&&matches(tokenUnits(row)))};
}
