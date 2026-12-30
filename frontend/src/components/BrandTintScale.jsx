import React from 'react';
import {TINT_LEVELS,tintHex,colourText} from '../utils/brandTints';
import './BrandTintScale.css';
export function BrandTintScale({name='Colour',hex,onCopy}){
 if(!tintHex(hex,100))return null;
 return <figure className="brand-tint-column" aria-label={name+' tint scale'}><figcaption>{name} tints</figcaption><div className="brand-tint-stack">{TINT_LEVELS.map(level=>{const value=tintHex(hex,level),style={backgroundColor:value,color:colourText(value)};return onCopy?<button type="button" key={level} style={style} title={value+' · Copy HEX'} aria-label={'Copy '+name+' '+level+'% tint'} onClick={()=>onCopy(value,name+level)}>{level}%</button>:<div key={level} style={style} title={value}>{level}%</div>;})}</div><small>{hex.toUpperCase()}</small></figure>;
}
