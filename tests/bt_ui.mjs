import assert from 'node:assert/strict';
const ids=new Map();
class Elem {
  constructor(){this.value='';this.checked=false;this.disabled=false;this.hidden=false;this.textContent='';this.children=[];this.handlers={};}
  addEventListener(event,cb){this.handlers[event]=cb;}
  replaceChildren(...v){this.children=v;}
  append(...v){this.children.push(...v);}
}
const get=id=>{if(!ids.has(id))ids.set(id,new Elem());return ids.get(id);};
Object.defineProperty(globalThis,'document',{value:{getElementById:get,createElement:()=>new Elem()},configurable:true});
Object.defineProperty(globalThis,'navigator',{value:{serial:{}},configurable:true});
get('profile-select').value='jradio-wroom';get('mode').value='update';
await import('../bt/app.mjs');
const pins=()=>get('pins').children.map(d=>d.children[1].textContent);
assert.deepEqual(pins(),['GPIO22','GPIO26','GPIO25','GPIO23','GPIO17','GPIO16']);
get('profile-select').value='andrew-wroom';get('profile-select').handlers.change();
assert.deepEqual(pins(),['GPIO32','GPIO14','GPIO15','GPIO23','GPIO17','GPIO16']);
get('profile-select').value='jradio-wrover';get('profile-select').handlers.change();
assert.deepEqual(pins(),['GPIO22','GPIO26','GPIO25','GPIO23','GPIO32','GPIO33']);
assert(get('flash').disabled);assert(get('install-confirm').hidden);
get('mode').value='install';get('mode').handlers.change();
assert(!get('install-confirm').hidden);assert(get('flash').disabled);
console.log('BT UI profile changes, display and empty archive gating: OK');
