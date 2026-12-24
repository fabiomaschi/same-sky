"""Rebuilds every image in public/textures/ from the original maps. Sources and licences: CREDITS.md.

    python3 -m venv .cache/venv
    .cache/venv/bin/pip install -r scripts/data/requirements.txt
    .cache/venv/bin/python scripts/data/build_textures.py            # everything
    .cache/venv/bin/python scripts/data/build_textures.py moon mars  # only some

The first run downloads about 500 MB into .cache/textures/.
All maps come out equirectangular, north up, longitude 0 in the centre, east to the right,
except the Milky Way (see milky_way) and Saturn's rings (see saturn_ring).
"""
import sys
import urllib.request
from pathlib import Path

import cv2
import numpy as np
import OpenEXR

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache" / "textures"
OUT = ROOT / "public" / "textures"

NASA = "https://assets.science.nasa.gov/content/dam/science"
SVS = f"{NASA}/cds/svs/a000000"
EARTH = f"{NASA}/esd/eo/images"
SSS = "https://www.solarsystemscope.com/textures/download"

LARGE = (4096, 2048)
NORMAL = (2048, 1024)


def source(url: str) -> Path:
    path = CACHE / url.rsplit("/", 1)[1]
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        print("downloading", url)
        request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        partial = path.with_suffix(".part")
        with urllib.request.urlopen(request) as response, partial.open("wb") as file:
            while chunk := response.read(1 << 20):
                file.write(chunk)
        partial.rename(path)
    return path


def load(url: str) -> np.ndarray:
    """Image as floats 0..1. Colours are in OpenCV order: blue, green, red."""
    image = cv2.imread(str(source(url)), cv2.IMREAD_UNCHANGED)
    if image is None:
        raise ValueError(f"cannot read {url}")
    return image.astype(np.float32) / np.iinfo(image.dtype).max


