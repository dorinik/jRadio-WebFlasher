const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html','utf8');
const src = fs.readFileSync('app.js','utf8');
const elements = new Map(), storage = new Map();
class Element {
  constructor(){this.value='';this.checked=false;this.hidden=false;this.disabled=false;this.listeners={};this.dataset={}; this.children=[];this.textContent='';}
  addEventListener(event,callback){this.listeners[event]=callback;}
  replaceChildren(){this.children=[];}
  append(child){this.children.push(child);}
  fire(event){return this.listeners[event]?.({target:this});}
}
for(const m of html.matchAll(/id="([^"]+)"/g))elements.set(m[1],new Element());
function $(id){assert(elements.has(id),id);return elements.get(id);}
$('mode').value='update';
const ctx=vm.createContext({document:{getElementById:$,createElement:()=>new Element()},
  navigator:{serial:{},userAgent:'Chrome'},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
  TextEncoder,TextDecoder,Uint8Array,DataView,confirm:()=>true,console});
vm.runInContext(src,ctx);
const evaljs=s=>vm.runInContext(s,ctx);
const change=(id,v)=>{$(id).value=v;$(id).fire('change')};
const pins=()=>[...elements.values()].flatMap(e=>e.children).flatMap(e=>e.children).filter(e=>e.dataset.key);
const pin=k=>pins().find(e=>e.dataset.key===k);
const old=$('csv').value;
assert($('lcd-options').hidden);
change('display','lcd4002_36_2');
assert(!$('lcd-options').hidden);
assert.equal($('mode').value,'install');
assert.equal(pin('lcd_i2c_sda').value,'11');
assert.equal(pin('lcd_i2c_scl').value,'12');
assert(!pin('spi2_sclk'));
assert(evaljs('validate()'));
assert.equal($('lcd-cols').value,'36');
change('lcd-cols','40');
let csv=$('csv').value;
assert(csv.includes('lcd_visible_cols,40'));
fs.writeFileSync(process.env.LCD_CSV_TEST_OUTPUT||'/tmp/lcd-flasher-export40.csv',csv);
change('display','ssd1322_256_64');
assert.equal($('csv').value,old);
assert($('lcd-options').hidden);
change('display','ssd1309_128_64');
assert($('csv').value.includes('display,ssd1309_128_64'));
assert.equal(pin('spi2_sclk').value,'12');
change('display','lcd4002_36_2');
assert.equal($('lcd-cols').value,'40');
assert.equal($('csv').value,csv);
pin('lcd_i2c_sda').value='8';pin('lcd_i2c_sda').fire('change');
assert(!evaljs('validate()'));assert($('hardware-status').textContent.includes('Conflict GPIO8'));
pin('lcd_i2c_sda').value='11';pin('lcd_i2c_sda').fire('change');
assert(evaljs('validate()'));
const encoded=evaljs("boardImage($('csv').value)");
assert.equal(evaljs("csvFromBoard(boardImage($('csv').value))"),csv);
assert.equal(encoded[0],74);
evaljs("loaded={display:LCD_DISPLAY,lcdWidth:true};updateFlashButton()");
assert($('flash-btn').disabled);$('agree').checked=true;$('agree').fire('change');
assert(!$('flash-btn').disabled);
change('mode','update');assert($('flash-btn').disabled);
change('mode','update-board');assert(!$('flash-btn').disabled);
evaljs("loaded={display:LCD_DISPLAY,lcdWidth:false};updateFlashButton()");assert($('flash-btn').disabled);
evaljs("loaded={display:'ssd1322_256_64',lcdWidth:true};updateFlashButton()");assert($('flash-btn').disabled);
$('csv').value=csv.replace('lcd_visible_cols,40','lcd_visible_cols,37');assert(!evaljs('validate()'));
$('csv').value=csv.replace('lcd_visible_cols,40\n','');evaljs('render();save()');assert($('csv').value.includes('lcd_visible_cols,36'));
change('display','lcd1602_16_2');
assert.equal($('mode').value,'install');
assert.equal($('lcd-cols').value,'16');
assert($('lcd-cols').disabled && !$('lcd-options').hidden);
assert.equal(pin('lcd_i2c_sda').value,'11');
assert.equal(pin('lcd_i2c_scl').value,'12');
assert(evaljs('validate()'));
let mini=$('csv').value;
assert(mini.includes('display,lcd1602_16_2') && mini.includes('lcd_visible_cols,16'));
assert.equal(evaljs("csvFromBoard(boardImage($('csv').value))"),mini);
$('agree').checked=true;$('agree').fire('change');
evaljs("loaded={display:LCD_DISPLAY,lcdWidth:true};updateFlashButton()");assert($('flash-btn').disabled);
evaljs("loaded={display:MINI_DISPLAY,lcdWidth:false};updateFlashButton()");assert($('flash-btn').disabled);
evaljs("loaded={display:MINI_DISPLAY,lcdWidth:true};updateFlashButton()");assert(!$('flash-btn').disabled);
change('mode','update');assert($('flash-btn').disabled);
change('mode','update-board');assert(!$('flash-btn').disabled);
$('csv').value=mini.replace('lcd_visible_cols,16','lcd_visible_cols,36');assert(!evaljs('validate()'));
$('csv').value=mini;evaljs('render();save()');
change('display','lcd4002_36_2');assert(!$('lcd-cols').disabled);
assert.equal($('lcd-cols').value,'36');
change('display','lcd1602_16_2');assert.equal($('csv').value,mini);
console.log('LCD 16/36/40 profiles, GPIO, saved CSV, board JRBD, archive/mode gating and graphical profile roundtrip OK');

