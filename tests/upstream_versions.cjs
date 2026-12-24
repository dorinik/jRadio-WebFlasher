const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html','utf8');
const src = fs.readFileSync('app.js','utf8');
const css = fs.readFileSync('style.css','utf8');
class Element {
  constructor(){this.value='';this.checked=false;this.hidden=false;this.disabled=false;this.listeners={};this.dataset={};this.children=[];this.textContent='';this.className='';}
  addEventListener(event,callback){this.listeners[event]=callback;}
  replaceChildren(){this.children=[];}
  append(child){this.children.push(child);}
  fire(event){return this.listeners[event]?.({target:this});}
}
const elements=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
const $=id=>{assert(elements.has(id),id);return elements.get(id)};
$('mode').value='update';
let radio='v1.18.1',bt='1.2.7',radioFail=false,btFail=false,prerelease=false;
const urls=[];
const mockFetch=async url=>{
  urls.push(url);
  if(url.includes('/jradio/releases/latest')){
    if(radioFail)return {ok:false,status:403};
    return {ok:true,json:async()=>({tag_name:radio,prerelease,draft:false})};
  }
  assert.equal(url,'https://raw.githubusercontent.com/jmper-ha/jradio-bt/main/main/version.h');
  if(btFail)return {ok:false,status:404};
  const bits=bt.split('.');
  return {ok:true,text:async()=> '#pragma once\n'+['MAJOR','MINOR','BUILD'].map((k,i)=>'#define JBT_FW_'+k+' '+bits[i]+'U').join('\n')};
};
const storage=new Map();
const ctx=vm.createContext({document:{getElementById:$,createElement:()=>new Element()},
  navigator:{serial:{},userAgent:'Chrome'},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
  TextEncoder,TextDecoder,Uint8Array,DataView,confirm:()=>true,AbortSignal,fetch:mockFetch,console});
vm.runInContext(src,ctx);
const check=()=>$('check').fire('click');
const isNew=key=>$('latest-'+key).className.includes('version-new')&&$('state-'+key).className.includes('version-new');
(async()=>{
  // The actual page starts both checks without waiting for a click.
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(urls.length,2);
  assert.equal($('base-jradio').textContent,'v1.18.1');
  assert.equal($('base-bt').textContent,'v1.2.7');
  assert.equal($('latest-jradio').textContent,'v1.18.1');
  assert.equal($('latest-bt').textContent,'v1.2.7');
  assert.equal($('state-jradio').textContent,'La zi');
  assert.equal($('state-bt').textContent,'La zi');
  assert(!isNew('jradio')&&!isNew('bt'));
  radio='v1.19.0';bt='1.2.8';await check();
  assert(isNew('jradio')&&isNew('bt'));
  assert.equal($('latest-jradio').href,'https://github.com/jmper-ha/jradio/releases/tag/v1.19.0');
  assert.equal($('latest-bt').href,'https://github.com/jmper-ha/jradio-bt/blob/main/main/version.h');
  radio='v1.18.1';bt='1.2.9';await check();
  assert(!isNew('jradio')&&isNew('bt'));
  radio='v1.9.9';bt='1.2.6';await check();
  assert(!isNew('jradio')&&!isNew('bt'));
  assert.equal($('state-jradio').textContent,'Versiune locală mai nouă');
  radioFail=true;bt='1.2.8';await check();
  assert.equal($('latest-jradio').textContent,'Indisponibil');
  assert(!isNew('jradio')&&isNew('bt'));
  radioFail=false;btFail=true;radio='v1.18.2';await check();
  assert(isNew('jradio')&&!isNew('bt'));
  assert.equal($('latest-bt').textContent,'Indisponibil');
  assert(!$('check').disabled);
  assert($('version-status').textContent.startsWith('Ultima verificare:'));
  radio='v1.19.0';prerelease=true;btFail=false;bt='1.2.7';await check();
  assert(!isNew('jradio')&&!isNew('bt'));
  const ev=s=>vm.runInContext(s,ctx);
  assert.equal(ev("compareVersions('1.10.0','1.9.9')"),1);
  assert.equal(ev("compareVersions('v1.18.1','1.18.1')"),0);
  assert.throws(()=>ev("btVersionFromHeader('#define JBT_FW_MAJOR 1U')"));
  assert(css.includes('.version-latest.version-new,.version-state.version-new{color:#ff7777}'));
  console.log('Upstream versions: auto check, refresh, independent errors, numeric comparison, red for newer versions OK');
})().catch(err=>{console.error(err);process.exitCode=1;});