def resize(image: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    return cv2.resize(image, size, interpolation=cv2.INTER_AREA)


def save(name: str, image: np.ndarray, quality: int = 88) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / name
    options = [cv2.IMWRITE_JPEG_QUALITY, quality, cv2.IMWRITE_JPEG_PROGRESSIVE, 1, cv2.IMWRITE_JPEG_OPTIMIZE, 1]
    if path.suffix == ".png":
        options = [cv2.IMWRITE_PNG_COMPRESSION, 9]
    cv2.imwrite(str(path), np.round(np.clip(image, 0, 1) * 255).astype(np.uint8), options)
    print(f"{name}: {image.shape[1]}x{image.shape[0]}, {path.stat().st_size / 1024:.0f} KB")


def luminance(image: np.ndarray) -> np.ndarray:
    return image @ np.array([0.0722, 0.7152, 0.2126], np.float32)


def desaturate(image: np.ndarray, amount: float) -> np.ndarray:
    grey = luminance(image)[..., None]
    return image + (grey - image) * amount


def bgr(red: int, green: int, blue: int) -> np.ndarray:
    return np.array([blue, green, red], np.float32) / 255


def earth_day() -> None:
    """July: little snow in the north, where most of the land is."""
    url = f"{EARTH}/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x5400x2700.jpg"
    save("earth-day.jpg", resize(load(url), LARGE), 93)


def earth_night() -> None:
    """The grey map holds light sources only, without the moonlit ground of the colour version."""
    lights = load(f"{EARTH}/imagerecords/144000/144897/BlackMarble_2016_3km_gray.jpg")
    # Averaging dims single bright pixels, so lift the result again.
    lights = np.clip(resize(lights, LARGE) * 1.6, 0, 1) ** 0.75
    warm, white = bgr(255, 178, 92), bgr(255, 240, 214)
    colour = warm + (white - warm) * lights[..., None]
    save("earth-night.jpg", lights[..., None] * colour)


def earth_clouds() -> None:
    save("earth-clouds.jpg", luminance(resize(load(f"{SSS}/8k_earth_clouds.jpg"), LARGE)), 80)


def moon() -> None:
    save("moon.jpg", resize(load(f"{SVS}/a004700/a004720/lroc_color_16bit_srgb_8k.tif"), LARGE), 92)


def sun() -> None:
    """The original looks like an ultraviolet picture. Keep its granules, but bring contrast and
    colour closer to what a telescope with a safe solar filter shows."""
    light = luminance(resize(load(f"{SSS}/8k_sun.jpg"), NORMAL))
    wide = np.concatenate([light, light, light], axis=1)  # the blur must continue across the seam
    regions = cv2.GaussianBlur(wide, (0, 0), 40)[:, NORMAL[0]:2 * NORMAL[0]]
    detail = np.clip(0.62 + (light - regions) * 0.7 + (regions - regions.mean()) * 0.25, 0, 1)[..., None]
    dark, bright = bgr(236, 138, 40), bgr(255, 250, 226)
    save("sun.jpg", dark + (bright - dark) * detail)


def mercury() -> None:
    save("mercury.jpg", resize(load(f"{SSS}/8k_mercury.jpg"), NORMAL))


def venus() -> None:
    """The cloud tops: the ground can only be mapped by radar."""
    save("venus.jpg", desaturate(resize(load(f"{SSS}/4k_venus_atmosphere.jpg"), NORMAL), 0.25))


def mars() -> None:
    """The original is redder than any photograph. Pull it towards butterscotch."""
    image = desaturate(resize(load(f"{SSS}/8k_mars.jpg"), NORMAL), 0.35)
    blue, green, red = cv2.split(image)
    # Adding green only where there is an excess of red leaves the white polar caps white.
    save("mars.jpg", cv2.merge([blue, green + 0.15 * (red - green), red]))


def jupiter() -> None:
    save("jupiter.jpg", resize(load(f"{SSS}/8k_jupiter.jpg"), NORMAL))


def saturn() -> None:
    save("saturn.jpg", resize(load(f"{SSS}/8k_saturn.jpg"), NORMAL))


def saturn_ring() -> None:
    """Radial strip, inner edge on the left. In the original, the outer edges of the B ring
    (117,580 km) and the A ring (136,775 km) are at columns 5506 and 7706. The scale that follows
    puts the Encke gap within 10 km of its true radius, so the original is linear in radius."""
    inner_km, outer_km = 74_500, 140_500  # keep in sync with SATURN_RING_KM in src/data/textures.ts
    km_per_column = (136_775 - 117_580) / (7706 - 5506)
    row = load(f"{SSS}/8k_saturn_ring_alpha.png")[250]
    edges = 5506 + (np.linspace(inner_km, outer_km, 2049) - 117_580) / km_per_column
    alpha = row[:, 3:]
    totals = np.vstack([np.zeros((1, 4)), np.cumsum(np.hstack([row[:, :3] * alpha, alpha]), axis=0)])
    columns = np.arange(len(totals))
    totals = np.stack([np.interp(edges, columns, totals[:, i]) for i in range(4)], axis=1)
    strip = np.diff(totals, axis=0) / np.diff(edges)[:, None]
    strip[:, :3] /= np.maximum(strip[:, 3:], 1e-6)  # back from premultiplied colour
    save("saturn-ring.png", np.repeat(strip[None], 16, axis=0))


def uranus() -> None:
    save("uranus.jpg", resize(load(f"{SSS}/2k_uranus.jpg"), NORMAL), 92)


def neptune() -> None:
    """Voyager pictures were released in an exaggerated deep blue. Reprocessing (Irwin et al. 2024,
    doi:10.1093/mnras/stad3761) shows a pale blue, only a little deeper than Uranus."""
    image = resize(load(f"{SSS}/2k_neptune.jpg"), NORMAL)
    detail = luminance(image)[..., None]
    save("neptune.jpg", bgr(126, 172, 214) * (1 + (detail - detail.mean()) * 1.1), 92)


def milky_way() -> None:
    """All stars too faint for the Hipparcos and Tycho catalogues. Columns stay as published: right
    ascension 0h in the centre, increasing to the LEFT, as seen from inside the celestial sphere."""
    url = f"{SVS}/a004800/a004851/milkyway_2020_8k.exr"
    linear = OpenEXR.File(str(source(url))).channels()["RGB"].pixels.astype(np.float32)[..., ::-1]
    linear = resize(linear, LARGE)
    # Where only single faint stars are left they would flicker as the view turns: blend them into a glow.
    sharp, soft = smooth_on_sphere(linear, 1), smooth_on_sphere(linear, 5)
    linear = soft + (sharp - soft) * np.clip(luminance(sharp) / 0.015, 0, 1)[..., None]
    # The source is linear light, mostly below 0.05. Press down the even glow of the whole sky (the
    # toe), lift the rest, and let x / (1 + x) keep the bright bulge from clipping.
    light = luminance(linear)[..., None]
    toe = light**2 / (light**2 + 0.005**2)
    lifted = linear * toe * 14
    save("milky-way.jpg", (lifted / (1 + luminance(lifted)[..., None])) ** (1 / 1.7), 92)


def smooth_on_sphere(image: np.ndarray, sigma: float) -> np.ndarray:
    """Gaussian blur of `sigma` rows in every direction on the sphere: near the poles, where the map
    is stretched, it reaches over more columns. Continues across the left and right edge."""
    height, width = image.shape[:2]
    image = cv2.sepFilter2D(image, -1, np.ones(1), cv2.getGaussianKernel(int(sigma * 8) | 1, sigma))
    declination = (0.5 - (np.arange(height) + 0.5) / height) * np.pi
    columns = np.minimum(sigma / np.cos(declination), width / 4)[:, None, None]
    frequency = np.fft.rfftfreq(width)[None, :, None]
    gauss = np.exp(-2 * (np.pi * frequency * columns) ** 2)
    return np.maximum(np.fft.irfft(np.fft.rfft(image, axis=1) * gauss, width, axis=1), 0)


STEPS = {step.__name__: step for step in (
    earth_day, earth_night, earth_clouds, moon, sun, mercury, venus, mars, jupiter, saturn,
    saturn_ring, uranus, neptune, milky_way,
)}

if __name__ == "__main__":
    for name in sys.argv[1:] or STEPS:
        STEPS[name]()
