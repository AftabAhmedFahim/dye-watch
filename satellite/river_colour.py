"""Measure Buriganga colour from small Sentinel-2 Level-2A windows.

Run ``python river_colour.py --outline-only`` first and inspect the generated
16 December outline. Only run the normal command after that review.
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Callable, TypeVar

import matplotlib
import numpy as np
import planetary_computer
import rasterio
from pystac_client import Client
from rasterio.features import rasterize, shapes
from rasterio.warp import transform_bounds, transform_geom
from scipy import ndimage

matplotlib.use("Agg")
from matplotlib import pyplot as plt

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / "cache"
OUTLINE = ROOT / "pilot_stretch.geojson"
OUTLINE_PNG = ROOT / "output" / "pilot_stretch_2026-12-16.png"
STAC_URL = "https://planetarycomputer.microsoft.com/api/stac/v1"
COLLECTION = "sentinel-2-l2a"
BBOX = (90.40, 23.64, 90.47, 23.70)
START = "2026-10-01"
CLEAR_OUTLINE_DATE = "2026-12-16"
CREDIT = "Contains modified Copernicus Sentinel data 2026"
TILE = "46QBM"

# Postogola to Pagla, plus a comparable water strip immediately upstream.
STRETCH = ((90.421, 23.688), (90.447, 23.648))
UPSTREAM = ((90.405, 23.700), (90.423, 23.690))
T = TypeVar("T")


def retry(action: Callable[[], T], what: str, attempts: int = 4) -> T:
    """Retry transient STAC and HTTP range-read failures."""
    last_error: Exception | None = None
    for attempt in range(attempts):
        try:
            return action()
        except Exception as error:  # Network and GDAL errors do not share one type.
            last_error = error
            if attempt == attempts - 1:
                break
            wait = 2**attempt
            print(f"{what} failed ({error}); retrying in {wait}s")
            time.sleep(wait)
    raise RuntimeError(f"{what} failed after {attempts} attempts") from last_error


def item_tile(item: Any) -> str | None:
    """Planetary Computer omits s2:mgrs_tile on some current items."""
    property_tile = item.properties.get("s2:mgrs_tile")
    if property_tile:
        return property_tile
    match = re.search(r"_T(\d{2}[A-Z]{3})_", item.id)
    return match.group(1) if match else None


def search_items() -> list[Any]:
    """Find the low-listed-cloud Sentinel-2 scenes requested in the brief."""
    today = date.today().isoformat()

    def search() -> list[Any]:
        catalog = Client.open(STAC_URL)
        result = catalog.search(
            collections=[COLLECTION], bbox=BBOX, datetime=f"{START}/{today}",
            query={"eo:cloud_cover": {"lt": 10}},
        )
        return list(result.items())

    by_day: dict[str, Any] = {}
    for item in retry(search, "STAC search"):
        if item_tile(item) != TILE:
            continue
        day = item.datetime.date().isoformat()
        if day not in by_day or item.properties.get("eo:cloud_cover", 100) < by_day[day].properties.get("eo:cloud_cover", 100):
            by_day[day] = item
    return [by_day[day] for day in sorted(by_day)]


def reflectance(values: np.ndarray) -> np.ndarray:
    """Sentinel-2 L2A offset conversion; do this before every ratio."""
    return (values.astype(np.float32) - 1000.0) / 10000.0


def read_box(item: Any) -> tuple[dict[str, np.ndarray], Any]:
    """Read and cache B02/B03/B04/B08 for BBOX, never a full image."""
    day = item.datetime.date().isoformat()
    tile = item_tile(item) or TILE
    cached = CACHE / f"{day}-{tile}.npz"
    if cached.exists():
        loaded = np.load(cached)
        return ({band: loaded[band] for band in ("b02", "b03", "b04", "b08")}, rasterio.Affine(*loaded["transform"]))

    CACHE.mkdir(parents=True, exist_ok=True)
    signed = planetary_computer.sign(item)
    def fetch_band(band: str) -> tuple[str, np.ndarray, Any]:
        href = signed.assets[band.upper()].href

        def read_band() -> tuple[np.ndarray, Any]:
            # GDAL otherwise waits indefinitely on a broken HTTP range request.
            with rasterio.Env(GDAL_HTTP_CONNECTTIMEOUT="15", GDAL_HTTP_TIMEOUT="30"):
                with rasterio.open(href) as dataset:
                    bounds = transform_bounds("EPSG:4326", dataset.crs, *BBOX, densify_pts=21)
                    window = dataset.window(*bounds).round_offsets().round_lengths()
                    return dataset.read(1, window=window, boundless=True, fill_value=0), dataset.window_transform(window)

        data, transform = retry(read_band, f"{day} {band} window")
        return band, reflectance(data), transform

    # Bands are independent HTTP range reads; concurrency reduces wait time without
    # expanding the requested area or downloading a complete image.
    with ThreadPoolExecutor(max_workers=4) as executor:
        fetched = list(executor.map(fetch_band, ("b02", "b03", "b04", "b08")))
    arrays: dict[str, np.ndarray] = {}
    output_shape: tuple[int, int] | None = None
    output_transform: Any = None
    for band, data, transform in fetched:
        arrays[band] = data
        if output_shape is None:
            output_shape, output_transform = data.shape, transform
        elif data.shape != output_shape:
            raise RuntimeError(f"{day}: {band} grid does not match B02")
    np.savez_compressed(cached, **arrays, transform=np.array(output_transform))
    return arrays, output_transform


def largest_river_mask(green: np.ndarray, nir: np.ndarray) -> np.ndarray:
    denominator = green + nir
    ndwi = np.divide(green - nir, denominator, out=np.zeros_like(green), where=denominator != 0)
    water = ndimage.binary_fill_holes(ndimage.binary_closing((ndwi > 0) & (nir < 0.08), iterations=2))
    labels, count = ndimage.label(water)
    if count == 0:
        raise RuntimeError("No water pixels found for the river outline")
    sizes = np.bincount(labels.ravel())
    sizes[0] = 0
    return labels == sizes.argmax()


def save_outline(mask: np.ndarray, transform: Any) -> None:
    trimmed = ndimage.distance_transform_edt(mask) >= 4  # 40 m at 10 m pixels.
    features = []
    for geometry, value in shapes(trimmed.astype(np.uint8), mask=trimmed, transform=transform):
        if value:
            features.append({"type": "Feature", "properties": {"date": CLEAR_OUTLINE_DATE}, "geometry": transform_geom("EPSG:32646", "EPSG:4326", geometry)})
    if not features:
        raise RuntimeError("Bank trim removed all river pixels")
    OUTLINE.write_text(json.dumps({"type": "FeatureCollection", "features": features}, indent=2), encoding="utf-8")


def save_outline_preview(red: np.ndarray, green: np.ndarray, blue: np.ndarray, mask: np.ndarray) -> None:
    rgb = np.stack([red, green, blue], axis=-1)
    image = np.clip(rgb / 0.20 * 255, 0, 255).astype(np.uint8)
    edge = mask ^ ndimage.binary_erosion(mask)
    image[edge] = (255, 220, 0)
    OUTLINE_PNG.parent.mkdir(parents=True, exist_ok=True)
    with rasterio.open(OUTLINE_PNG, "w", driver="PNG", height=image.shape[0], width=image.shape[1], count=3, dtype="uint8") as png:
        png.write(np.moveaxis(image, -1, 0))


def make_outline(item: Any) -> None:
    bands, transform = read_box(item)
    mask = largest_river_mask(bands["b03"], bands["b08"])
    save_outline(mask, transform)
    trimmed = ndimage.distance_transform_edt(mask) >= 4
    save_outline_preview(bands["b04"], bands["b03"], bands["b02"], trimmed)


def load_outline(transform: Any, shape: tuple[int, int]) -> np.ndarray:
    collection = json.loads(OUTLINE.read_text(encoding="utf-8"))
    geometries = [feature["geometry"] for feature in collection["features"]]
    return rasterize([(transform_geom("EPSG:4326", "EPSG:32646", geometry), 1) for geometry in geometries], out_shape=shape, transform=transform).astype(bool)


def corridor_mask(shape: tuple[int, int], transform: Any, segment: tuple[tuple[float, float], tuple[float, float]]) -> np.ndarray:
    (x1, y1), (x2, y2) = segment
    dx, dy = x2 - x1, y2 - y1
    length = (dx * dx + dy * dy) ** 0.5
    ox, oy = -dy / length * 0.0045, dx / length * 0.0045  # about 500 m.
    polygon = {"type": "Polygon", "coordinates": [[(x1 + ox, y1 + oy), (x2 + ox, y2 + oy), (x2 - ox, y2 - oy), (x1 - ox, y1 - oy), (x1 + ox, y1 + oy)]]}
    return rasterize([(transform_geom("EPSG:4326", "EPSG:32646", polygon), 1)], out_shape=shape, transform=transform).astype(bool)


def median_ratio(values: dict[str, np.ndarray], pixels: np.ndarray) -> float:
    good = pixels & (values["b04"] > 0)
    if not good.any():
        raise RuntimeError("No valid red reflectance values")
    return float(np.median(values["b03"][good] / values["b04"][good]))


def compare_sections(values: dict[str, np.ndarray], water: np.ndarray, stretch: np.ndarray) -> list[int]:
    river_ratio, river_blue = median_ratio(values, water), float(np.median(values["b02"][water]))
    rows, cols = np.where(stretch)
    flagged: list[int] = []
    for section, positions in enumerate(np.array_split(np.argsort(cols), 8), start=1):
        section_mask = np.zeros_like(water)
        section_mask[rows[positions], cols[positions]] = True
        if abs(median_ratio(values, section_mask) - river_ratio) > 0.10 and float(np.median(values["b02"][section_mask])) <= river_blue * 1.15:
            flagged.append(section)
    return flagged


def compare_reference(points: list[dict[str, Any]]) -> None:
    with (ROOT / "reference" / "buriganga_colour_timeline.csv").open(newline="", encoding="utf-8") as handle:
        expected = {row["date"]: row for row in csv.DictReader(handle)}
    for point in points:
        old = expected.get(point["date"])
        if old is None:
            print(f"{point['date']}: no 8-bit reference")
        elif point["status"] != "used":
            print(f"{point['date']}: {point['status']} (reference: {old['status']})")
        else:
            ratio_difference = point["ratio"] - float(old["green_red_median"])
            upstream_difference = point["upstream"] - float(old["upstream_green_red_median"])
            print(f"{point['date']}: ratio {ratio_difference:+.3f}, upstream {upstream_difference:+.3f}")
            if max(abs(ratio_difference), abs(upstream_difference)) > 0.03:
                print("  investigate: full-resolution window differs from the 8-bit export by more than 0.03")


def save_matching_view(day: str, item: Any) -> None:
    """Save a true-colour view on the common fixed brightness scale for slides."""
    values, _ = read_box(item)
    image = np.clip(np.stack([values["b04"], values["b03"], values["b02"]], axis=-1) / 0.20, 0, 1)
    filename = ROOT / "output" / f"river_view_{day}.png"
    with rasterio.open(filename, "w", driver="PNG", height=image.shape[0], width=image.shape[1], count=3, dtype="uint8") as png:
        png.write(np.moveaxis((image * 255).astype(np.uint8), -1, 0))


def save_slide_chart(points: list[dict[str, Any]]) -> None:
    """Save the same two series used by the site chart for Aftab's slides."""
    used = [point for point in points if point["status"] == "used"]
    rejected = [point for point in points if point["status"] != "used"]
    fig, axis = plt.subplots(figsize=(10, 5), layout="constrained")
    axis.plot([point["date"] for point in used], [point["ratio"] for point in used], marker="o", color="#0f766e", label="Postogola to Pagla")
    axis.plot([point["date"] for point in used], [point["upstream"] for point in used], marker="o", color="#2563eb", label="Upstream")
    if rejected:
        y = min(min(point["ratio"] for point in used), min(point["upstream"] for point in used)) - 0.04
        axis.scatter([point["date"] for point in rejected], [y] * len(rejected), marker="x", s=70, color="#b91c1c", label="Rejected: haze")
    axis.set_ylabel("Median green / red ratio")
    axis.set_title("Buriganga river colour")
    axis.grid(axis="y", alpha=0.25)
    axis.legend()
    fig.autofmt_xdate(rotation=35, ha="right")
    fig.savefig(ROOT / "output" / "river_colour_chart.png", dpi=180)
    plt.close(fig)


