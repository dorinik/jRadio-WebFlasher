# jRadio WebFlasher — ESP32-S3 / SSD1322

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

## Publicare prin GitHub Pages

În **Settings → Pages → Build and deployment → Source**, selectează **GitHub Actions**, dacă Pages nu este activat. Workflow-ul `.github/workflows/pages.yml` publică automat fișierele statice.

## Cod și drepturi

Acest site a fost implementat separat; nu publică sursele, credențialele sau binarele din depozitul privat. Proiectul jRadio original este realizat de [jmper-ha](https://github.com/jmper-ha/jradio). Compatibilitatea cu proiectul original nu reprezintă o afiliere oficială.

Biblioteci browser încărcate la utilizare:
- [JSZip](https://stuk.github.io/jszip/) pentru citirea arhivei locale;
- [tasmota-webserial-esptool](https://www.npmjs.com/package/tasmota-webserial-esptool) pentru interfața serială ESP32.

Site-ul verifică versiunile publicate de autor folosind API-ul public GitHub. Nu efectuează actualizări automate.
