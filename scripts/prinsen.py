"""De portretten voor de prinsenmuur (/prinsen/).

  python scripts/prinsen.py                               # de muur opnieuw maken uit de grote portretten
  python scripts/prinsen.py 2027 "C:/map/foto.jpg"        # eerst het portret van 2027 maken (of vervangen)
  python scripts/prinsen.py 2027 "C:/map/foto.jpg" 310 40 620     # zelf de uitsnede kiezen: links, boven en breedte in pixels

Van elke prins staat er een groot portret in assets/images/prinsen/<jaar>.webp. Daaruit maakt dit script muur.webp (alle kleine
portretten in één bestand, zwart-wit, zoals ze in de zaak hangen) en portretten.json (welk jaar op welke plek staat).
Wil iemand er niet meer bij staan? Gooi zijn <jaar>.webp weg en draai het script zonder jaar. De namen staan in data/prinsen.json.
Foto's worden alleen bijgesneden, verkleind en zwart-wit gemaakt: aan een gezicht verandert niets.
Vereist: Python 3.11+ en Pillow 11+.
"""
import hashlib, json, pathlib, sys
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

MAP = pathlib.Path(__file__).resolve().parent.parent / "assets" / "images" / "prinsen"
B, H, KOLOMMEN = 120, 162, 10  # maat van een klein portret, en hoeveel er in muur.webp naast elkaar staan
GROOT = 560


def warm(grijs):
    """Zwart-wit met een beetje warmte, zoals een oude foto."""
    return ImageOps.colorize(ImageOps.autocontrast(grijs, cutoff=0.5), "#17130f", "#fbf6ea", mid="#8a8175")


def portret(jaar, foto, uitsnede):
    """Eén groot portret. Zonder uitsnede: zo groot mogelijk, in het midden en vanaf de bovenkant."""
    im = ImageOps.exif_transpose(Image.open(foto)).convert("RGB")
    if uitsnede:
        x, y, b = uitsnede
    else:
        b = min(im.width, im.height * B / H)
        x, y = (im.width - b) / 2, 0
    im = im.crop((round(x), round(y), round(x + b), round(y + b * H / B)))
    breed = min(GROOT, im.width)
    im = im.resize((breed, round(breed * H / B)), Image.LANCZOS)
    if int(jaar) < 2000:  # tot en met 1999 is ook de grote foto zwart-wit
        im = warm(ImageOps.grayscale(im))
    im.save(MAP / f"{jaar}.webp", quality=78, method=6)
    print(f"{jaar}.webp gemaakt ({im.width} × {im.height})")


def muur():
    jaren = sorted((int(p.stem) for p in MAP.glob("*.webp") if p.stem.isdigit()))
    rijen = -(-len(jaren) // KOLOMMEN)
    vel = Image.new("RGB", (KOLOMMEN * B, rijen * H), "#d8cfbd")
    for n, jaar in enumerate(jaren):
        im = ImageOps.grayscale(Image.open(MAP / f"{jaar}.webp").convert("RGB"))
        im = im.filter(ImageFilter.GaussianBlur(im.width / B * 0.42)).resize((B, H), Image.LANCZOS)  # eerst zacht: anders strepen de rasterpuntjes van een krantenfoto
        vel.paste(warm(ImageEnhance.Sharpness(im).enhance(1.25)), (n % KOLOMMEN * B, n // KOLOMMEN * H))
    vel.save(MAP / "muur.webp", quality=66, method=6)
    versie = hashlib.sha256((MAP / "muur.webp").read_bytes()).hexdigest()[:8]
    uit = {"kolommen": KOLOMMEN, "rijen": rijen, "versie": versie, "jaren": jaren}
    (MAP / "portretten.json").write_text(json.dumps(uit) + "\n", encoding="utf-8", newline="\n")
    print(f"muur.webp: {len(jaren)} portretten, {round((MAP / 'muur.webp').stat().st_size / 1000)} kB")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if len(sys.argv) in (3, 6) and sys.argv[1].isdigit():
        portret(sys.argv[1], sys.argv[2], [float(n) for n in sys.argv[3:]])
    elif len(sys.argv) > 1:
        sys.exit(__doc__)
    muur()
