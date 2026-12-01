# HeavyLight – Projekt-Briefing für Claude Code

Dieses Dokument fasst alles zusammen, was Markus und Claude bisher (Cowork-Chat, Okt./Nov. 2026) erarbeitet haben.
Kommunikation mit Markus: **Deutsch**, technisch auf Augenhöhe, knapp. Markus hat starken Software-/Hardware-Hintergrund
und legt Wert auf **moderne, gut durchdachte UX** (QLC+ 5 hat ihn wegen schlechter Bedienung massiv frustriert).

Übersichtsdokument (Konzept, Budget, Diagramme, Schaltplan): https://claude.ai/artifact/TgH6C8Vo2zMV3mXotZT2dB

---

## 1. Ziel des Gesamtprojekts

Eigene, möglichst günstige Lichtshow für Markus' Band:
- **Reaper** läuft live auf der Bühne mit Backing-Tracks und Click und ist der **Master-Clock**.
- Lichtcues sind **MIDI-Noten** auf eigenen Spuren im jeweiligen Song-Projekt.
- Eine Bridge-Software setzt MIDI in **Art-Net** um, das per **WLAN (Unicast)** an DIY-Fixtures geht.
- Budget gesamt: **1.000 €** (aktuelle Schätzung ca. 784 €).

Signalkette:
```
Reaper ──MIDI (macOS IAC-Bus)──► Bridge-Software ──Art-Net/UDP 6454──► TP-Link-Router ──WLAN──► 13× ESP32/WLED-Beams
                                                                                         └──► 1× ESP32 DMX-Node ──DMX/XLR──► 2× Stairville LED-Bar + 1× Strobe
```

## 2. Aufgabe für diesen Claude-Code-Prozess: eigene Bridge-Software

Bisher dient **QLC+ 4** als Bridge (siehe Abschnitt 6 zu den Problemen). Markus möchte **parallel und aus Interesse**
eine eigene, vereinfachte Software mit modernem Interface bauen. Langfristig evtl. **Open Source**.

### MVP-Umfang (erste Version)
- **Fixtures**: Beams (WLED) + DMX-Node mit Stairville-Bars & Strobe; je Fixture IP, Art-Net-Universum, Startadresse.
- **Szenen**: pro Beam/Beam-Gruppe Effekt, Farben, Tempo, Intensität, Helligkeit festlegen; Live-Vorschau.
- **MIDI-Mapping**: MIDI-Kanal + Note → Szene; idealerweise „MIDI Learn“ (Note aus Reaper senden, Zuordnung übernehmen).
- **Live-Ansicht**: aktive Szene, Blackout, Master-Dimmer.
- **Speichern/Laden** einer Show als einfache Datei (JSON).
- **Art-Net Unicast** an jede Fixture-IP (kein Broadcast, siehe Latenz).

### Kernidee zur Vereinfachung
Effekte NICHT in der App berechnen. WLED auf **DMX-Modus „Effect“** stellen: dann hat jeder Beam nur ~15 Kanäle
(Helligkeit, Effekt-ID, Tempo, Intensität, Palette, Farben …) und WLED rendert die Effekte selbst.
→ **Genaue Kanalbelegung des WLED-Effect-Modus vor der Implementierung in der WLED-Doku/Quellcode verifizieren**
(kb.wled.me, Abschnitt DMX/E1.31; WLED-Repo `wled00/e131.cpp`). Nicht raten.

### Technik (Vorschlag, mit Markus abstimmen)
- Kleiner lokaler Server (Node.js oder Python) für MIDI-Eingang + Art-Net-Ausgang, moderne Web-UI im Browser.
- Kein Installer/Packaging nötig (siehe macOS-Netzwerkberechtigung, Abschnitt 6).
- Fixture-Definitionen von Anfang an kompatibel zum **Open Fixture Library (OFL)**-JSON-Format
  (open-fixture-library.org, MIT-Lizenz) – statt eigener Bibliothek. Später z. B. Eurolite TMH-B60 (Moving Head) einbindbar.
  Schwierig ist nicht die Bibliothek, sondern die Abstraktion (Farbwähler→Farbrad, Grad→Pan/Tilt inkl. Fine-Kanäle,
  Strobe-Bereiche, Bewegungseffekte). Für das MVP: nur das eigene Setup.

### Erster Schritt
Minimalversion: **eine MIDI-Note → eine Szene → Art-Net an Beam 1 (192.168.0.201)**. Erst wenn das mit echter Hardware
läuft, ausbauen. Markus testet an echter Hardware und gibt Rückmeldung.

---

## 3. Hardware (Stand jetzt)

### DIY-Beam (13 geplant, 1 Prototyp gebaut)
- **Controller**: Waveshare **ESP32-C3-Zero** (ESP32-C3FH4, 4 MB Flash, USB-C, Keramikantenne, LDO 800 mA,
  5V-Pad nimmt 3,7–6 V, **Onboard-WS2812 an GPIO10**).
  - Strip-Daten an **GPIO4**. GPIO2/8/9 meiden (Boot-Strapping).
  - Antenne nicht ins Alu → ESP32 sitzt im (3D-gedruckten) Fuß.