def save_slide_numbers(points: list[dict[str, Any]]) -> None:
    used = [point for point in points if point["status"] == "used"]
    rejected = [point for point in points if point["status"] != "used"]
    lines = [
        f"Images found: {len(points)}",
        f"Used: {len(used)}",
        f"Rejected: {len(rejected)}",
        f"Factory stretch: {used[0]['date']} {used[0]['ratio']:.3f}; {used[-1]['date']} {used[-1]['ratio']:.3f}",
        f"Upstream: {used[0]['date']} {used[0]['upstream']:.3f}; {used[-1]['date']} {used[-1]['upstream']:.3f}",
        CREDIT,
    ]
    (ROOT / "output" / "slide_numbers.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")


def save_slide_artifacts(points: list[dict[str, Any]], items: list[Any]) -> None:
    ROOT.joinpath("output").mkdir(exist_ok=True)
    by_day = {item.datetime.date().isoformat(): item for item in items}
    for day in ("2026-11-11", "2026-12-21"):
        if day not in by_day:
            raise RuntimeError(f"Cannot make requested slide view: no Sentinel-2 item for {day}")
        save_matching_view(day, by_day[day])
    save_slide_chart(points)
    save_slide_numbers(points)


def measure(items: list[Any]) -> list[dict[str, Any]]:
    points: list[dict[str, Any]] = []
    for item in items:
        day = item.datetime.date().isoformat()
        values, transform = read_box(item)
        water = load_outline(transform, values["b02"].shape)
        kept = water & (values["b02"] < 0.10)  # Step 5: blue cloud/smoke/boat check.
        kept_share = float(kept.sum() / water.sum()) if water.any() else 0.0
        if kept_share < 0.50:
            points.append({"date": day, "status": "rejected_haze", "kept": round(kept_share, 3), "ratio": None, "upstream": None, "reason": "Fewer than 50% of saved river pixels remained after the blue haze check."})
            continue
        stretch, upstream = kept & corridor_mask(kept.shape, transform, STRETCH), kept & corridor_mask(kept.shape, transform, UPSTREAM)
        point: dict[str, Any] = {"date": day, "status": "used", "kept": round(kept_share, 3), "ratio": round(median_ratio(values, stretch), 3), "upstream": round(median_ratio(values, upstream), 3)}
        checks = compare_sections(values, kept, stretch)
        if checks:
            point["check_sections"] = checks
        points.append(point)
    return points


def main() -> int:
    parser = argparse.ArgumentParser(description="Measure Buriganga colour from Sentinel-2.")
    parser.add_argument("--out", default=str(ROOT.parent / "data" / "river_colour.json"), help="JSON file to write")
    parser.add_argument("--outline-only", action="store_true", help="make the 16 December outline and review PNG, then stop")
    args = parser.parse_args()
    items = search_items()
    clear = [item for item in items if item.datetime.date().isoformat() == CLEAR_OUTLINE_DATE]
    if not clear:
        raise RuntimeError("No under-10%-cloud Sentinel-2 image was found for 2026-12-16")
    if args.outline_only:
        make_outline(clear[0])
        print(f"Wrote {OUTLINE} and {OUTLINE_PNG}; ask Samia to approve the outline by eye before measuring dates.")
        return 0
    points = measure(items)
    output = Path(args.out)
    result = {"stretch": "Buriganga, Postogola to Pagla", "made_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"), "credit": CREDIT, "points": points}
    output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    compare_reference(points)
    save_slide_artifacts(points, items)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
