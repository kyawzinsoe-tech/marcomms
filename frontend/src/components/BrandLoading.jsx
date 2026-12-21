import React from 'react';
export function BrandLoading({message='Loading…'}){return <div className="brand-loading" role="status" aria-live="polite"><img src="/images/Logo_Lockup-01.png" alt="KBZ Bank and KBZPay"/><p>{message}</p></div>}
