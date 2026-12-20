const DAY=86400000;
export function dateNumber(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const number=Date.parse(value+'T00:00:00Z');return Number.isFinite(number)&&new Date(number).toISOString().slice(0,10)===value?number:null;}
export const dayKey=number=>new Date(number).toISOString().slice(0,10);
export function localToday(date=new Date()){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
export function shiftMonth(month,offset){const [year,value]=month.split('-').map(Number);return new Date(Date.UTC(year,value-1+offset,1)).toISOString().slice(0,7);}
export function calendarWeeks(month,items){
 const first=dateNumber(month+'-01');if(first===null)return [];
 const next=dateNumber(shiftMonth(month,1)+'-01'),start=first-new Date(first).getUTCDay()*DAY;
 const count=Math.ceil(((next-first)/DAY+new Date(first).getUTCDay())/7);
 return Array.from({length:count},(_,weekIndex)=>{const weekStart=start+weekIndex*7*DAY,weekEnd=weekStart+6*DAY;const segments=[];
  for(const item of items){const end=dateNumber(item.dueDate);if(end===null)continue;const rawStart=dateNumber(item.startDate),begin=rawStart!==null&&rawStart<=end?rawStart:end;if(begin>weekEnd||end<weekStart)continue;segments.push({item,start:Math.max(0,(begin-weekStart)/DAY),end:Math.min(6,(end-weekStart)/DAY),continuesBefore:begin<weekStart,continuesAfter:end>weekEnd});}
  segments.sort((a,b)=>a.start-b.start||b.end-a.end||a.item.title.localeCompare(b.item.title));const lanes=[];
  for(const segment of segments){let lane=lanes.findIndex(last=>last<segment.start);if(lane<0)lane=lanes.length;lanes[lane]=segment.end;segment.lane=lane;}
  return{days:Array.from({length:7},(_,index)=>dayKey(weekStart+index*DAY)),segments,lanes:lanes.length};
 });
}
export function rescheduledDates(item,target){const end=dateNumber(item.dueDate),start=dateNumber(item.startDate),to=dateNumber(target);if(to===null)return null;const duration=end!==null&&start!==null&&start<=end?end-start:0;return{dueDate:target,startDate:start!==null?dayKey(to-duration):''};}
