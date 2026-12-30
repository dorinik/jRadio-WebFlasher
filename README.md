# jRadio WebFlasher — ESP32-S3 / SSD1322 / SSD1309 / LCD4002

Interfață independentă în limba română pentru configurarea GPIO și programarea jRadio dintr-un browser compatibil cu Web Serial.

**Site:** https://dorinik.github.io/jRadio-WebFlasher/

## Instalare de la zero (validată pe hardware la 4 decembrie 2026)

1. Deschide site-ul în Chrome, Edge sau Vivaldi pe un computer.
2. Verifică profilul SSD1322 și GPIO. Profilul presetat este orientat spre PCB-ul particular din proiect, nu spre placa generică a autorului.
3. Activează Bluetooth și FM dacă modulele sunt montate; verifică GPIO și salvează profilul. Descarcă arhiva `firmware-ssd1322_256_64.zip` din [GitHub Actions — jRadio-SSD1322](https://github.com/dorinik/jRadio-SSD1322/actions) (depozit privat).
4. Selectează arhiva ZIP în pagină. Arhiva este citită **local** în browser, nu este urcată pe vreun server.
5. Pentru instalare completă, fă backup și confirmă explicit suprascrierea partițiilor. Pentru actualizare simplă, asigură-te că `0x20000` este slotul aplicației pornite.
6. Conectează ESP32-S3 prin USB, selectează Instalare completă, confirmă și apasă Programează ESP32-S3. Alege portul serial când browserul îl solicită.
7. După programare, repornește placa și configurează Wi-Fi. Nu este necesar scriptul separat de activare FM.

**Referință stabilă:** WebFlasher `86dde4972b2258a13f129770edf26eaab87cfda3`; firmware privat `5cfdfd14180d765d6a12172f99f79b3cda0a0696`, [compilare 47292510391](https://github.com/dorinik/jRadio-SSD1322/actions/runs/47292510391). Nu presupune că firmware-ul pentru un display este compatibil cu alt display. Actualizarea simplă nu este echivalentă cu instalarea completă.

## Bluetooth: audio prin S3 sau direct către DAC

Câmpul `BT I2S DIN` (cheia `bt_din` din board.csv) acceptă GPIO, implicit 38, sau `none`. Cu GPIO, jRadio redă prin ESP32-S3 și păstrează corecția de ton. Cu `none`, modulul jRadio-BT devine master I2S și redă direct prin GPIO22 pe magistrala comună a PCM5102; această legătură trebuie să existe fizic. Pinii UART, BCLK, LRCK și DOUT rămân obligatorii. Valoarea aleasă se salvează separat pentru fiecare profil. Pentru a schimba numai configurația, folosește aceeași arhivă stabilă și opțiunea „Actualizare aplicație + configurație hardware (păstrează datele)” dacă aplicația activă este la 0x20000; nu este necesară instalarea completă.

## Publicare prin GitHub Pages

În **Settings → Pages → Build and deployment → Source**, selectează **GitHub Actions**, dacă Pages nu este activat. Workflow-ul `.github/workflows/pages.yml` publică automat fișierele statice.

## Cod și drepturi

Acest site a fost implementat separat; nu publică sursele, credențialele sau binarele din depozitul privat. Proiectul jRadio original este realizat de [jmper-ha](https://github.com/jmper-ha/jradio). Compatibilitatea cu proiectul original nu reprezintă o afiliere oficială.

Biblioteci browser încărcate la utilizare:
- [JSZip](https://stuk.github.io/jszip/) pentru citirea arhivei locale;
- [tasmota-webserial-esptool](https://www.npmjs.com/package/tasmota-webserial-esptool) pentru interfața serială ESP32.

Secțiunea 03 verifică automat la încărcare și la cerere ultimele versiuni ale autorului: jRadio prin GitHub Releases (ultima versiune stabilă), jRadio-BT prin `main/version.h` (versiunea declarată de firmware). Compară cu baza integrată jRadio v1.19.0 (toate cele trei display-uri) și modulul Bluetooth testat v1.2.7; numai o versiune mai nouă este marcată cu roșu. Eșecurile verificărilor sunt raportate separat. Nu efectuează actualizări automate.


## LCD4002 / 3602 (software stabil v1.19.0)

[Descarcă firmware-ul stabil LCD4002/3602](https://github.com/dorinik/jRadio-SSD1322/releases/tag/lcd4002_v1.19.0-stable). Arhiva conține exact binarele v1.19.0-alpha.1 validate pe hardware, inclusiv recunoașterea melodiei, fără recompilare. Alimentarea nominală de 5 V prin convertorul bidirecțional BSS138 rămâne de validat; testarea actuală a fost la 3,3 V.
Alege LCD4002/3602 și lățimea vizibilă 36 ori 40 de caractere pe rând. Același firmware LCD, începând cu alpha.4, citește cheia `lcd_visible_cols` din board.csv (36 dacă lipsește). Profilul implicit este cel de test cu SDA GPIO11, SCL GPIO12 pe I²C1, PCF8574 0x27; I²C0 rămâne dedicat celorlalte dispozitive. Profilurile grafice rămân independente în browser. Folosește instalarea completă la trecerea de la alt display, după backup; modificarea lățimii necesită scrierea partiției board. Nu alimenta intrările ESP32 la 5 V.


## LCD1602 16×2 stable

[Descarcă firmware-ul stabil LCD1602](https://github.com/dorinik/jRadio-SSD1322/releases/tag/lcd1602_v1.19.0-stable). Arhiva este identică cu alpha.1 validat: instalare completă, toate sursele și derularea textului.

Profil separat `lcd1602_16_2`, lățime fixă 16, PCF8574T I²C1 GPIO11/12, 0x27. Folosește numai firmware-ul dedicat LCD1602 (nu arhiva 36/40). Alimentarea la 5 V necesită convertor I²C bidirecțional către ESP32.

## WebFlasher separat pentru modulul ESP32-BT

[Programare ESP32-BT](https://dorinik.github.io/jRadio-WebFlasher/bt/) acceptă pachetul local verificat de profiluri v1.2.7: jRadio WROOM (DATA22/BCK26/LRCK25), Andrew-Jar WROOM (DATA32/BCK14/LRCK15), jRadio WROVER (UART32/33, I²S original). GPIO23 rămâne pentru audio prin S3. Nu se folosește profilul Andrew pe WROVER. Actualizare aplicație la 0x10000 sau instalare completă; se verifică tipul ESP32 Classic și tabela de partiții la actualizare. Firmware-ul rămâne în repository-ul privat.