// BT DIN is optional on PCM5102; persisted per display and never reset by toggling BT.
const setPin=(key,value)=>{const field=pin(key);assert(field,key);field.value=value;field.fire('change');};
for (const display of ['ssd1322_256_64','ssd1309_128_64','lcd4002_36_2','lcd1602_16_2']) {
  change('display',display);
  assert.equal(pin('bt_din').value,'38');
  const original=$('csv').value;
  setPin('bt_din','none');
  const direct=$('csv').value;
  assert.equal(direct,original.replace('bt_din,38','bt_din,none'));
  assert(evaljs('validate()'));
  assert.equal(evaljs("csvFromBoard(boardImage($('csv').value))"),direct);
  assert.equal(storage.get('jradio.flasher.profile.'+display),direct);
  $('enable-bt').checked=false;$('enable-bt').fire('change');
  $('enable-bt').checked=true;$('enable-bt').fire('change');
  assert.equal($('csv').value,direct);
  assert.equal(pin('bt_din').value,'none');
  assert(evaljs('validate()'));
  setPin('uart1_tx','none');assert(!evaljs('validate()'));
  $('csv').value=direct;evaljs('render();save()');
  setPin('i2s0_bclk','none');assert(!evaljs('validate()'));
  $('csv').value=direct;evaljs('render();save()');
  setPin('bt_din','8');assert(!evaljs('validate()'));
  $('csv').value=direct;evaljs('render();save()');
  setPin('bt_din','rst');assert(!evaljs('validate()'));
  $('csv').value=direct;evaljs('render();save()');
  change('mode','update-board');
  evaljs("loaded={display:parseCsv($('csv').value).display,lcdWidth:true};updateFlashButton()");
  assert(!$('flash-btn').disabled);
  change('display',display==='ssd1322_256_64'?'ssd1309_128_64':'ssd1322_256_64');
  change('display',display);
  assert.equal(pin('bt_din').value,'none');
  assert.equal($('csv').value,direct);
  setPin('bt_din','38');
  assert(evaljs('validate()'));
  assert.equal($('csv').value,original);
}
console.log('BT direct/follower: all four profiles, default GPIO38, required pins, conflict checks, saved setting and JRBD roundtrip OK');
