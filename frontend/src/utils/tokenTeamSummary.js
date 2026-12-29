import {tokenUnits} from './tokenScope';
export const TEAM_COLUMNS=['Bank','Pay','Creative','Joint','Other'];
export function tokenTeamSummary(entries){
 const result=Object.fromEntries(TEAM_COLUMNS.map(team=>[team,{count:0,tokens:0,cost:0}]));
 for(const row of entries){
  if(row.archived)continue;
  const units=tokenUnits(row),team=units.length>1?'Joint':TEAM_COLUMNS.includes(units[0])?units[0]:'Other';
  result[team].count++;result[team].tokens+=Number(row.tokens)||0;result[team].cost+=Number(row.cost)||0;
 }
 return result;
}
