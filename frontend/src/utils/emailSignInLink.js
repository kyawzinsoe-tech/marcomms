export function consumeEmailSignInLink(location,history){const match=String(location.hash||'').match(/^#email-sign-in=([A-Za-z0-9_-]{43})$/);if(!match)return '';history.replaceState({},'',location.pathname+location.search);return match[1];}
export const incomingEmailSignInToken=typeof window==='undefined'?'':consumeEmailSignInLink(window.location,window.history);