- **LED-Strip**: WS2812B-kompatibel, 5 V, **96 LEDs/m**, unbeschichtet (AliExpress). **Farbreihenfolge: RGB** (nicht GRB!).
  Aktuell Test mit 5-m-Rolle, in WLED nur 96 LEDs (1 m) konfiguriert.
- **Gehäuse**: runde Beams, opales Acryl-/PC-Rohr, Strip auf Mittelträger. Länge 1–2 m noch offen.
- **Strom**: USB-Powerbank (10.000 mAh) → USB-Pigtail → parallel an Strip und ESP32-5V-Pad (Strip-Strom nie durchs Board).
  1000 µF/16 V Elko an Strip-5V/GND, 330 Ω in Datenleitung, JST-SM-3-Pin zwischen Fuß und Strip.
  Nie Laptop-USB und Powerbank gleichzeitig anschließen.
- **Helligkeit**: WLED-Strombegrenzung (ABL) ~1500 mA; Powerbank-Leistung ist der Engpass, nicht LED-Anzahl.

### DMX-Node (1×, gebaut, läuft seit 24.11.2026)
- ESP32-C3-Zero + RS-485-Modul **TTL485-V2.0** (schaltet die Richtung selbst, kein DE/RE-Pin) + XLR-Buchse.
  Ursprünglich geplant war ein DollaTek MAX3485 mit DE/RE; das ist nicht verbaut.
- Verdrahtung: **GPIO4** → Dateneingang des Moduls, VCC→3V3, GND→GND; A/B an XLR Pin 2/3, GND an Pin 1.
  Beim ersten Aufbau hing die Leitung an GPIO0 und am falschen Datenpin des Moduls: bei „Bar bleibt dunkel" zuerst
  A gegen B messen (wenige mV = Modul treibt nicht; erwartet sind einige Volt).
- Firmware: eigene, in `dmx-node/` (PlatformIO, Arduino, `esp_dmx` 4.1.0; Plattform auf `espressif32 @ 6.13.0` festgelegt,
  weil esp_dmx mit neueren Arduino-Cores nicht kompiliert). DMX 40 Hz, hält die letzten Werte.
  **Konfigurationsseite** im Browser unter `http://<ip>/` oder `http://<name>.local/` (Status, Kanalwerte, Einstellungen):
  Name, Universum, IP/Maske/Gateway und WLAN werden dort gesetzt und im Flash gespeichert (`settings.cpp`, `web.cpp`).
  Werkswerte: Name `dmx-node-1`, IP 192.168.0.210, Universum 2. Ausgesperrt: BOOT-Taste 5 s halten → Werkswerte. Status-LED: rot = kein WLAN, blau = WLAN, grün blinkend = Art-Net kommt an.
  WLAN-Zugang in `dmx-node/src/secrets.h` (nicht im Git). PlatformIO liegt unter `~/.platformio/penv/bin/pio`.
  Test: `python3 dmx-node/tools/artnet_test.py` (Kanäle 1–8 nacheinander; `--host 192.168.0.255` für Broadcast).
- Fallstrick, der einen Abend gekostet hat: `Serial.print` auf dem USB-Port des C3 blockiert, wenn ein Rechner
  angeschlossen ist, aber niemand mitliest. Die Firmware loggt deshalb nur über `logf()` (verwirft statt zu warten).
- Kette: Node → Stairville-Bar 1 → Bar 2 → Strobe. Ob ein 120-Ω-Terminator mit diesem Modul funktioniert, ist offen
  (es treibt evtl. nur den Low-Pegel aktiv); getestet wurde bisher ohne.

### Commercial-Fixtures (vorhanden)
- 2× **Stairville LED-Bars** (DMX-ready, Modell egal fürs Erste), 1× **DMX-Strobe**.

---

## 4. Netzwerk

