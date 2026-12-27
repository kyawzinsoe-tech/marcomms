export function wrapMockupText(text,measure,maxWidth){
 const lines=[];for(const paragraph of String(text||'').split('\n')){let line='';const segments=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('my',{granularity:'word'}).segment(paragraph)].map(value=>value.segment):Array.from(paragraph);for(const word of segments){if(line&&measure(line+word)>maxWidth){lines.push(line.trimEnd());line=word.trimStart()}else line+=word;}lines.push(line);}return lines;
}
