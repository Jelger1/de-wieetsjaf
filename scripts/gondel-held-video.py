"""Maakt de achtergrondvideo voor de hero van /arrangementen/alpine-gondel-dining/.

Bron: de bewerkte Instagram-reel in '../Instagram Alpine Gondel Dining/Reel/' (HEVC 1080x1920, 30 fps, ± 16 s).
Die staat niet in git. Uitvoer (wel in git):
  assets/video/gondel-held.webm  (AV1, voor moderne browsers)
  assets/video/gondel-held.mp4   (H.264, terugval, o.a. oudere iPhones)

De reel blijft zoals hij is gemonteerd; alleen minder hoog gemaakt: een 4:5-uitsnede uit het midden
(720x900). Op telefoons toont de site daar weer het vierkante midden van, dus belangrijke dingen moeten in
het midden van het beeld staan (gecontroleerd voor elk shot van deze reel). Zonder geluid, zonder metadata.

Gebruik (vanuit de projectmap):  python scripts/gondel-held-video.py
"""
import pathlib, subprocess, sys

PROJECT = pathlib.Path(__file__).resolve().parent.parent
BRON = PROJECT.parent / "Instagram Alpine Gondel Dining" / "Reel" / "copy_D4B0EC7A-FA70-457C-95CC-2D2B0A42E8AF.mov"
UIT = PROJECT / "assets" / "video"

B, H = 1080, 1920
VENSTER_H = B * 5 // 4            # 4:5 over de volle breedte = 1350 hoog
Y = (H - VENSTER_H) // 2          # precies uit het midden


def main():
    if not BRON.exists():
        sys.exit(f"Bron ontbreekt: {BRON}")
    UIT.mkdir(parents=True, exist_ok=True)
    vf = f"crop={B}:{VENSTER_H}:0:{Y},scale=720:900:flags=lanczos,format=yuv420p,setsar=1"
    basis = ["ffmpeg", "-v", "error", "-y", "-i", str(BRON), "-vf", vf, "-an", "-map_metadata", "-1", "-map_chapters", "-1"]
    doelen = {
        "gondel-held.webm": ["-c:v", "libsvtav1", "-crf", "47", "-preset", "4", "-g", "60", "-pix_fmt", "yuv420p"],
        "gondel-held.mp4": ["-c:v", "libx264", "-crf", "30", "-preset", "slow", "-profile:v", "high", "-level", "4.0",
                            "-g", "60", "-pix_fmt", "yuv420p", "-movflags", "+faststart"],
    }
    for naam, opties in doelen.items():
        doel = UIT / naam
        subprocess.run([*basis, *opties, str(doel)], check=True)
        print(f"{naam}: {doel.stat().st_size / 1024:.0f} kB")


if __name__ == "__main__":
    main()
