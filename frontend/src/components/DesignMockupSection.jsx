import {PHONE_SHELL_STYLE} from './phoneFrame';
import {GiftSetMockup} from './GiftSetMockup';
import {FacebookImageSizes,FacebookCarousel} from './FacebookDesignTools';
import { OAMockup } from './OAMockup';
import { SplashMockup } from './SplashMockup';
import { KBZPayMockup } from './KBZPayMockup';
import { MockupStudio } from './MockupStudio';
import React,{useState} from 'react';
import {MOCKUP_TABS} from '../utils/portalQuery';
export function DesignMockupSection(){const [mockupTab,updateMockupTab]=useState(()=>{const tab=new URLSearchParams(window.location.search).get('mockup');return MOCKUP_TABS.includes(tab)?tab:'kbzpay'});const setMockupTab=tab=>{updateMockupTab(tab);const url=new URL(window.location.href);url.searchParams.set('mockup',tab);window.history.replaceState({},'',url.pathname+url.search+url.hash)};return <section className="card" aria-label="Design Mockup" style={PHONE_SHELL_STYLE}>

      <div className="mockup-switch" role="group" aria-label="Choose mockup">
        <button type="button" className={`btn ${mockupTab === 'kbzpay' ? 'btn-primary' : 'btn-outline'}`} aria-pressed={mockupTab === 'kbzpay'} aria-controls="kbzpay-mockup-panel" onClick={() => setMockupTab('kbzpay')}>KBZPay App Mockup</button>
        <button type="button" className={`btn ${mockupTab === 'social' ? 'btn-primary' : 'btn-outline'}`} aria-pressed={mockupTab === 'social'} aria-controls="social-mockup-panel" onClick={() => setMockupTab('social')}>Social Post Mockup</button>
        <button type="button" className={`btn ${mockupTab === 'splash' ? 'btn-primary' : 'btn-outline'}`} aria-pressed={mockupTab === 'splash'} aria-controls="splash-mockup-panel" onClick={() => setMockupTab('splash')}>Splash Screen</button>
        <button type="button" className={`btn ${mockupTab === 'oa' ? 'btn-primary' : 'btn-outline'}`} aria-pressed={mockupTab === 'oa'} aria-controls="oa-mockup-panel" onClick={() => setMockupTab('oa')}>OA Mockup</button>
        <button type="button" className={`btn ${mockupTab === 'carousel' ? 'btn-primary' : 'btn-outline'}`} aria-pressed={mockupTab === 'carousel'} onClick={() => setMockupTab('carousel')}>Facebook Carousel Ad</button>
        <button type="button" className={`btn ${mockupTab === 'sizes' ? 'btn-primary' : 'btn-outline'}`} aria-pressed={mockupTab === 'sizes'} onClick={() => setMockupTab('sizes')}>Facebook Image Sizes</button>
        <button type="button" className={`btn ${mockupTab === 'giftset' ? 'btn-primary' : 'btn-outline'}`} aria-pressed={mockupTab === 'giftset'} onClick={() => setMockupTab('giftset')}>Gift Set</button>
      </div>
      <div hidden={mockupTab !== 'giftset'}><GiftSetMockup/></div>
      <div hidden={mockupTab !== 'carousel'}><FacebookCarousel/></div>
      <div hidden={mockupTab !== 'sizes'}><FacebookImageSizes/></div>
      <div id="oa-mockup-panel" hidden={mockupTab !== 'oa'}><OAMockup/></div>
      <div id="splash-mockup-panel" hidden={mockupTab !== 'splash'}><SplashMockup/></div>
      <div id="kbzpay-mockup-panel" hidden={mockupTab !== 'kbzpay'}><KBZPayMockup/></div>
      <div id="social-mockup-panel" hidden={mockupTab !== 'social'}><MockupStudio/></div>

</section>}
