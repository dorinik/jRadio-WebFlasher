/* Independent browser flasher for ESP32-S3. Nothing leaves the browser:
   firmware archives are selected locally and written only to a chosen serial port.
   Compatible with the jRadio board.csv / JRBD v1 partition format. */
const $ = id => document.getElementById(id);
const baseVersion = '1.15.0';
const defaultCsv = String.raw`# key,value
board_format,1
board_name,jRadio-SSD1322
module,esp32s3_n16r8
display,ssd1322_256_64
spi2_sclk,12
spi2_mosi,11
spi3_sclk,41
spi3_mosi,40
spi3_miso,42
i2s0_bclk,5
i2s0_lrck,6
i2s0_dout,4
i2s0_din,2
i2s0_mclk,none
uart1_tx,17
uart1_rx,18
i2c0_sda,8
i2c0_scl,3
tft_spi,2
tft_cs,10
tft_dc,9
tft_reset,rst
tft_backlight,none
encoder_right,15
encoder_left,7
encoder_button,16
encoder_pullups,1
encoder_buttons,0
button_sleep,none
button_quick_menu,none
button_prev,none
button_next,none
buttons_pullups,1
preset_keys_enabled,0
preset_keys_address,0x20
ir_receiver,1
dac,pcm5102
dac_i2s,0
dac_mute,none
spdif_out,13
dac_i2c,0
dac_address,0x10
dac_gain,13
amp_enable,none
amp_on_level,1
peripheral_power,none
peripheral_power_on_level,1
usb_dp,20
usb_dm,19
sd_spi,3
sd_cs,39
bluetooth,jradio_bt
bt_uart,1
bt_i2s,0
bt_din,38
fm_tuner,rda5807
fm_i2c,0
fm_i2s,0
adc,none
adc_i2s,0
rtc,none
rtc_i2c,0
touch,none
touch_i2c,0
touch_int,none
yandex_music,1
dlna,1
`;
const defaultProfile = display => display === 'ssd1309_128_64' ? defaultCsv.replace('jRadio-SSD1322','jRadio-SSD1309').replace('display,ssd1322_256_64','display,ssd1309_128_64') : defaultCsv;
const profileKey = display => 'jradio.flasher.profile.'+display;
const pinFields = [
 ['spi2_sclk','Display SCLK'],['spi2_mosi','Display MOSI'],['tft_cs','Display CS'],['tft_dc','Display DC'],
 ['tft_reset','Display RST'],['tft_backlight','Backlight'],['i2s0_bclk','I2S BCLK'],['i2s0_lrck','I2S LRCK'],
 ['i2s0_dout','I2S DOUT'],['i2s0_din','I2S DIN'],['uart1_tx','BT UART TX'],['uart1_rx','BT UART RX'],
 ['bt_din','BT I2S DIN'],['encoder_right','Encoder A'],['encoder_left','Encoder B'],['encoder_button','Encoder push'],
 ['i2c0_sda','I²C SDA'],['i2c0_scl','I²C SCL'],['spi3_sclk','SD SCLK'],['spi3_mosi','SD MOSI'],
 ['spi3_miso','SD MISO'],['sd_cs','SD CS'],['ir_receiver','IR'],['spdif_out','S/PDIF'],
 ['button_sleep','Sleep'],['button_quick_menu','Quick_menu'],['button_prev','Prev'],['button_next','Next']
];
const pinGroups = {
  'pins-buttons': ['button_sleep','button_quick_menu','button_prev','button_next'],
  'pins-i2s': ['i2s0_bclk','i2s0_lrck','i2s0_dout'],
  'pins-bt': ['uart1_tx','uart1_rx','bt_din'],
  'pins-fm': ['i2c0_sda','i2c0_scl','i2s0_din']
};
let loaded = null;
const status = (id, message) => { $(id).textContent = message; };
function parseCsv(src) {
  const values = {};
  for (const raw of src.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const pos = line.indexOf(',');
    if (pos < 1) throw Error('Format board.csv invalid: ' + line);
    const key = line.slice(0,pos).trim(), value = line.slice(pos+1).trim();
    if (!/^[a-z0-9_]+$/.test(key) || !value && key !== 'board_name') throw Error('Câmp invalid: ' + key);
    if (Object.hasOwn(values,key)) throw Error('Cheie duplicată: ' + key);
    values[key] = value;
  }
  return values;
}
function replaceField(src,key,value) {
  const lines=src.replace(/\r/g,'').split('\n');
  const idx=lines.findIndex(row=>row.startsWith(key+','));
  const line=key+','+String(value).replace(/[\r\n,]/g,'');
  if(idx>=0) lines[idx]=line; else lines.push(line);
  return lines.join('\n').replace(/\n*$/,'\n');
}
function render() {
  const v=parseCsv($('csv').value);
  $('display').value = v.display || 'ssd1322_256_64';
  $('boardname').value = v.board_name || '';
  $('enable-bt').checked=v.bluetooth==='jradio_bt';
  $('enable-fm').checked=v.fm_tuner==='rda5807';
  $('enable-preset').checked=v.preset_keys_enabled==='1';
  $('preset-address').value=v.preset_keys_address||'0x20';
  $('preset-address').disabled=!$('enable-preset').checked;
  for(const id of ['pins',...Object.keys(pinGroups)]) $(id).replaceChildren();
  for(const [key,label] of pinFields) {
    const area=$(Object.keys(pinGroups).find(id=>pinGroups[id].includes(key))||'pins');
    const box=document.createElement('label');
    box.textContent=label;
    const input=document.createElement('input');
    if(key.startsWith('button_')) {
      input.placeholder='Inactive';
    }
    input.type='text';input.value=v[key]??'none';input.dataset.key=key;
    input.addEventListener('change',()=>{
      $('csv').value=replaceField($('csv').value,key,input.value.trim());
      try { save(); validate(); } catch(e) { status('hardware-status',e.message); }
    });
    box.append(input);area.append(box);
  }
  validate();
}
function validate() {
  try {
    const v=parseCsv($('csv').value);
    if(v.board_format!=='1') throw Error('board_format trebuie să fie 1');
    if(!v.display || !v.module) throw Error('Lipsesc display / module');
    if(v.spi2_sclk!=='12'||v.spi2_mosi!=='11') throw Error('SPI2 trebuie să folosească SCLK=12 și MOSI=11.');
    if(v.usb_dp!=='20'||v.usb_dm!=='19') throw Error('Pinii USB nativi sunt fixați la 20 și 19.');
    const forbidden=new Set([19,20,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,43,44]);
    const used=new Map();
    for(const [key] of pinFields) {
      const value=v[key]; if(!value||value==='none'||value==='rst') continue;
      const n=Number(value);
      if(!Number.isInteger(n)||n<0||n>48||forbidden.has(n)) throw Error(key+': GPIO invalid sau rezervat: '+value);
      if(key.startsWith('button_') && n===46) throw Error(key+': GPIO46 rezervat pentru acest profil');
      if(used.has(n)) throw Error('Conflict GPIO'+n+': '+used.get(n)+' / '+key);
      used.set(n,key);
    }
    const requirePins=(keys)=>{for(const key of keys) if(!v[key]||!/^\d+$/.test(v[key])) throw Error('GPIO necesar: '+key);};
    if(v.bluetooth==='jradio_bt') {
      if(v.bt_uart!=='1'||v.bt_i2s!=='0') throw Error('Profilul Bluetooth folosește UART 1 și I2S 0.');
      requirePins([...pinGroups['pins-bt'],...pinGroups['pins-i2s']]);
    }
    if(v.fm_tuner==='rda5807') {
      if(v.fm_i2c!=='0'||!['0','none'].includes(v.fm_i2s)) throw Error('FM: I²C 0; I2S 0 sau none.');
      requirePins(['i2c0_sda','i2c0_scl']);
      if(v.fm_i2s==='0') requirePins(['i2s0_din','i2s0_bclk','i2s0_lrck']);
    }
    if(v.preset_keys_enabled && !['0','1'].includes(v.preset_keys_enabled)) throw Error('PCF8574: activare invalidă');
    if(v.preset_keys_address && !/^0x2[0-7]$/.test(v.preset_keys_address)) throw Error('PCF8574: adresă invalidă');
    if(v.preset_keys_enabled==='1') requirePins(['i2c0_sda','i2c0_scl']);
    const warning = v.display!=='ssd1322_256_64' ? 'Alt display: verifică absolut toate conexiunile înainte de instalare.' : '';
    status('hardware-status','Profil verificat. '+warning);
    return true;
  } catch(e) {
    status('hardware-status','Eroare configurare: '+e.message);
    return false;
  }
}
function save() {
  if(!validate()) return;
  localStorage.setItem('jradio.flasher.csv', $('csv').value);
  localStorage.setItem(profileKey(parseCsv($('csv').value).display), $('csv').value);
  status('hardware-status','Profil salvat în acest browser.');
}
function download(name,data,type) {
  const u=URL.createObjectURL(new Blob([data],{type}));
  const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
$('enable-preset').addEventListener('change',()=>{
  $('csv').value=replaceField($('csv').value,'preset_keys_enabled',$('enable-preset').checked?'1':'0');
  if(!parseCsv($('csv').value).preset_keys_address) $('csv').value=replaceField($('csv').value,'preset_keys_address','0x20');
  render();save();updateFlashButton();
});
$('preset-address').addEventListener('change',()=>{
  $('csv').value=replaceField($('csv').value,'preset_keys_address',$('preset-address').value);save();updateFlashButton();
});
$('csv').value=localStorage.getItem('jradio.flasher.csv')||defaultCsv;
try{render()}catch(e){$('csv').value=defaultCsv;render()}
for(const [id,enabled,disabled,defaults] of [
  ['enable-bt',{bluetooth:'jradio_bt',bt_uart:'1',bt_i2s:'0'},{bluetooth:'none'},{uart1_tx:'17',uart1_rx:'18',bt_din:'38'}],
  ['enable-fm',{fm_tuner:'rda5807',fm_i2c:'0',fm_i2s:'0'},{fm_tuner:'none',fm_i2s:'none'},{i2c0_sda:'8',i2c0_scl:'3',i2s0_din:'2'}]
]) $(id).addEventListener('change',()=>{
  let src=$('csv').value;
  const v=parseCsv(src);
  for(const [key,value] of Object.entries($(id).checked?enabled:disabled)) src=replaceField(src,key,value);
  if($(id).checked) for(const [key,value] of Object.entries(defaults)) if(!v[key]||v[key]==='none') src=replaceField(src,key,value);
  $('csv').value=src;render();save();updateFlashButton();
});
$('display').addEventListener('change',()=>{
  const previous=parseCsv($('csv').value).display;
  const next=$('display').value;
  localStorage.setItem(profileKey(previous),$('csv').value);
  let src=localStorage.getItem(profileKey(next)) || (['ssd1322_256_64','ssd1309_128_64'].includes(next) ? defaultProfile(next) : replaceField($('csv').value,'display',next));
  $('csv').value=src;save();render();updateFlashButton();
});
$('boardname').addEventListener('change',()=>{
  $('csv').value=replaceField($('csv').value,'board_name',$('boardname').value);save();render();
});
$('csv').addEventListener('change',()=>{try{render();save()}catch(e){status('hardware-status',e.message)}});
$('save').addEventListener('click',save);
$('download').addEventListener('click',()=>{if(validate())download('board.csv',$('csv').value,'text/csv')});
$('restore').addEventListener('click',()=>{if(confirm('Înlocuiești profilul editat cu profilul implicit al display-ului?')){$('csv').value=defaultProfile($('display').value);render();save();updateFlashButton()}});
$('importcsv').addEventListener('change',async e=>{
  const f=e.target.files[0];if(!f)return;
  try {const s=await f.text();parseCsv(s);$('csv').value=s;render();save()}
  catch(error){status('hardware-status','Import nereușit: '+error.message)}
});
const isSerial=!!navigator.serial && !/Firefox\//.test(navigator.userAgent);
status('serial-status',isSerial?'Web Serial disponibil':'Deschide pagina în Chrome/Edge/Vivaldi cu Web Serial.');
$('mode').addEventListener('change',()=>{
  $('install-warning').hidden=$('mode').value!=='install';
  updateFlashButton();
});
$('agree').addEventListener('change',updateFlashButton);
function updateFlashButton() {
  const match=!!loaded && (!loaded.display || loaded.display===parseCsv($('csv').value).display);
  $('flash-btn').disabled=!isSerial||!match||!validate()||($('mode').value==='install'&&!$('agree').checked);
}
const archiveFile=(zip,name)=>zip.file(name)||Object.values(zip.files).find(e=>!e.dir&&e.name.endsWith('/'+name));
function csvFromBoard(data) {
  if(data.length<16||String.fromCharCode(...data.slice(0,4))!=='JRBD') throw Error('board.bin nu este un JRBD valid');
  const dv=new DataView(data.buffer,data.byteOffset,data.byteLength);
  const length=dv.getUint32(8,true);
  if(length>4096-16||data.length<16+length) throw Error('board.bin are lungime invalidă');
  return new TextDecoder().decode(data.slice(16,16+length));
}
$('firmware').addEventListener('change',async()=>{
  loaded=null;updateFlashButton();
  const file=$('firmware').files[0];if(!file)return;
  status('fw-info','Analizez arhiva…');
  try {
    const {default:JSZip}=await import('https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm');
    const zip=await JSZip.loadAsync(file);
    const app=archiveFile(zip,'jradio.bin'),board=archiveFile(zip,'board.bin');
    if(!app) throw Error('Arhiva nu conține jradio.bin.');
    let bakedDisplay=null;
    if(board) bakedDisplay=parseCsv(csvFromBoard(await board.async('uint8array'))).display;
    const expected=$('display').value;
    if(bakedDisplay && bakedDisplay!==expected)
      throw Error('Firmware compilat pentru '+bakedDisplay+', dar ai selectat '+expected+'. Nu programa cu profil incompatibil.');
    loaded={zip,name:file.name,display:bakedDisplay};
    status('fw-info','Arhivă pregătită: '+file.name+' · display firmware: '+(bakedDisplay||'necunoscut')+'.');
  } catch(e) {status('fw-info','Eroare: '+e.message)}
  updateFlashButton();
});
function crc32(buf) {
  let crc=0xffffffff;
  for(const byte of buf) {
    crc^=byte;
    for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return (crc^0xffffffff)>>>0;
}
function boardImage(csv) {
  const bytes=new TextEncoder().encode(csv);
  if(bytes.length>4080) throw Error('board.csv depășește 4080 octeți.');
  const result=new Uint8Array(16+bytes.length);
  result.set([74,82,66,68,1,0,0,0]);
  const v=new DataView(result.buffer);
  v.setUint32(8,bytes.length,true);v.setUint32(12,crc32(bytes),true);
  result.set(bytes,16);return result;
}
const addLog=line=>{$('log').textContent+=line+'\n';};
async function selectedBin(name) {
  const file=archiveFile(loaded.zip,name);
  if(!file) throw Error('Lipsește '+name+' din ZIP.');
  return await file.async('uint8array');
}
$('flash-btn').addEventListener('click',async()=>{
  if(!loaded||!validate()||!isSerial||
     (loaded.display && loaded.display!==parseCsv($('csv').value).display)||
     ($('mode').value==='install'&&!$('agree').checked))return;
  const full=$('mode').value==='install';
  const withBoard=full||$('mode').value==='update-board';
  if(!confirm(full
    ? 'Instalarea completă suprascrie partițiile și configurația! Continui?'
    : withBoard ? 'Scriere jradio.bin și profil hardware board.csv. NVS și LittleFS rămân intacte. Continui?' : 'Scriere jradio.bin la 0x20000. Asigură-te că acesta este slotul activ al dispozitivului. Continui?'))return;
  const btn=$('flash-btn');btn.disabled=true;
  const progress=$('progress');progress.hidden=false;progress.value=0;
  $('log').textContent='';
  let port=null, loader=null, connected=false;
  try {
    // Web Serial requires transient user activation: request before any async preparation.
    status('flash-status','Selectează portul serial al ESP32-S3…');
    port=await navigator.serial.requestPort();
    const files=[{name:'jradio.bin',address:0x20000,data:await selectedBin('jradio.bin')}];
    if(full) {
      files.unshift(
        {name:'bootloader.bin',address:0x0,data:await selectedBin('bootloader.bin')},
        {name:'partition-table.bin',address:0x8000,data:await selectedBin('partition-table.bin')},
        {name:'ota_data_initial.bin',address:0xf000,data:await selectedBin('ota_data_initial.bin')},
        {name:'board.csv (JRBD)',address:0x12000,data:boardImage($('csv').value)});
      files.push({name:'littlefs.bin',address:0x820000,data:await selectedBin('littlefs.bin')});
    }
    if(withBoard&&!full) files.push({name:'board.csv (JRBD)',address:0x12000,data:boardImage($('csv').value)});
    const total=files.reduce((sum,f)=>sum+f.data.length,0);
    const {ESPLoader}=await import('https://cdn.jsdelivr.net/npm/tasmota-webserial-esptool@7.3.10/+esm');
    await port.open({baudRate:115200});
    loader=new ESPLoader(port,{log:addLog,error:addLog,debug:()=>{}});
    status('flash-status','Conectare ESP32-S3…');
    await loader.initialize();
    connected=true;
    const chip=loader.chipName||'';
    addLog('Chip: '+chip);
    if(!/ESP32-S3/i.test(chip))throw Error('Dispozitivul nu este ESP32-S3: '+chip);
    const stub=await loader.runStub();
    await stub.setBaudrate(460800);
    if(!full) {
      const raw=await stub.readFlash(0x8000,0x1000);
      const table=raw instanceof Uint8Array?raw:new Uint8Array(raw);
      const dv=new DataView(table.buffer,table.byteOffset,table.byteLength);
      const entries=new Map();
      for(let p=0;p+32<=table.length;p+=32){
        if(dv.getUint16(p,true)!==0x50aa)break;
        const name=new TextDecoder().decode(table.subarray(p+12,p+28)).split('\0')[0];
        entries.set(name,[dv.getUint32(p+4,true),dv.getUint32(p+8,true)]);
      }
      for(const [name,address,size] of [['board',0x12000,0x1000],['otadata',0xf000,0x2000],['ota_0',0x20000,0x400000],['ota_1',0x420000,0x400000],['littlefs',0x820000,0x7e0000]]){
        const e=entries.get(name);
        if(!e||e[0]!==address||e[1]!==size)throw Error('Tabela de partiții incompatibilă: '+name+'. Nu s-a scris nimic.');
      }
      if(files[0].data.length>0x400000)throw Error('Aplicația depășește partiția OTA.');
      addLog('Tabela de partiții verificată.');
    }
    let completed=0;
    for(const file of files) {
      addLog('0x'+file.address.toString(16)+' · '+file.name+' · '+file.data.length+' bytes');
      status('flash-status','Programare: '+file.name);
      const chunk=0x10000;
      for(let offset=0;offset<file.data.length;offset+=chunk) {
        const part=file.data.subarray(offset,Math.min(offset+chunk,file.data.length));
        const exact=part.buffer.slice(part.byteOffset,part.byteOffset+part.byteLength);
        await stub.flashData(exact,written=>{
          progress.value=Math.round(100*(completed+offset+Math.min(written,part.byteLength))/total);
        },file.address+offset,true);
      }
      if(file.address===0x12000) {
        const raw=await stub.readFlash(0x12000,0x1000);
        const actual=raw instanceof Uint8Array?raw:new Uint8Array(raw);
        if(file.data.some((byte,i)=>actual[i]!==byte))throw Error('Verificarea board.bin a eșuat.');
        addLog('Profil hardware verificat: '+parseCsv(csvFromBoard(actual)).display);
      }
      completed+=file.data.length;
    }
    progress.value=100;
    await loader.hardReset(false);connected=false;
    status('flash-status','Programare finalizată. Verifică pornirea radioului.');
  } catch(e) {
    addLog('ERROR: '+String(e));
    status('flash-status','Programare nefinalizată: '+(e.message||e)+'. Vezi jurnalul.');
  } finally {
    if(loader&&connected){try{await loader.hardReset(false)}catch(e){addLog('Reset: '+String(e))}}
    if(loader){try{await loader.disconnect()}catch(e){addLog('Disconnect: '+String(e))}}
    if(port&&port.readable){try{await port.close()}catch(e){addLog('Close: '+String(e))}}
    updateFlashButton();
  }
});
$('check').addEventListener('click',async()=>{
  const b=$('check');b.disabled=true;status('version-status','Verific ultima versiune stabilă a autorului…');
  try {
    const res=await fetch('https://api.github.com/repos/jmper-ha/jradio/releases/latest',
      {cache:'no-store',headers:{Accept:'application/vnd.github+json'}});
    if(!res.ok)throw Error('GitHub API HTTP '+res.status);
    const v=(await res.json()).tag_name;
    const parse=s=>{const m=/^v?(\d+)\.(\d+)\.(\d+)$/.exec(s);return m?m.slice(1).map(Number):null;};
    const latest=parse(v),base=parse(baseVersion);
    if(!latest)throw Error('Versiune necunoscută: '+v);
    const newer=latest.some((n,i)=>n!==base[i]&&latest.slice(0,i).every((x,k)=>x===base[k])&&n>base[i]);
    status('version-status','Baza fork: v'+baseVersion+' · Ultima versiune stabilă: '+v+
      (newer?' · Este disponibilă o versiune nouă; integrarea SSD1322 trebuie adaptată înainte de instalare.':' · Nu există versiune stabilă mai nouă.'));
  }catch(e){status('version-status','Nu am putut verifica GitHub: '+e.message);}
  finally{b.disabled=false}
});
