import {PROFILES,validateManifest,verifyFile,flashPlan,classicChip,partitionTable,bytesOf,sha256} from './core.mjs';
const $=id=>document.getElementById(id);
let loaded=null,busy=false,loadId=0;
const serialAvailable=!!navigator.serial;
const log=text=>{$('log').textContent+=String(text)+'\n';$('log').scrollTop=$('log').scrollHeight;};
const status=text=>$('status').textContent=text;
function refresh(){
  const p=PROFILES[$('profile-select').value];
  $('pins').replaceChildren(...[['DATA (DAC DIN)',p.data],['BCK',p.bclk],['LRCK / WS',p.lrck],['DOUT către S3',p.to_host],['UART TX',p.uart_tx],['UART RX',p.uart_rx]].map(([label,pin])=>{
    const d=document.createElement('div');d.className='version-card';const l=document.createElement('span');l.className='version-label';l.textContent=label;const n=document.createElement('strong');n.textContent='GPIO'+pin;d.append(l,n);return d;
  }));
  $('profile-note').textContent=$('profile-select').value==='andrew-wroom'?'Cablaj Andrew-Jar: DATA 32, BCK 14, LRCK 15. UART jRadio rămâne 17/16.':'Magistrala I²S originală jRadio: DATA 22, BCK 26, LRCK 25.';
  const full=$('mode').value==='install';
  $('install-confirm').hidden=!full;
  $('flash').disabled=busy||!serialAvailable||!loaded||!loaded.profiles[$('profile-select').value]||(full&&!$('confirm').checked);
  $('backup').disabled=busy||!serialAvailable;
  for(const id of ['profile-select','mode','zip','confirm'])$(id).disabled=busy;
}
for(const id of ['profile-select','mode','confirm'])$(id).addEventListener('change',()=>{if(id==='mode')$('confirm').checked=false;refresh();});
$('zip').addEventListener('change',async()=>{
  const token=++loadId,file=$('zip').files[0];loaded=null;refresh();
  if(!file){$('archive-status').textContent='Nicio arhivă selectată.';return;}
  $('archive-status').textContent='Se verifică arhiva…';
  try{
    if(file.size>15*1024*1024)throw Error('Arhivă prea mare');
    const {default:JSZip}=await import('https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm');
    const zip=await JSZip.loadAsync(file);
    const m=zip.file('manifest.json');if(!m)throw Error('Lipsește manifest.json');
    const profiles=validateManifest(JSON.parse(await m.async('string')));
    const binaries={};
    for(const p of Object.values(profiles)){
      binaries[p.id]={};
      for(const [name,meta] of Object.entries(p.files)){
        if(!Object.hasOwn({ 'bootloader.bin':1,'partition-table.bin':1,'jradio-bt.bin':1},name))continue;
        const entry=zip.file(meta.path);if(!entry)throw Error('Lipsește '+meta.path);
        binaries[p.id][name]=await verifyFile(await entry.async('uint8array'),meta,name,p);
      }
    }
    if(token!==loadId)return;
    loaded={profiles,binaries};
    $('archive-status').textContent='Arhivă verificată: 3 profiluri v1.2.7, SHA256 și tabela de partiții OK.';
  }catch(e){if(token===loadId)$('archive-status').textContent='Arhivă respinsă: '+(e.message||e);}
  if(token===loadId)refresh();
});
async function withPort(action){
  busy=true;refresh();$('log').textContent='';$('progress').hidden=false;$('progress').value=0;
  let port,loader,connected=false;
  try{
    status('Alege portul serial ESP32-BT…');
    port=await navigator.serial.requestPort();
    const {ESPLoader}=await import('https://cdn.jsdelivr.net/npm/tasmota-webserial-esptool@7.3.10/+esm');
    await port.open({baudRate:115200});loader=new ESPLoader(port,{log,error:log,debug:()=>{}});
    await loader.initialize();connected=true;
    const chip=loader.chipName||'';log('Chip: '+chip);
    if(!classicChip(chip))throw Error('Nu este ESP32 Classic: '+chip+'. Nu s-a scris nimic.');
    const stub=await loader.runStub();await stub.setBaudrate(460800);
    await action(stub);
    $('progress').value=100;
    await loader.hardReset(false);connected=false;
  }catch(e){log('ERROR: '+String(e));status('Operație nefinalizată: '+(e.message||e));}
  finally{
    if(loader&&connected){try{await loader.hardReset(false)}catch(e){log('Reset: '+String(e))}}
    if(loader){try{await loader.disconnect()}catch(e){log('Disconnect: '+String(e))}}
    if(port&&port.readable){try{await port.close()}catch(e){log('Close: '+String(e))}}
    busy=false;refresh();
  }
}
$('backup').addEventListener('click',async()=>{
  if(busy||!serialAvailable)return;
  await withPort(async stub=>{
    status('Citire backup 4 MB. Așteaptă…');
    const raw=bytesOf(await stub.readFlash(0,0x400000));if(raw.length!==0x400000)throw Error('Backup incomplet');
    const link=document.createElement('a');const url=URL.createObjectURL(new Blob([raw],{type:'application/octet-stream'}));
    link.href=url;link.download='esp32-bt-backup-'+new Date().toISOString().replaceAll(':','-')+'.bin';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
    log('Backup 4 MB: SHA256 '+await sha256(raw));status('Backup salvat local. Poate conține împerecheri și configurații; păstrează-l privat.');
  });
});
$('flash').addEventListener('click',async()=>{
  if(busy||!loaded||!serialAvailable)return;
  const id=$('profile-select').value,mode=$('mode').value,p=loaded.profiles[id],data=loaded.binaries[id];
  if(mode==='install'&&!$('confirm').checked)return;
  const plan=flashPlan(p,mode);
  if(!confirm('ESP32-BT: '+PROFILES[id].title+'\n'+(mode==='install'?'Instalare completă; configurația anterioară poate deveni incompatibilă.':'Actualizare numai aplicație la 0x10000.')+'\nContinui?'))return;
  await withPort(async stub=>{
    if(mode==='update'){
      partitionTable(await stub.readFlash(0x8000,0x1000));log('Tabela de partiții BT verificată.');
    }
    const total=plan.reduce((sum,f)=>sum+data[f.name].length,0);let done=0;
    for(const f of plan){
      const b=data[f.name];status('Programare '+f.name);log('0x'+f.address.toString(16)+' · '+f.name+' · '+b.length+' bytes');
      for(let offset=0;offset<b.length;offset+=0x10000){
        const part=b.subarray(offset,Math.min(offset+0x10000,b.length));
        await stub.flashData(part.buffer.slice(part.byteOffset,part.byteOffset+part.byteLength),n=>{$('progress').value=Math.round((done+offset+Math.min(n,part.length))*100/total);},f.address+offset,true);
      }
      done+=b.length;
      const actual=bytesOf(await stub.readFlash(f.address,b.length));
      if(actual.length!==b.length||await sha256(actual)!==f.meta.sha256)throw Error('Verificarea prin citire a eșuat: '+f.name);
      log(f.name+' programat.');
    }
    status('Programare finalizată. Verifică logul ESP32-BT și testează audio.');
  });
});
if(!serialAvailable)status('Web Serial indisponibil. Deschide pagina HTTPS în Chrome, Edge sau Vivaldi.');
refresh();
