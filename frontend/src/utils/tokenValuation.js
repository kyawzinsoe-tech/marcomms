export const TOKENS_PER_USD=1800;
export function tokenCost(tokens){if(tokens===''||tokens===null||tokens===undefined)return '';const value=Number(tokens);return Number.isFinite(value)&&value>=0?Number((value/TOKENS_PER_USD).toFixed(6)):'';}
