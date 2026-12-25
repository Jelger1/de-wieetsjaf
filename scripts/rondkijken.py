"""Maakt van de 360°-foto's in data/rondkijken.json de bestanden voor de kijker (js/modules/rondkijken.js).

Gebruik (vanuit de projectmap):  python scripts/rondkijken.py            # alleen wat ontbreekt
                                 python scripts/rondkijken.py --alles    # alles opnieuw
Daarna:                          python scripts/afbeeldingen.py          # AVIF/WebP van de gewone foto's

Een panoramafoto wordt een kubus met zes kanten (voor, achter, links, rechts, boven, onder). De kijker laadt
alleen de kanten die in beeld zijn. Per standpunt, in assets/360/:
  <id>-klein.webp           alle zes kanten naast elkaar, klein: staat er meteen
  <id>-<maat>-<kant>.webp   één kant scherp, in twee maten (telefoon en computer)
Per plek ook de gewone foto voor op de pagina: assets/originals/360-<plek>.jpg.

De originelen worden alleen gelezen. Alle gegevens van de camera (ook de gps-plek) blijven achter.
Vereist: Python 3.11+, numpy, opencv-python, Pillow.
"""
import hashlib, json, pathlib, sys
import cv2
import numpy as np
from PIL import Image

PROJECT = pathlib.Path(__file__).resolve().parent.parent
BRON = PROJECT.parent / "360-foto's Filmerij"
UIT = PROJECT / "assets" / "360"
FOTO = PROJECT / "assets" / "originals"
GEN = PROJECT / "data" / "rondkijken.generated.json"

MATEN = {1536: 76, 2048: 78}   # breedte van een kant: WebP-kwaliteit
KLEIN = 256
FOTO_MAAT, FOTO_HOEK = (2400, 1350), 95

# Richting per kant voor pixel (s, t), 0..1 vanaf linksboven: de volgorde en ligging die WebGL verwacht.
KANTEN = {
    "rechts": lambda u, v: (1, -v, -u),
    "links": lambda u, v: (-1, -v, u),
    "boven": lambda u, v: (u, 1, v),
    "onder": lambda u, v: (u, -1, -v),
    "voor": lambda u, v: (u, -v, 1),
    "achter": lambda u, v: (-u, -v, -1),
}


def haal(pano, x, y, z):
    """Kleuren uit de panoramafoto in de richting (x, y, z); z = midden van de foto, y = omhoog."""
    h, b = pano.shape[:2]
    lon, lat = np.arctan2(x, z), np.arctan2(y, np.hypot(x, z))
    mx = ((lon / (2 * np.pi) + 0.5) % 1) * b - 0.5
    my = (0.5 - lat / np.pi) * h - 0.5
    return cv2.remap(pano, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)


def kant(pano, naam, n):
    r = (np.arange(n) + 0.5) / n * 2 - 1
    u, v = np.meshgrid(r, r)
    x, y, z = (np.broadcast_to(np.asarray(d, dtype=np.float64), u.shape) for d in KANTEN[naam](u, v))
    return haal(pano, x, y, z)


def gewone_foto(pano, draai, hoogte, maat=FOTO_MAAT, hoek=FOTO_HOEK):
    """Vlakke foto zoals een camera hem zou maken, op dubbele grootte berekend en verkleind."""
    b, h = (2 * m for m in maat)
    f = b / 2 / np.tan(np.radians(hoek / 2))
    x, y = np.meshgrid(np.arange(b) - b / 2 + 0.5, h / 2 - 0.5 - np.arange(h))
    p, d = np.radians(hoogte), np.radians(draai)
    y2, z2 = y * np.cos(p) + f * np.sin(p), f * np.cos(p) - y * np.sin(p)
    return kleiner(haal(pano, x * np.cos(d) + z2 * np.sin(d), y2, z2 * np.cos(d) - x * np.sin(d)), *maat)


def kleiner(beeld, b, h):
    return cv2.resize(beeld, (b, h), interpolation=cv2.INTER_AREA)


def bewaar(beeld, pad, **opties):
    Image.fromarray(cv2.cvtColor(beeld, cv2.COLOR_BGR2RGB)).save(pad, **opties)


def main():
    alles = "--alles" in sys.argv
    instelling = json.loads((PROJECT / "data" / "rondkijken.json").read_text(encoding="utf-8"))
    plekken = instelling["plekken"]
    for x in instelling.get("extraFotos", []):   # losse foto's: assets/originals/<id>.jpg
        doel, bron = FOTO / f"{x['id']}.jpg", BRON / x["bron"]
        if bron.exists() and (alles or not doel.exists()):
            pano = cv2.imdecode(np.frombuffer(bron.read_bytes(), np.uint8), cv2.IMREAD_COLOR)
            bewaar(gewone_foto(pano, x["draai"], x["hoogte"], tuple(x["maat"]), x["hoek"]), doel, quality=88, subsampling=0, optimize=True)
            print("foto", doel.name)
    oud = json.loads(GEN.read_text(encoding="utf-8")) if GEN.exists() else {"standen": {}, "fotos": {}}
    uit = {"_uitleg": "Gemaakt door scripts/rondkijken.py, niet met de hand aanpassen. 'standen': versie van de bestanden in assets/360 (gaat mee in het adres, zodat browsers na een wijziging de nieuwe halen).",
           "maten": list(MATEN), "klein": KLEIN, "standen": {}, "fotos": {}}
    UIT.mkdir(parents=True, exist_ok=True)
    for plek, p in plekken.items():
        for i, s in enumerate(p["standen"]):
            bron = BRON / s["bron"]
            if not bron.exists():
                print(f"!! ontbreekt: {bron}")
                if s["id"] in oud["standen"]:
                    uit["standen"][s["id"]] = oud["standen"][s["id"]]
                if plek in oud["fotos"]:
                    uit["fotos"][plek] = oud["fotos"][plek]
                continue
            data = bron.read_bytes()
            versie = hashlib.sha256(data + repr((MATEN, KLEIN)).encode()).hexdigest()[:8]
            hoek = [s["id"], versie, s["draai"], s["hoogte"], FOTO_HOEK]
            stand_klaar = not alles and oud["standen"].get(s["id"]) == versie
            foto_klaar = i > 0 or (not alles and oud["fotos"].get(plek) == hoek)
            uit["standen"][s["id"]] = versie
            if i == 0:
                uit["fotos"][plek] = hoek
            if stand_klaar and foto_klaar:
                continue
            pano = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
            if not foto_klaar:
                bewaar(gewone_foto(pano, s["draai"], s["hoogte"]), FOTO / f"360-{plek}.jpg", quality=88, subsampling=0, optimize=True)
            if not stand_klaar:
                strook, totaal = [], dict.fromkeys(MATEN, 0)
                for naam in KANTEN:
                    groot = kant(pano, naam, 4096)
                    strook.append(kleiner(groot, KLEIN, KLEIN))
                    for n, q in MATEN.items():
                        pad = UIT / f"{s['id']}-{n}-{naam}.webp"
                        bewaar(kleiner(groot, n, n), pad, quality=q, method=6)
                        totaal[n] += pad.stat().st_size
                bewaar(np.hstack(strook), UIT / f"{s['id']}-klein.webp", quality=60, method=6)
                print(s["id"], {n: f"{t / 1e6:.2f} MB" for n, t in totaal.items()}, f"klein {(UIT / (s['id'] + '-klein.webp')).stat().st_size / 1e3:.0f} kB", flush=True)
    GEN.write_text(json.dumps(uit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
