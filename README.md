# jRadio WebFlasher — ESP32-S3 / SSD1322

Interfață independentă în limba română pentru configurarea GPIO și programarea jRadio dintr-un browser compatibil cu Web Serial.

**Site:** https://dorinik.github.io/jRadio-WebFlasher/

## Cum se testează

1. Deschide site-ul în Chrome, Edge sau Vivaldi pe un computer.
2. Verifică profilul SSD1322 și GPIO. Profilul presetat este orientat spre PCB-ul particular din proiect, nu spre placa generică a autorului.
3. Descarcă arhiva firmware din [GitHub Actions — jRadio-SSD1322](https://github.com/dorinik/jRadio-SSD1322/actions) (depozit privat).
4. Selectează arhiva ZIP în pagină. Arhiva este citită **local** în browser, nu este urcată pe vreun server.
5. Pentru instalare completă, fă backup și confirmă explicit suprascrierea partițiilor. Pentru actualizare simplă, asigură-te că `0x20000` este slotul aplicației pornite.
6. Conectează ESP32-S3 prin USB și selectează portul când browserul îl solicită.

**Atenție:** Programarea de pe site nu a fost validată încă pe hardware. Testează întâi vizual configurarea și recunoașterea arhivei, fără a apăsa butonul de programare. Nu presupune că firmware-ul pentru un display este compatibil cu alt display.

## Publicare prin GitHub Pages

În **Settings → Pages → Build and deployment → Source**, selectează **GitHub Actions**, dacă Pages nu este activat. Workflow-ul `.github/workflows/pages.yml` publică automat fișierele statice.

## Cod și drepturi

Acest site a fost implementat separat; nu publică sursele, credențialele sau binarele din depozitul privat. Proiectul jRadio original este realizat de [jmper-ha](https://github.com/jmper-ha/jradio). Compatibilitatea cu proiectul original nu reprezintă o afiliere oficială.

Biblioteci browser încărcate la utilizare:
- [JSZip](https://stuk.github.io/jszip/) pentru citirea arhivei locale;
- [tasmota-webserial-esptool](https://www.npmjs.com/package/tasmota-webserial-esptool) pentru interfața serială ESP32.

Site-ul verifică versiunile publicate de autor folosind API-ul public GitHub. Nu efectuează actualizări automate.
