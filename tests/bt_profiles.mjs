import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {PROFILES,FILES,classicChip,partitionTable,classicImage,appImage,validateManifest,verifyFile,sha256,flashPlan} from '../bt/core.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const table=new Uint8Array(0x1000);table.fill(0xff);
const enc=new TextEncoder();
const dv=new DataView(table.buffer);
for(const [i,row] of [[0,['nvs',1,2,0x9000,0x6000]],[1,['phy_init',1,1,0xf000,0x1000]],[2,['factory',0,0,0x10000,0x3e0000]]]){
  const [name,type,sub,addr,size]=row,p=i*32;
  dv.setUint16(p,0x50aa,true);table[p+2]=type;table[p+3]=sub;
  dv.setUint32(p+4,addr,true);dv.setUint32(p+8,size,true);
  table.fill(0,p+12,p+32);table.set(enc.encode(name),p+12);
}
partitionTable(table);
const corrupt=table.slice();new DataView(corrupt.buffer).setUint32(2*32+4,0x20000,true);
assert.throws(()=>partitionTable(corrupt));
assert(classicChip('ESP32')); assert(classicChip('ESP32-D0WD-V3'));
for(const chip of ['ESP32-S3','ESP32-S2','ESP32-C3','ESP8266',''])assert(!classicChip(chip));
const makeApp=version=>{
  const raw=new Uint8Array(256);raw[0]=0xe9;new DataView(raw.buffer).setUint32(0x20,0xabcd5432,true);
  raw.set(enc.encode(version),0x30);raw.set(enc.encode('jradio-bt'),0x50);return raw;
};
const manifest={format:'dorinik-jradio-bt-profiles-1',upstream:'v1.2.7',commit:'49883e918659435bf6b8bbb27365424b82592cc7',target:'esp32',profiles:[]};
for(const [id,p] of Object.entries(PROFILES)){
  const {title,...pins}=p,version=`v1.2.7-${id}.1`,app=makeApp(version),files={};
  assert.equal(new Set(Object.values(pins)).size,6);
  appImage(app,version);
  for(const [name,x] of Object.entries(FILES)){
    const raw=name==='partition-table.bin'?table:app;
    files[name]={path:id+'/'+name,offset:x.offset,size:raw.length,sha256:await sha256(raw)};
  }
  const profile={id,pins,version,files};
  manifest.profiles.push(profile);
  assert.deepEqual(flashPlan(profile,'update').map(x=>x.address),[0x10000]);
  assert.deepEqual(flashPlan(profile,'install').map(x=>x.address),[0x1000,0x8000,0x10000]);
  await verifyFile(app,files['jradio-bt.bin'],'jradio-bt.bin',profile);
  const wrong=app.slice();wrong[150]=1;
  await assert.rejects(verifyFile(wrong,files['jradio-bt.bin'],'jradio-bt.bin',profile));
  wrong[12]=9;assert.throws(()=>classicImage(wrong));
}
assert.deepEqual(Object.keys(validateManifest(manifest)),Object.keys(PROFILES));
assert.deepEqual([PROFILES['andrew-wroom'].data,PROFILES['andrew-wroom'].bclk,PROFILES['andrew-wroom'].lrck],[32,14,15]);
const invalid=structuredClone(manifest);invalid.profiles[1].pins.uart_tx=32;
assert.throws(()=>validateManifest(invalid));
const offset=structuredClone(manifest);offset.profiles[0].files['jradio-bt.bin'].offset=0x20000;
assert.throws(()=>validateManifest(offset));
const duplicate=structuredClone(manifest);duplicate.profiles[1]=duplicate.profiles[0];
assert.throws(()=>validateManifest(duplicate));
assert.throws(()=>appImage(makeApp('v1.2.7-andrew-wroom.1'),'v1.2.7-jradio-wroom.1'));
console.log('BT profiles, archive integrity, ESP32 identification, partition layout and flash plans: OK');
