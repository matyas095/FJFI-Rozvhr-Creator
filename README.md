# FJFI-Rozvrh-Creator

Nástroj pro snadnou tvorbu, úpravu a export vlastních rozvrhů. Aplikace umožňuje manuální zadávání hodin, okamžitou vizualizaci a export výsledku do obrazových formátů (`.png`, `.svg`) nebo uložení a opětovné načtení rozvrhu pomocí formátu `.json`.

##  Hlavní vlastnosti

* **Manuální zadávání hodin:** Jednoduché vkládání a správa jednotlivých položek rozvrhu.
* **Export do obrázku:** Možnost vygenerovat a uložit hotový rozvrh ve formátu `.png` nebo `.svg`.
* **Ukládání a načítání dat:** Uložení rozvrhu do `.json` souboru pro budoucí úpravy a jeho opětovné nahrání do aplikace.
* **Multiplatformní podpora:** Nativní desktopová aplikace pro Windows, Linux a macOS.

##  Použité technologie

* [Tauri](https://tauri.app/) (Rust backend)
* Vite
* HTML5 / CSS3 / JavaScript

##  Instalace a stažení

Hotové instalační balíčky pro váš operační systém naleznete v sekci [Releases](../../releases):

* **Windows:** `.exe`, `.msi`
* **Linux:** `.AppImage` (případně další balíčky)
* **macOS:** Instalační balíčky pro Mac

##  Licence

Tento projekt je šířen pod licencí [MIT](LICENSE).
## Spolupráce s Discord botem

- `/rozvrh export id:<ID>` pošle tvůj rozvrh jako `.json` – otevři ho tlačítkem **Vyber .json**.
- Z aplikace stáhni **JSON** a nahraj ho příkazem `/rozvrh upload`.
- Platné hodnoty: den `monday`–`friday`, čas 8–20 (začátek před koncem).

## Vydání nové verze

```bash
scripts/release.sh 0.2.0 --dry-run   # zkouška, nic se nezapíše
scripts/release.sh 0.2.0 --bump      # zapíše verzi do package.json/tauri.conf.json/Cargo.toml, commit, tag, push
scripts/release.sh 0.2.0 --sign      # po sestavení podepíše vydání GPG (SHA256SUMS.asc)
```

Windows: `scripts\release.cmd` nebo `scripts\release.ps1`. GitHub Actions (`.github/workflows/release.yml`) sestaví aplikace po pushi tagu `v*.*.*`.
