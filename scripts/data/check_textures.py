"""Checks that every map in public/textures/ is the right way round, by looking at landmarks.

    .cache/venv/bin/python scripts/data/check_textures.py
"""
import sys
from pathlib import Path

import cv2
import numpy as np

TEXTURES = Path(__file__).resolve().parents[2] / "public" / "textures"
failures = 0


def check(what: str, passed: bool) -> None:
    global failures
    failures += not passed
    print("ok  " if passed else "FAIL", what)


class Map:
    """Reads average brightness at a longitude and latitude, or right ascension and declination."""

    def __init__(self, name: str, east_is_right: bool = True):
        self.pixels = cv2.imread(str(TEXTURES / name)).astype(np.float32)
        self.height, self.width = self.pixels.shape[:2]
        self.sign = 1 if east_is_right else -1

    def patch(self, lon: float, lat: float, radius_deg: float) -> np.ndarray:
        column = (0.5 + self.sign * lon / 360) * self.width
        row = (90 - lat) / 180 * self.height
        rows = radius_deg / 180 * self.height
        columns = np.arange(int(column - rows / np.cos(np.radians(lat))), int(column + rows / np.cos(np.radians(lat))) + 1)
        return self.pixels[max(0, int(row - rows)):int(row + rows) + 1].take(columns, axis=1, mode="wrap")

    def light(self, lon: float, lat: float, radius_deg: float = 1) -> float:
        return float(self.patch(lon, lat, radius_deg).mean())

    def is_blue(self, lon: float, lat: float) -> bool:
        blue, _, red = self.patch(lon, lat, 1).mean(axis=(0, 1))
        return blue > 1.5 * red


earth = Map("earth-day.jpg")
check("Earth: Gulf of Guinea (sea) in the centre", earth.is_blue(0, 0))
check("Earth: Gabon and Congo (land) to the right of it", not earth.is_blue(14, 0))
check("Earth: Brazil (land) to the left", not earth.is_blue(-55, -5) and earth.is_blue(55, -5))
check("Earth: Australia (land) in the lower right", not earth.is_blue(134, -25) and earth.is_blue(134, 25))

night = Map("earth-night.jpg")
for city, lon, lat in [("Paris", 2.35, 48.86), ("New York", -74.0, 40.75), ("Tokyo", 139.7, 35.7), ("São Paulo", -46.6, -23.6)]:
    check(f"Earth at night: {city} is lit", night.light(lon, lat, 0.2) > 100)
check("Earth at night: the Pacific is dark", night.light(-150, 0) < 2)

moon = Map("moon.jpg")
check("Moon: Mare Crisium, a dark spot with bright surroundings, right of the centre",
      moon.light(59, 17, 3) < 0.85 * min(moon.light(74, 13, 2), moon.light(59, 30, 2), moon.light(47, 14, 2)))
check("Moon: Tycho, bright, in the lower half", moon.light(-11.4, -43.3) > 1.2 * moon.light(-11.4, 43.3))
check("Moon: far side brighter than the near side", moon.light(180, 0, 20) > 1.1 * moon.light(-30, 10, 20))

mars = Map("mars.jpg")
check("Mars: Syrtis Major, dark, right of the centre", mars.light(69, 9, 3) < 0.6 * mars.light(-69, 9, 3))

sky = Map("milky-way.jpg", east_is_right=False)
mirrored = Map("milky-way.jpg", east_is_right=True)
check("Milky Way: bright bulge at the galactic centre", sky.light(266.4, -28.9, 3) > 2 * mirrored.light(266.4, -28.9, 3))
check("Milky Way: dark at the galactic poles", max(sky.light(192.9, 27.1, 5), sky.light(12.9, -27.1, 5)) < 12)
for cloud, ra, dec in [("Large", 80.9, -69.8), ("Small", 13.2, -72.8)]:
    around = max(sky.light(ra, dec + 7), sky.light(ra + 25, dec), sky.light(ra - 25, dec))
    check(f"Milky Way: {cloud} Magellanic Cloud brighter than its surroundings", sky.light(ra, dec) > 2 * around)
for cluster, ra, dec in [("Omega Centauri", 201.697, -47.480), ("47 Tucanae", 6.024, -72.081), ("M13", 250.423, 36.461)]:
    check(f"Milky Way: {cluster} within 0.2 degrees of its catalogue position",
          sky.patch(ra, dec, 0.2).max() == sky.patch(ra, dec, 1.5).max())

sys.exit(1 if failures else 0)
