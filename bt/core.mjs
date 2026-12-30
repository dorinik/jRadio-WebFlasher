export const PROFILES = Object.freeze({
  'jradio-wroom': {title:'jRadio original · WROOM / ESP-32S',data:22,bclk:26,lrck:25,to_host:23,uart_tx:17,uart_rx:16},
  'andrew-wroom': {title:'Andrew-Jar · WROOM / ESP-32S',data:32,bclk:14,lrck:15,to_host:23,uart_tx:17,uart_rx:16},
  'jradio-wrover': {title:'jRadio original · WROVER',data:22,bclk:26,lrck:25,to_host:23,uart_tx:32,uart_rx:33}
});
export const FILES = Object.freeze({
  'bootloader.bin': {offset:0x1000,limit:0x7000},
  'partition-table.bin': {offset:0x8000,limit:0x1000},
  'jradio-bt.bin': {offset:0x10000,limit:0x3e0000}
});
const decoder=new TextDecoder();
const readString=(bytes)=>decoder.decode(bytes).split('\0')[0];
export const bytesOf=v=>v instanceof Uint8Array?v:new Uint8Array(v);
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
export function classicChip(name){return /^ESP32(?:$|[- ](?:D0WD|D0WDR|PICO|U4WD|S0WD))/i.test(String(name).trim());}
export function partitionTable(raw) {
  const b=bytesOf(raw),dv=view(b),found=new Map();
  for(let p=0;p+32<=b.length;p+=32){
    if(dv.getUint16(p,true)!==0x50aa)break;
    const label=readString(b.subarray(p+12,p+28));
    if(found.has(label))throw Error('Partiție duplicată');
    found.set(label,[b[p+2],b[p+3],dv.getUint32(p+4,true),dv.getUint32(p+8,true)]);
  }
  for(const [name,expected] of [['nvs',[1,2,0x9000,0x6000]],['phy_init',[1,1,0xf000,0x1000]],['factory',[0,0,0x10000,0x3e0000]]]){
    if(JSON.stringify(found.get(name))!==JSON.stringify(expected)) throw Error('Tabela BT incompatibilă: '+name);
  }
  if(found.size!==3)throw Error('Tabela BT conține alte partiții');
}
export function classicImage(raw){
  const b=bytesOf(raw);
  if(b.length<24||b[0]!==0xe9||view(b).getUint16(12,true)!==0)throw Error('Binarul nu este pentru ESP32 Classic');
}
export function appImage(raw,version){
  const b=bytesOf(raw);classicImage(b);
  if(b.length<0x70||b.length>FILES['jradio-bt.bin'].limit||view(b).getUint32(0x20,true)!==0xabcd5432)throw Error('Aplicație BT invalidă');
  if(readString(b.subarray(0x30,0x50))!==version||readString(b.subarray(0x50,0x70))!=='jradio-bt') throw Error('Versiune/profil binar nepotrivit');
}
export function validateManifest(m){
  if(!m||m.format!=='dorinik-jradio-bt-profiles-1'||m.target!=='esp32'||m.upstream!=='v1.2.7'||m.commit!=='49883e918659435bf6b8bbb27365424b82592cc7'||!Array.isArray(m.profiles)||m.profiles.length!==3)throw Error('Arhiva nu este pachetul de profiluri jRadio-BT v1.2.7');
  const found={};
  for(const item of m.profiles){
    const p=PROFILES[item.id];
    if(!p||Object.hasOwn(found,item.id)||item.version!==`v1.2.7-${item.id}.1`)throw Error('Profil BT necunoscut sau duplicat');
    for(const k of ['data','bclk','lrck','to_host','uart_tx','uart_rx'])if(item.pins?.[k]!==p[k])throw Error('GPIO neconforme: '+item.id);
    for(const [name,expected] of Object.entries(FILES)){
      const f=item.files?.[name];
      if(!f||f.path!==item.id+'/'+name||f.offset!==expected.offset||!Number.isInteger(f.size)||f.size<=0||f.size>expected.limit||!/^([0-9a-f]{64})$/.test(f.sha256))throw Error('Manifest invalid: '+name);
    }
    found[item.id]=item;
  }
  return found;
}
export async function sha256(raw){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytesOf(raw)))).map(b=>b.toString(16).padStart(2,'0')).join('');
}
export async function verifyFile(raw,meta,name,profile){
  const b=bytesOf(raw);
  if(b.length!==meta.size||await sha256(b)!==meta.sha256)throw Error('SHA256 ori lungime incorectă: '+name);
  if(name==='partition-table.bin')partitionTable(b);
  else if(name==='jradio-bt.bin')appImage(b,profile.version);
  else classicImage(b);
  return b;
}
export function flashPlan(profile,mode) {
  const names=mode==='install'?Object.keys(FILES):mode==='update'?['jradio-bt.bin']:null;
  if(!names)throw Error('Mod de programare necunoscut');
  return names.map(name=>({name,address:FILES[name].offset,meta:profile.files[name]}));
}