- **TP-Link-Router** als dediziertes Show-Netz, 2,4 GHz, fester Kanal, 20 MHz. Subnetz **192.168.0.0/24**, Router **192.168.0.1**.
- **Mac (QLC+-Rechner)**: aktuell 192.168.0.102 (DHCP) – für die Bühne feste IP/Reservierung empfohlen.
- **Beam 1 (WLED)**: statische IP **192.168.0.201**, mDNS `beam-1` (http://beam-1.local, kein https).
- Geplant: **ein Art-Net-Universum pro Beam** (13 Beams + DMX-Node = 14 Universen), Unicast an jede IP.
- Heimnetz von Markus ist **192.168.1.x**. Markus wechselt bisher zwischen Heimnetz (Internet) und TP-Link-Netz hin und her.
  **Achtung für Claude Code**: Du brauchst Internet *und* Zugriff auf 192.168.0.x. Empfehlung: TP-Link-WAN-Port ans Heimnetz
  hängen (dann hat das Show-Netz Internet) oder Mac per LAN-Kabel am TP-Link + WLAN im Heimnetz.
  Nach jedem Netzwechsel laufende Netzwerk-Prozesse (QLC+, eigener Server) **neu starten** – sie binden beim Start an die Interface-IP.

## 5. WLED-Konfiguration Beam 1 (funktioniert)

- LED Preferences: Typ **WS281x**, Data GPIO **4**, Length **96**, Color Order **RGB**, ABL an (~1500 mA).
- WiFi: statische IP 192.168.0.201 / GW 192.168.0.1 / Mask 255.255.255.0 (alle drei nötig), **WiFi-Sleep deaktivieren**.
- Sync Interfaces → Realtime: Receive UDP realtime an, Type **Art-Net**, Multicast aus, **Start universe 1**,
  DMX start address 1, DMX mode aktuell **Multi RGB** (geplant: **Effect**), Timeout 2500 ms, Disable realtime gamma an.
- Solange Art-Net ankommt, zeigt WLED „receiving live Art-Net data“ und sperrt eigene Effekte (gewollt).
- Universumsnummerierung: QLC+ 4 Universe 1 ↔ Art-Net-Universum 1 ↔ WLED Start universe 1 funktioniert.

## 6. Bekannte Fallstricke (wichtig!)

### macOS „Lokales Netzwerk“-Berechtigung
- Ohne diese Berechtigung blockiert macOS **Unicast** an Geräte im eigenen Subnetz → `OSError: [Errno 65] No route to host`.
  **Broadcast (192.168.0.255) wird durchgelassen** → deshalb funktionierte Broadcast, Unicast nicht.
- QLC+ 4 fragt trotz vorhandenem `NSLocalNetworkUsageDescription` und gültiger Signatur (TeamID FA3JF49URB) **nie** nach
  der Berechtigung; ungeklärt. Workaround: QLC+ aus einer Terminal-App starten, die die Berechtigung hat
  (Markus' Terminal-Apps haben sie inzwischen), dann erbt der Prozess die Berechtigung.
- **Für die eigene Software**: Server immer aus einer berechtigten Terminal-App starten. Bei EHOSTUNREACH zuerst daran denken.
- Unicast-Schnelltest (Art-Net, alle 96 LEDs rot, Universe 1):
  ```
  python3 -c "
  import socket,time
  p=b'Art-Net\x00'+bytes([0x00,0x50,0,14,0,0,1,0,0x01,0x20])+bytes([255,0,0]*96)
  s=socket.socket(socket.AF_INET,socket.SOCK_DGRAM)
  for _ in range(100): s.sendto(p,('192.168.0.201',6454)); time.sleep(0.03)
  "
  ```

### QLC+
- QLC+ 5 wurde wegen schlechter UX verworfen, jetzt **QLC+ 4** (Projektdatei `default-config.qxw` in diesem Ordner).
- In QLC+ 4 ist Beam 1 als RGB-Panel 96×1 angelegt; Art-Net-Output über Interface 192.168.0.102 an 192.168.0.201, Universe 1, Full.
- Simple-Desk-Werte überschreiben alles andere → nach Tests „Reset“.

### Latenz (Abschätzung, nicht gemessen)
- Erwartet 15–40 ms Reaper→Licht, ±5–15 ms Streuung zwischen Fixtures, Ausreißer 50–200 ms bei WLAN-Retries.
- Maßnahmen: Unicast statt Broadcast, WiFi-Sleep aus, Ausgaberate ~100 Hz statt 50 Hz, fester Kanal,
  konstante Verzögerung per Track-Offset in Reaper kompensieren, Messung per 240-fps-Zeitlupe.
- Fallback-Architektur, falls WLAN live nicht reicht: **ESP-NOW** (Gateway-ESP32 → Broadcast an Beams, eigene Firmware).

---

## 7. Arbeitsweise

- Kleine, testbare Schritte; nach jedem Schritt sagen, was Markus an der Hardware prüfen soll.
- Keine Annahmen über Protokoll-Details (WLED-Kanalbelegungen, Art-Net-Header) – in Doku/Quellcode nachsehen.
- Projektdateien hier im Ordner `HeavyLight` ablegen; `default-config.qxw` (QLC+-Projekt) nicht verändern.

---

## 8. Stand der eigenen Software (POC, 18.11.2026)

Entscheidungen mit Markus (ersetzen die Vorschläge in Abschnitt 2, wo sie abweichen):
- **Electron + TypeScript**, React-UI, three.js für die 3D-Bühne. Muss auf macOS, Windows und Linux laufen.
- **Pixel-Engine in der App** statt WLED-Modus „Effect“: WLED bleibt auf **Multi RGB**, die App berechnet jeden Pixel
  (nötig für 3D-Vorschau und generische Fixtures). 96 LEDs = 288 Kanäle pro Beam.
- Bedienkonzept **Looks + Trigger**: Look = Ebenen mit Effekten auf Fixtures/Gruppen, MIDI-Note löst Look aus.
  Nach erfolgreichem POC Ausbau Richtung QLC+-Funktionsumfang (Chaser, Virtual Console …).
- **Timing ist Deal-Breaker**: Engine läuft als eigener Prozess (`src/engine`, ohne Electron-Abhängigkeit), MIDI-Note
  löst sofort ein Art-Net-Paket aus (kein Warten auf den nächsten Frame). Live-Ansicht misst Note→Netzwerk und Frame-Jitter.
- Fixtures im **OFL-Format** (`src/shared/ofl.ts`); generische RGB-Strips/Matrizen werden als OFL-Definition erzeugt.
  Bisher angesteuert: RGB- und Dimmer-Kanäle; alles andere bleibt auf Default.
- UI-Sprache Englisch (Open-Source-Ziel).

- **Chaser** (seit 18.11.2026): eigene Ansicht „Chasers“. Ein Chaser spielt Looks als Schritte (Länge in Beats) mit
  festem BPM-Wert pro Chaser, Reihenfolge vorwärts/rückwärts/hin-und-her/zufällig, Loop oder einmalig, Überblendung.
  Start per MIDI-Note immer bei Schritt 1 (dadurch taktgenau zu Reaper). Noch kein MIDI-Clock-Sync.
- **Bild-Effekt** (Pixel-Mapping, seit 18.11.2026): Effekt „Image“ in einer Look-Ebene. Bild wird beim Import auf max.
  128 px verkleinert und als rohes RGB in der Show gespeichert (`Show.images`). Platzierung automatisch über die Fixtures
  (Frontansicht) oder als frei verschiebbarer Rahmen auf der Bühne (`Layer.plane`). Bewegung: Wandern, Pendeln, Drehen, Zoom.
  Noch keine animierten GIFs/Videos.
- Fixtures lassen sich einzeln und als Mehrfachauswahl auf allen drei Achsen drehen (Felder, Schnellwahl, Rotate-Griff).
- **Bühnenobjekte** (seit 19.11.2026): `Show.props` – Musiker (Gesang, Gitarre, Bass, Keyboard, Schlagzeug), Riser,
  Monitore, Traversen als reine Kulisse in der 3D-Ansicht (`src/shared/props.ts`, Modelle in `StageProps.tsx`).
  Position = Mitte der Unterseite. Fixtures und Objekte teilen sich Auswahl, Griffe und Tastatur (`placement.ts`):
  Pfeiltasten auf dem Boden (kamerabezogen), Alt+↑/↓ Höhe, Q/E drehen, Shift große Schritte, G/R Griff-Modus,
  Entf, Cmd/Strg+D. Mehrfachauswahl dreht sich als starres Ganzes um ihre Mitte. Vorderkante der Bühne ist markiert („Audience“).
- **Look-Liste** (seit 19.11.2026): Suchfeld (Name, Notenname oder -nummer, Ordnername; Cmd/Strg+F) und Ordner
  (`Show.lookFolders`, `Look.folder`, eine Ebene, per Drag & Drop oder Feld „Folder“). Ordner sind reine Sortierung;
  die Zeichenreihenfolge bleibt die Reihenfolge in `show.looks`.
- **Chaser an MIDI-Clock** (seit 19.11.2026): `Chaser.tempo: 'own' | 'midi'`. Bei `midi` zählt die Engine die Schritte in
  Clock-Ticks (0xF8, 24 pro Viertel), folgt also Tempowechseln; Start weiterhin sofort mit der Note bei Schritt 1.
  Ohne Clock (500 ms kein Tick oder Stop 0xFC) läuft der Chaser mit seinem eigenen bpm-Wert weiter. Es wird nur der
  erste Port verfolgt, der Clock sendet. Noch nicht an echter Reaper-Clock getestet.
- **Eigene Effekte, Stufe 1** (seit 19.11.2026): Tab „Effects“. `Show.effects` (`CustomEffect`, Kern in `src/shared/custom.ts`,
  Oberfläche `EffectPanels.tsx`): Helligkeit und Farbe jeweils fest oder über eine gezeichnete Kurve; Kurve läuft über
  Zeit oder Position (mit Wandern), Tempo in Hz oder Beats (MIDI-Clock, sonst `settings.bpm`). Farbe = Kurve durch einen
  Farbverlauf. Ebenen nutzen sie als Effekt `custom:<id>` mit Parameter `speed`. Die Engine zählt dafür Beats pro Look.
  Stufe 2 siehe unten („Eigene Effekte, Stufe 2").
- **Entwürfe / Speichern** (seit 19.11.2026): Editoren ändern nichts mehr sofort. Der Store hält `show` (Arbeitsstand der
  Editoren) und `saved` (gespeicherter Stand; identisches Objekt, solange nichts offen ist). Entwurfsfähig sind die Einträge
  von `fixtures`, `props`, `looks`, `effects`, `chasers` (Logik in `src/shared/drafts.ts`); alles andere (Settings, Ordner,
  Gruppen, Bilder) ist in beiden Ständen immer gleich. `edit()` = Entwurf, `editNow()` = sofort in beiden Ständen (Anlegen,
  Löschen, Duplizieren, Sortieren, Ordner). „Save …" unten im Editor (`SaveBar`, Cmd/Strg+Enter) übernimmt, „Discard" verwirft.
  MIDI, Live-Ansicht und Datei nutzen `saved`; die Engine bekommt zusätzlich den Arbeitsstand (`work`-Nachricht) und spielt
  daraus die Vorschau auf den gespeicherten Fixtures. Die 3D-Ansicht zeigt die Fixtures an der Entwurfsposition.
- **Listen** (seit 19.11.2026): Fixtures, Looks, Effects und Chasers nutzen dieselbe Liste (`ItemList.tsx`) mit Suchfeld
  und Ordnern (`lookFolders`, `fixtureFolders`, `effectFolders`, `chaserFolders`; Feld `folder` am Eintrag).
- **Einmal pro Note, Notenwerte, Chaser-Faktor** (seit 19.11.2026): `CurveDrive.once` – Kurve läuft ab Look-Start (MIDI-Note)
  einmal durch und bleibt am Ende stehen; über Position wandert sie einmal durch, ohne umzubrechen. Vorschauen starten
  One-Shots automatisch neu (`restartPreview`, `replay.ts`). Längen in Beats werden als Notenwert gewählt (`BeatLength` in
  `ui.tsx`: 1/4, 1/8T, 1 bar …, gerechnet in 4/4) oder frei in Beats. `Chaser.speed` multipliziert das Tempo (×¼ … ×4).
  Die Trigger-Note lässt sich jetzt auch ohne MIDI Learn direkt als Nummer eintippen.
- **Zufall** (seit 19.11.2026): `src/shared/random.ts` – Zufall als reine Funktion des Beats (Vorschau = Ausgabe).
  Kurve über Position mit `direction: 'random'` springt pro Durchlauf an eine andere Stelle, pro Fixture verschieden
  (`RenderArgs.owner`). `Layer.pick { count, beats }`: Ebene spielt nur auf zufällig gezogenen Ziel-Fixtures, neu gezogen
  alle `beats` (wie ein gemischter Kartenstapel, nie zweimal dasselbe hintereinander).
- **MIDI-Tab** (seit 19.11.2026): `MidiPanels.tsx` – Tabelle aller Looks/Chaser mit Note, Kanal, Modus, Learn pro Zeile,
  Play-Knopf und Aktiv-Anzeige. Änderungen dort gelten sofort (`editNow`), nicht als Entwurf. Chaser-Schritte lassen sich
  über „Looks…" gesammelt hinzufügen (`AddStepsDialog.tsx`).
- Env `HEAVYLIGHT_VIEW` kennt zusätzlich `midi`.
- **Benennung** (seit 19.11.2026): In der Oberfläche heißen Looks jetzt „Scenes". Code, Typen und Dateiformat verwenden
  weiterhin `look`/`looks` (`Show.looks`, `lookId` …), damit bestehende Show-Dateien unverändert laden.

- `Layer.reverse` (seit 19.11.2026): dreht die Richtung des Mappings einer Ebene um (Schalter unter „Direction").
- **Chaser als Flussdiagramm** (seit 19.11.2026): Die Schrittliste ist abgelöst. `Chaser.nodes` (`start`, `scene`, `wait`,
  je mit `beats`, Position `x/y`, `next: 'all' | 'one'`) und `Chaser.links`. Logik in `src/shared/flow.ts`: ein laufender
  Chaser hat mehrere „Tokens" (Stellen im Diagramm); endet ein Node, starten seine Nachfolger (alle oder einer zufällig,
  nie direkt zurück). Reste an Beats werden weitergetragen, Tokens am selben Node werden zusammengelegt (max. 48).
  Alte Dateien mit `steps/order/loop` werden beim Laden umgewandelt (`flowFromSteps`). Editor: `FlowGraph.tsx` unter der
  Bühne, Node-Einstellungen rechts in `ChaserPanels.tsx`. In der Oberfläche heißen Chaser seit 20.11.2026 „Flows"; Code und Dateiformat verwenden weiter `chaser`.
- **Gruppen-Zugehörigkeit** (seit 20.11.2026): Im Fixture-Inspektor (Abschnitt „Groups") lassen sich Fixtures in Gruppen
  aufnehmen oder herausnehmen. `groups` ist dafür ebenfalls entwurfsfähig; die Änderung zählt als Änderung des Fixtures
  (`regrouped()` in `drafts.ts`) und wird mit „Save fixture" übernommen. Anlegen, Umbenennen, Löschen gelten sofort.
- Flow-Nodes sind so breit wie ihr Scene-Name (`nodeWidth()` in `flow.ts`, aus der Zeichenzahl geschätzt, damit das Layout
  ohne Bildschirm rechnen kann). `tidy()` legt ein Diagramm neu aus (Knopf „Tidy up" im Editor).
- **Presets** (seit 20.11.2026): Die eingebauten Effekte (`EFFECTS` in `effects.ts`) heißen in der Oberfläche „Presets".
  Im Effects-Tab stehen sie im schreibgeschützten Ordner „Presets" (`fixed` in `ItemList.tsx`, Auswahl als
  `effectId = 'preset:<id>'`, Ansicht `PresetView` in `EffectPanels.tsx`). Sie bleiben Code mit Parametern pro Ebene;
  Dateiformat unverändert. „Copy to my effects" baut ein Preset mit seinen Standardwerten als `CustomEffect` aus Kurven nach
  (`src/shared/presets.ts`). Image ist kein Preset (liest ein Bild, keine Kurven): Es fehlt im Effects-Tab und steht im
  Menü der Ebene in einer eigenen Gruppe „Picture". Wave und Plasma sind als Kopie
  nur angenähert (andere Phase), Sparkle zieht andere Zufallszahlen.
  Im Scene-Editor wählt man den Effekt einer Ebene über ein Menü mit Suche (`EffectPicker.tsx`) statt über Chips.
- **Eigene Effekte, Stufe 2** (seit 20.11.2026), alles optional im Dateiformat, alte Shows laden unverändert:
  - Mehrere Kurven pro Kanal (`CurveStack`: `drive`, `amount`, `more[]` mit `mix: add | multiply | max` und `amount`,
    höchstens `MAX_CURVES` = 4). Im Editor als Reiter über der Kurve (`StackEditor`).
  - Zufall pro Pixel oder Fixture bei Kurven über Zeit: `CurveDrive.scatter` (eigener Zeitpunkt im Durchlauf) und
    `chance` (Anteil, der pro Durchlauf mitmacht, wird jeden Durchlauf neu gezogen).
  - `CustomEffect.background`: Farbe, die bei niedriger Helligkeit statt Schwarz erscheint.
  - Farben pro Ebene: `layerParams()` in `custom.ts` gibt jeder Ebene neben `speed` die Farben des Effekts als Parameter
    (`color` bzw. `stop1…n`, `background`). Ohne Eintrag in `Layer.params` gilt die Farbe des Effekts („Use the colour of
    the effect" setzt zurück). Die Zuordnung der Verlaufsfarben läuft über den Index.
  Offen: Kurven, die Parameter anderer Kurven steuern; andere Werte als Farben pro Ebene (z. B. Anzahl Segmente).
- **Fixture-Import und Giga Bar** (seit 24.11.2026): Die Varytec Giga Bar 240 LED RGB ist fest eingebaut
  (`src/shared/library/giga-bar-240-led-rgb.json`, selbst aus dem Thomann-Handbuch ID 452370 geschrieben; in der OFL gibt es
  sie nicht). Importierte Typen bekommen den Schlüssel `<manufacturerKey>/<fixtureKey>` (wie OFL-Downloads), sonst
  `import/<Dateiname>`; ein anderer Inhalt unter gleichem Schlüssel bekommt eine Nummer (`importKey()` in `show.ts`). Der
  Dialog bietet alle Typen an, die die Show schon enthält (`fixtureLibrary()`). Größe auf der Bühne aus
  `physical.dimensions` (`stageSize()` in `ofl.ts`). Modi mit nur einer Zelle (Bar im 3ch/5ch-Modus) leuchten in der
  3D-Ansicht als Ganzes. Noch nicht an echter Hardware getestet (DMX-Node fehlt).
- **Schnittstelle für KI-Assistenten** (seit 1.12.2026), ohne LLM-Konto in der App: Knopf mit Funken-Symbol in der
  Kopfleiste (`AssistantDialog.tsx`, Kern `src/shared/assistant.ts`, Tests `tests/assistant.test.ts`).
  1. „Copy the description" kopiert einen Text für ein beliebiges LLM: Leitfaden (`src/shared/assistant-guide.md`),
     Referenz aller einstellbaren Felder, Request-Format mit Beispiel, die offene Show (ohne IPs und Bilddaten) und den Wunsch.
  2. Die Antwort wird eingefügt. Ein Request (`"format": "heavylight-request"`, Listen `groups`, `effects`, `scenes`,
     `flows`) wird beim Einfügen geprüft (`checkRequest`) und mit „Apply" als ein Undo-Schritt per `editNow` übernommen
     (`applyPlan`). Einträge mit bekannter `id` werden geändert, andere angelegt. Fehler verhindern das Anwenden,
     Hinweise nicht; beides lässt sich für das LLM kopieren. Löschen, Fixtures, Bilder und Ordner kann ein Request nicht.
  Im Request heißen Looks `scenes`, Chaser `flows`, `lookId` der Nodes `sceneId`; Node-Positionen fehlen (`tidy()`).
  **Pflicht bei jeder Änderung an der App** (von Markus so beauftragt, gilt für alle Sessions):
  - Neues Feld in `Look`, `Layer`, `CustomEffect`, `CurveDrive`, `Chaser`, `FlowNode`, `Group`, `Triggerable` oder `Show`:
    Zeile in der passenden Tabelle in `assistant.ts` ergänzen (sonst kompiliert es nicht) **und** in `checkRequest`
    prüfen/übernehmen, falls ein Request es setzen darf. Geschachtelte Typen (`ExtraCurve`, `CurveStack`, `Plane`, `pick`)
    stehen als Text in den Tabellen und werden vom Compiler nicht erzwungen.
  - Neue Presets und Preset-Parameter kommen von selbst in den Text (aus `EFFECTS`).
  - Neue oder umbenannte Bedienelemente, Tabs, Abschnitte, neue Arbeitsweisen: `assistant-guide.md` anpassen. Der Leitfaden
    nennt Beschriftungen wörtlich; er darf nichts enthalten, was es in der Oberfläche nicht gibt.
  - Neue Art von Eintrag (z. B. etwas neben Scenes/Flows): Liste im Request, `Plan`, `applyPlan`, `requestOf` und Test
    „reads back the show" erweitern.
  `HEAVYLIGHT_VIEW=assistant` öffnet den Dialog (für Screenshots). Noch nicht mit einem echten LLM durchgespielt.
- **Build für macOS** (seit 1.12.2026): `npm run dist` (electron-builder, `electron-builder.yml`) erzeugt in `dist/` je ein DMG
  für arm64 und x64. Ohne Apple-Developer-Konto: nur ad hoc signiert (`identity: '-'`), nicht notarisiert; Nutzer müssen
  einmal über Systemeinstellungen → „Datenschutz & Sicherheit" → „Dennoch öffnen" gehen (Anleitung im README).
  `NSLocalNetworkUsageDescription` ist gesetzt. Nur `@julusian/midi` steht unter `dependencies` (wird mit seinen fertigen
  Binaries eingepackt, `npmRebuild: false`); alles, was Vite bündelt, gehört nach `devDependencies`, sonst landet es
  doppelt in der App. Geprüft: gepackte arm64-App startet, Engine und MIDI-Ports laufen. Nicht geprüft: Installation aus
  dem DMG auf einem fremden Mac, Art-Net aus der gepackten App (Lokales-Netzwerk-Abfrage), x64-Build.
  Windows/Linux-Ziele fehlen noch.
- **Releases und Update-Hinweis** (seit 1.12.2026): Ein gepushtes Tag `v<Version>` startet `.github/workflows/release.yml`
  (macOS-Runner: Typecheck, Tests, `npm run dist`, `gh release create` mit den DMGs). Ablauf: `npm version minor|patch`,
  dann `git push --follow-tags`; Tag und `package.json`-Version müssen übereinstimmen. Die App fragt beim Start
  `releases/latest` der GitHub-API (`checkUpdate()` in `src/main/index.ts`, Vergleich in `src/shared/update.ts`, Tests
  `tests/update.test.ts`) – nur gepackt, nur wenn nicht abgeschaltet (`updates` in `config.json`), nie bei Screenshots.
  Gibt es eine neuere Version: Punkt am Logo in der Kopfleiste (bewusst ohne Platzbedarf, eine Plakette hatte „Blackout"
  aus dem Fenster geschoben); Klick aufs Logo öffnet `AboutDialog.tsx` (Version, „Open the download page", „Look for a
  new version", Schalter für die Prüfung beim Start). Es wird nie etwas von selbst geladen oder installiert (Show darf
  nicht gestört werden; ohne Developer-ID ginge Auto-Update auf dem Mac ohnehin nicht). Mit Developer-Konto später auf
  `electron-updater` umstellen. `HEAVYLIGHT_UPDATE=1.2.3` täuscht eine neue Version vor, `HEAVYLIGHT_VIEW=about` öffnet
  den Dialog. Noch nicht geprüft: der Workflow selbst (läuft erst mit dem ersten Tag) und die echte Abfrage aus einer
  installierten App gegen ein vorhandenes Release.
- **Windows-Build** (seit 1.12.2026): `win`/`nsis` in `electron-builder.yml` (x64, unsigniert, SmartScreen-Warnung). Die
  Release-Action baut jetzt als Matrix auf macOS und Windows und veröffentlicht erst in einem dritten Job, wenn beide
  Builds geklappt haben. Der Installer lässt sich auch auf dem Mac bauen (`npx electron-builder --win --x64 --publish never`,
  lädt beim ersten Mal NSIS von GitHub). Kein virtueller MIDI-Port unter Windows (loopMIDI nötig, Hinweis im Live-Tab).
  **Unter Windows noch nichts getestet**: Start, Oberfläche, MIDI, Art-Net und vor allem das Timing der Engine
  (gröbere Timer) – Markus testet auf seinem Windows-Rechner.
- **App-Icon** (seit 1.12.2026): Quelle `build/icon.svg` (der leuchtende Beam aus der Kopfleiste, flankiert von zwei
  gedimmten, auf dunkler Kachel). `npm run icon` (`build/render-icon.js`, rendert mit Electron) erzeugt daraus
  `build/icon-mac.png` (Kachel 824 px mit Rand, wie macOS es erwartet) und `build/icon-win.png` (randlos); beide PNGs sind
  eingecheckt, electron-builder macht daraus icns/ico. Nach Änderungen am SVG `npm run icon` laufen lassen.
- **Doku-Aufteilung** (seit 1.12.2026): `README.md` ist reine Anwender-Info (was kann die App, Installation, erste
  Schritte, FAQ) mit drei Screenshots aus `docs/screenshots/`. Alles für Entwickler (aus dem Quelltext starten, Befehle,
  Aufbau, Umgebungsvariablen, Build, Release, Screenshots neu erzeugen) steht in `CONTRIBUTING.md`. Bei neuen Funktionen
  README („What it can do") mitpflegen, bei sichtbaren Änderungen an Scenes/Flows/Effects die Screenshots neu erzeugen.
- **Hänger nach „Dennoch öffnen"** (1.12.2026, macOS 26.5.2): Nach der Passworteingabe im Gatekeeper-Dialog startete die
  App erst nach Sperren/Entsperren des Macs (einmal 63 min gewartet). Laut Log ein macOS-Fehler: Nach „Passwort
  verwenden" (statt Touch ID) liefert `coreauthd` das Ergebnis nicht an `syspolicyd`; die App steht solange in
  `_dyld_start`. Nicht Rosetta, nicht Netzwerk, nicht XProtect. Steht in der FAQ des README (Sperren/Entsperren, Touch ID,
  `xattr -dr com.apple.quarantine`). Ob Touch ID den Fehler vermeidet, ist nicht getestet. Endgültig weg nur mit
  Developer-ID und Notarisierung.
Befehle: `npm run dev`, `npm test`, `npm run typecheck`, `npm run build`, `npm run dist`. Aufbau siehe `CONTRIBUTING.md`.
Entwicklungshilfen (Umgebungsvariablen): `HEAVYLIGHT_NO_OUTPUT=1` (Art-Net aus), `HEAVYLIGHT_FRESH=1` (Demo-Show statt
letzter Datei), `HEAVYLIGHT_VIEW=stage|looks|effects|chasers|midi|live|assistant|about`, `HEAVYLIGHT_SHOT=/pfad.png` (Screenshot im unsichtbaren Fenster und beenden,
Wartezeit per `HEAVYLIGHT_SHOT_DELAY` in ms), `HEAVYLIGHT_SIZE=1920x1200` (Fenstergröße, für die README-Screenshots).

Hardware-Test am 18.11.2026 durch Markus: funktioniert einwandfrei. Beobachtung von Markus: Die Terminal-App, aus der
die App gestartet wird (Standard-Terminal von macOS), muss unter **„Eingabeüberwachung“** eingetragen sein. Unter
„Lokales Netzwerk“ hat Markus nichts geändert; das Terminal taucht dort gar nicht auf. Ursache nicht untersucht.

---

## 9. Ideen für spätere Versionen (noch nicht umsetzen)

### KI-Assistent, der erklärt, wie man einen Effekt baut (besprochen am 20.11.2026)
Wunsch von Markus: dem Programm beschreiben, welchen Effekt man will, und eine Anleitung bekommen, wie das mit den
vorhandenen Funktionen geht (falls unterstützt). Bedingung: **kein LLM-Konto in der App anbinden**.
Markus hat entschieden: vorerst nur vermerken, nicht bauen.

Besprochener Ansatz, in dieser Reihenfolge:
1. **Funktionsleitfaden** als eine gepflegte Datei im Repo (alle Bereiche, Bedienelemente, typische Rezepte wie
   „Pulse nur auf einem Abschnitt", „Effekt verzögert von links nach rechts"). Grundlage für alles Weitere.
2. **Lokale Modelle außerhalb der App testen** (z. B. Ollama) mit dem Leitfaden als Kontext und Markus' echten Fragen.
   Erst wenn die Antworten taugen, fest einbauen.
3. **Einbau** über llama.cpp in Electron (z. B. `node-llama-cpp`; Kompatibilität mit unserer Electron-Version noch nicht
   geprüft): Modell in eigenem Prozess wie die Engine, Chat-Panel in der Oberfläche, Modelldatei beim ersten Öffnen
   herunterladen statt in den Installer packen.

Bekannte Grenzen: mehrere GB Download und Arbeitsspeicher; kleine Modelle erfinden eher Bedienelemente; das Modell
konkurriert mit der Engine um CPU/GPU, also nur zum Bauen der Show, nicht live (ggf. sperren, solange Art-Net an ist).

Die erste der folgenden Alternativen ist seit 1.12.2026 umgesetzt (Abschnitt 8, „Schnittstelle für KI-Assistenten"), samt
Request zum Zurückkopieren. Alternativen, falls lokale Modelle nicht reichen: Knopf „Copy context for an AI assistant" (Leitfaden + Kurzfassung der
Show in die Zwischenablage, für einen beliebigen Chat); MCP-Schnittstelle, über die ein externer Agent Scenes und
Effekte direkt anlegt (Konto liegt dann beim Agenten, nicht in HeavyLight); Rezeptsammlung ganz ohne KI mit
„Beispiel in die Show legen".
