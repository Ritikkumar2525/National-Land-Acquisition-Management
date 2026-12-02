from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import json
import math
from pathlib import Path
import re
import ssl
from typing import Any

import httpx
from shapely.geometry import GeometryCollection, MultiPolygon, Polygon, shape
from shapely.ops import transform as shapely_transform
from shapely.validation import make_valid

from app.config import get_settings

BHUNAKSHA_BASE_URL = "https://maps.revenueharyana.gov.in/bhunakshaserver"
_EMSIGN_SSL_CA_G1_PEM = """-----BEGIN CERTIFICATE-----
MIIEgjCCA2qgAwIBAgIKIXrVixxxPAAgkTANBgkqhkiG9w0BAQsFADBnMQswCQYD
VQQGEwJJTjETMBEGA1UECxMKZW1TaWduIFBLSTElMCMGA1UEChMcZU11ZGhyYSBU
ZWNobm9sb2dpZXMgTGltaXRlZDEcMBoGA1UEAxMTZW1TaWduIFJvb3QgQ0EgLSBH
MTAeFw0xODAyMTgxODMwMDBaFw0zMzAyMTgxODMwMDBaMGYxCzAJBgNVBAYTAklO
MRMwEQYDVQQLEwplbVNpZ24gUEtJMSUwIwYDVQQKExxlTXVkaHJhIFRlY2hub2xv
Z2llcyBMaW1pdGVkMRswGQYDVQQDExJlbVNpZ24gU1NMIENBIC0gRzEwggEiMA0G
CSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQCU1fhvfUV6OJOhMHAzBZDvxxpa5bvT
S1x6S4rVQmP/+125Wj2gpxvtII2RyqXQFlZd3qAKMLgqgHGzeJcyjw6CXbzJHmri
liVGWmuLn/NUKjKJgP9zd6eGOHe6mT1WjB9ZZEFLsDYoXBthTwcHdLWK2quJrHgS
3hZiJnpkX+hmaY7DX89oUMI1uvCQaPljgTvtiR9vtmeg/GgyePX8K5EUMozX8ElR
DMWkzdFUYv0DVcSQcbN1R/IDhWW1vPHzU8kexAMO4B/E5sj6FGrAeMM36/uZ3AmF
4mt/0Ia2BKPsW/K2T3hkaNSTr2BKlUm6bRccONcNAyzyN258xcUcX+RJAgMBAAGj
ggEvMIIBKzAfBgNVHSMEGDAWgBT77w2GnrDj3am58SEXfz788HcrGjAdBgNVHQ4E
FgQUNNH3OTJFQEqZK32JaldprZWv4zcwDgYDVR0PAQH/BAQDAgEGMB0GA1UdJQQW
MBQGCCsGAQUFBwMBBggrBgEFBQcDAjA9BgNVHSAENjA0MDIGBFUdIAAwKjAoBggr
BgEFBQcCARYcaHR0cDovL3JlcG9zaXRvcnkuZW1zaWduLmNvbTASBgNVHRMBAf8E
CDAGAQH/AgEAMDIGCCsGAQUFBwEBBCYwJDAiBggrBgEFBQcwAYYWaHR0cDovL29j
c3AuZW1zaWduLmNvbTAzBgNVHR8ELDAqMCigJqAkhiJodHRwOi8vY3JsLmVtc2ln
bi5jb20/Um9vdENBRzEuY3JsMA0GCSqGSIb3DQEBCwUAA4IBAQAaBDZfBK+cP9Zk
lI7QN3mkpgD+mYfp/03P51cUNlfAFoYd1G/4lU468rg7JLTwqFXcDzcmrWt8lmdi
AMflxwLGeNObNS9RkpdiMDCdRItCHq00IMbbzj5rz+HSzAn6WsbLn9efn9WhO1MO
72d1SsEbVOTw/Z3sfPpWS8DSp91TRZuRKReVmD967QnsQGYNKUG6esTV73dOigHC
ndwglIXCUkaxTroFn7wT6Sqt9pklaqxBkEx/yzp0HxpZtC8uK6aOFx624S9yF8nk
6U7rbscn4kJYOF+0U9JshFkQ4+cx5kKd3cGNtmaTzemoZSGn+Aty6H6/oDPteLpE
cUPckzSa
-----END CERTIFICATE-----"""

_SERVICE_ROOT = Path(__file__).resolve().parent.parent.parent
_REPO_ROOT = _SERVICE_ROOT.parent

MIN_OVERLAP_SQM = 2.0
MIN_OVERLAP_FRACTION = 0.01

INSTITUTIONAL_KEYWORDS = (
    "नगर निगम",
    "ग्राम पंचायत",
    "सरकार",
    "मुश्तरका",
    "शामलात",
    "pwd",
    "nhai",
    "railways",
    "government",
    "panchayat",
    "municipal",
    "huda",
    "hsvp",
)


def resolve_data_dir() -> Path:
    for candidate in (_REPO_ROOT / "data", Path.cwd() / "data", _SERVICE_ROOT / "data"):
        if candidate.exists() and candidate.is_dir():
            return candidate.resolve()
    return (_REPO_ROOT / "data").resolve()


def _utm43n_to_wgs84(easting: float, northing: float) -> tuple[float, float]:
    """Approximate WGS84 conversion from UTM Zone 43N (EPSG:32643) meters."""
    a = 6378137.0
    e = 0.0818191908426215
    e1sq = 0.006739496742276434
    k0 = 0.9996
    x = easting - 500000.0
    y = northing
    m = y / k0
    mu = m / (a * (1 - e**2 / 4 - 3 * e**4 / 64 - 5 * e**6 / 256))
    e1 = (1 - math.sqrt(1 - e**2)) / (1 + math.sqrt(1 - e**2))
    phi1 = (
        mu
        + (3 * e1 / 2 - 27 * e1**3 / 32) * math.sin(2 * mu)
        + (21 * e1**2 / 16 - 55 * e1**4 / 32) * math.sin(4 * mu)
        + (151 * e1**3 / 96) * math.sin(6 * mu)
    )
    c1 = e1sq * math.cos(phi1) ** 2
    t1 = math.tan(phi1) ** 2
    n1 = a / math.sqrt(1 - (e * math.sin(phi1)) ** 2)
    r1 = a * (1 - e**2) / (1 - (e * math.sin(phi1)) ** 2) ** 1.5
    d = x / (n1 * k0)
    lat_rad = phi1 - (n1 * math.tan(phi1) / r1) * (
        d**2 / 2 - (5 + 3 * t1 + 10 * c1 - 4 * c1**2 - 9 * e1sq) * d**4 / 24
    )
    lon_rad = math.radians(75.0) + (
        d - (1 + 2 * t1 + c1) * d**3 / 6 + (5 - 2 * c1 + 28 * t1 - 3 * c1**2 + 8 * e1sq + 24 * t1**2) * d**5 / 120
    ) / math.cos(phi1)
    return (round(math.degrees(lon_rad), 7), round(math.degrees(lat_rad), 7))


def _disambiguate_vertex(v: dict[str, Any]) -> tuple[float, float] | None:
    try:
        vx = float(v["x"])
        vy = float(v["y"])
    except (KeyError, TypeError, ValueError):
        return None

    hint = str(v.get("order_hint") or "auto")
    if hint == "utm43n" or (abs(vx) > 1000.0 and abs(vy) > 1000.0):
        return _utm43n_to_wgs84(vx, vy)
    if hint == "lat_lon":
        return (vy, vx)
    if hint == "lon_lat":
        # Guard against rare swapped explicit inputs if unmistakably flipped inside India
        if 6.0 <= vx <= 38.0 and 68.0 <= vy <= 98.0:
            return (vy, vx)
        return (vx, vy)

    # Auto India bounding check: Lon in [68, 98], Lat in [6, 38]
    if 6.0 <= vx <= 38.0 and 68.0 <= vy <= 98.0:
        return (vy, vx)
    if 68.0 <= vx <= 98.0 and 6.0 <= vy <= 38.0:
        return (vx, vy)
    return None


def _close_ring(pts: list[tuple[float, float]]) -> list[tuple[float, float]]:
    deduped: list[tuple[float, float]] = []
    for lon, lat in pts:
        if not deduped or abs(deduped[-1][0] - lon) > 1e-7 or abs(deduped[-1][1] - lat) > 1e-7:
            deduped.append((lon, lat))
    if len(deduped) >= 2 and abs(deduped[0][0] - deduped[-1][0]) < 1e-7 and abs(deduped[0][1] - deduped[-1][1]) < 1e-7:
        deduped.pop()
    if len(deduped) < 3:
        return deduped
    return deduped + [deduped[0]]


def _metric_projectors(ref_lat_deg: float):
    ref_lat_rad = math.radians(ref_lat_deg)
    m_per_deg_lat = 111132.92
    m_per_deg_lng = 111412.84 * math.cos(ref_lat_rad) - 93.5 * math.cos(3 * ref_lat_rad)

    def to_meters(lon: float, lat: float, z: float | None = None):
        return (lon * m_per_deg_lng, lat * m_per_deg_lat)

    def to_wgs84(x: float, y: float, z: float | None = None):
        return (round(x / m_per_deg_lng, 7), round(y / m_per_deg_lat, 7))

    return to_meters, to_wgs84


def _extract_polygonal(geom, min_area: float = MIN_OVERLAP_SQM) -> Polygon | MultiPolygon | None:
    if geom.is_empty:
        return None
    if isinstance(geom, Polygon):
        return geom if geom.area >= min_area else None
    if isinstance(geom, MultiPolygon):
        polys = [p for p in geom.geoms if p.area >= min_area]
        if not polys:
            return None
        return polys[0] if len(polys) == 1 else MultiPolygon(polys)
    if isinstance(geom, GeometryCollection):
        polys = [g for g in geom.geoms if isinstance(g, Polygon) and g.area >= min_area]
        if not polys:
            return None
        return polys[0] if len(polys) == 1 else MultiPolygon(polys)
    return None


def _shapely_to_geojson(geom: Polygon | MultiPolygon) -> dict[str, Any]:
    if isinstance(geom, Polygon):
        rings = [[[round(x, 7), round(y, 7)] for x, y in geom.exterior.coords]]
        for interior in geom.interiors:
            rings.append([[round(x, 7), round(y, 7)] for x, y in interior.coords])
        return {"type": "Polygon", "coordinates": rings}
    coords = []
    for p in geom.geoms:
        rings = [[[round(x, 7), round(y, 7)] for x, y in p.exterior.coords]]
        for interior in p.interiors:
            rings.append([[round(x, 7), round(y, 7)] for x, y in interior.coords])
        coords.append(rings)
    return {"type": "MultiPolygon", "coordinates": coords}


def parse_owner_record(raw_owner: dict[str, Any], overlap_fraction: float, index: int) -> dict[str, Any]:
    name_raw = re.sub(r"\s+", " ", str(raw_owner.get("name") or "")).strip()
    share_raw = str(raw_owner.get("shareRaw") or "").strip()
    share_val = raw_owner.get("shareValue")
    share_unit = str(raw_owner.get("shareUnit") or "Marla").strip()

    low = name_raw.lower()
    is_institutional = any(kw in low for kw in INSTITUTIONAL_KEYWORDS)

    relation = "Primary Holder" if index == 0 else "Co-Owner"
    if "विधवा" in name_raw:
        relation = "Widow / Co-Owner"
    elif "पत्नी" in name_raw:
        relation = "Spouse / Co-Owner"
    elif "पुत्री" in name_raw:
        relation = "Daughter / Co-Owner"
    elif "पुत्र" in name_raw:
        relation = "Son / Co-Owner"

    if isinstance(share_val, (int, float)):
        acquired_share = round(float(share_val) * overlap_fraction, 4)
        share_text = f"{acquired_share:g} {share_unit} acquired ({round(overlap_fraction * 100, 1)}% overlap)"
    else:
        acquired_share = None
        share_text = share_raw or "Joint Recorded Holder"

    return {
        "name": name_raw or f"Recorded Holder {index + 1}",
        "relation": relation,
        "shareRaw": share_raw or None,
        "shareValue": float(share_val) if isinstance(share_val, (int, float)) else None,
        "acquiredShareValue": acquired_share,
        "shareUnit": share_unit,
        "occupationSkill": share_text,
        "isInstitutional": is_institutional,
    }


@lru_cache(maxsize=2)
def _load_villages_index(data_dir_str: str) -> list[dict[str, Any]]:
    idx_path = Path(data_dir_str) / "villages_index.json"
    if not idx_path.exists():
        return []
    payload = json.loads(idx_path.read_text(encoding="utf-8"))
    return payload.get("villages") or []


@lru_cache(maxsize=32)
def _load_village_file(data_dir_str: str, gis_code: str) -> dict[str, Any] | None:
    v_path = Path(data_dir_str) / "villages" / f"{gis_code}.json"
    if not v_path.exists():
        return None
    return json.loads(v_path.read_text(encoding="utf-8"))


def _wgs84_to_utm43n(lon_deg: float, lat_deg: float) -> tuple[float, float]:
    a = 6378137.0
    f = 1.0 / 298.257223563
    e2 = 2.0 * f - f * f
    ep2 = e2 / (1.0 - e2)
    k0 = 0.9996
    lon0 = math.radians(75.0)
    phi = math.radians(lat_deg)
    lam = math.radians(lon_deg)
    sin_phi = math.sin(phi)
    cos_phi = math.cos(phi)
    tan_phi = math.tan(phi)
    n = a / math.sqrt(1.0 - e2 * sin_phi**2)
    t = tan_phi**2
    c = ep2 * cos_phi**2
    a_coef = cos_phi * (lam - lon0)
    m = a * (
        (1.0 - e2 / 4.0 - 3.0 * e2**2 / 64.0 - 5.0 * e2**3 / 256.0) * phi
        - (3.0 * e2 / 8.0 + 3.0 * e2**2 / 32.0 + 45.0 * e2**3 / 1024.0) * math.sin(2.0 * phi)
        + (15.0 * e2**2 / 256.0 + 45.0 * e2**3 / 1024.0) * math.sin(4.0 * phi)
        - (35.0 * e2**3 / 3072.0) * math.sin(6.0 * phi)
    )
    easting = 500000.0 + k0 * n * (
        a_coef
        + ((1.0 - t + c) * a_coef**3) / 6.0
        + ((5.0 - 18.0 * t + t**2 + 72.0 * c - 58.0 * ep2) * a_coef**5) / 120.0
    )
    northing = k0 * (
        m
        + n
        * tan_phi
        * (
            a_coef**2 / 2.0
            + ((5.0 - t + 9.0 * c + 4.0 * c**2) * a_coef**4) / 24.0
            + ((61.0 - 58.0 * t + t**2 + 600.0 * c - 330.0 * ep2) * a_coef**6) / 720.0
        )
    )
    return (round(easting, 4), round(northing, 4))


def _parse_plot_info_text(raw_text: str) -> tuple[float | None, list[dict[str, Any]]]:
    raw = (raw_text or "").strip()
    if not raw or raw.startswith("{"):
        return None, []
    area_match = re.search(r"Total\s+Area\s*:\s*([0-9.]+)\s*\(([^)]+)\)", raw, re.IGNORECASE)
    area_acres = round(float(area_match.group(1)) / 160.0, 4) if area_match else None
    owners: list[dict[str, Any]] = []
    owners_match = re.search(r"Owners\s*:\s*([\s\S]*)$", raw, re.IGNORECASE)
    if owners_match:
        parts = re.split(r"(?<=\))\s*,\s*", owners_match.group(1).strip())
        for part in parts:
            t = part.strip()
            if not t:
                continue
            m = re.match(r"^(.*?)\(([^()]+)\)\s*$", t)
            if m:
                share_raw = m.group(2).strip()
                sm = re.search(r":\s*([0-9.]+)\s*(.*)$", share_raw)
                owners.append(
                    {
                        "name": m.group(1).strip(),
                        "shareRaw": share_raw,
                        "shareValue": float(sm.group(1)) if sm else None,
                        "shareUnit": sm.group(2).strip() if sm and sm.group(2).strip() else None,
                    }
                )
            else:
                owners.append({"name": t, "shareRaw": None, "shareValue": None, "shareUnit": None})
    return area_acres, owners


def _fetch_live_bhunaksha_direct(
    bbox: list[float],
    max_plots: int,
    uncached_gis_codes: set[str],
) -> list[dict[str, Any]]:
    """Direct HTTPS fallback to maps.revenueharyana.gov.in when Next.js server is offline."""
    data_dir_str = str(resolve_data_dir())
    all_villages = {str(v.get("gisCode")): v for v in _load_villages_index(data_dir_str) if v.get("gisCode")}
    ssl_ctx = ssl.create_default_context()
    ssl_ctx.load_verify_locations(cadata=_EMSIGN_SSL_CA_G1_PEM)

    features: list[dict[str, Any]] = []
    seen_keys: set[str] = set()
    q_min_lon, q_min_lat, q_max_lon, q_max_lat = bbox

    with httpx.Client(timeout=15.0, verify=ssl_ctx) as client:
        for gc in sorted(uncached_gis_codes)[:4]:
            if len(features) >= max_plots:
                break
            vmeta = all_villages.get(gc) or {}
            vb = vmeta.get("bboxWgs84")
            if isinstance(vb, list) and len(vb) == 4:
                i_min_lon = max(q_min_lon, vb[0])
                i_min_lat = max(q_min_lat, vb[1])
                i_max_lon = min(q_max_lon, vb[2])
                i_max_lat = min(q_max_lat, vb[3])
            else:
                i_min_lon, i_min_lat, i_max_lon, i_max_lat = q_min_lon, q_min_lat, q_max_lon, q_max_lat
            if not (i_max_lon > i_min_lon and i_max_lat > i_min_lat):
                continue

            grid = 6
            coords_utm: list[tuple[float, float]] = []
            for gx in range(grid):
                lon = i_min_lon + ((gx + 0.5) / grid) * (i_max_lon - i_min_lon)
                for gy in range(grid):
                    lat = i_min_lat + ((gy + 0.5) / grid) * (i_max_lat - i_min_lat)
                    coords_utm.append(_wgs84_to_utm43n(lon, lat))

            def _hit_xy(pt: tuple[float, float]) -> dict[str, Any] | None:
                try:
                    r = client.post(
                        f"{BHUNAKSHA_BASE_URL}/MapInfo/getPlotAtXY",
                        data={"giscode": gc, "x": str(pt[0]), "y": str(pt[1]), "plotno": ""},
                    )
                    if r.status_code == 200:
                        d = r.json()
                        if isinstance(d, dict) and d.get("kide") and d.get("id"):
                            return d
                except Exception:
                    return None
                return None

            with ThreadPoolExecutor(max_workers=12) as pool:
                xy_hits = list(pool.map(_hit_xy, coords_utm))

            discovered: dict[str, dict[str, Any]] = {}
            for hit in xy_hits:
                if not hit:
                    continue
                pno = str(hit["kide"])
                if f"{gc}:{pno}" not in seen_keys and pno not in discovered:
                    discovered[pno] = hit

            if not discovered:
                continue

            comp_map: dict[str, dict[str, Any]] = {}
            try:
                rcmp = client.post(f"{BHUNAKSHA_BASE_URL}/Reports/mapAndRORAreaComparisonList?gisCode={gc}", json={})
                if rcmp.status_code == 200 and isinstance(rcmp.json(), list):
                    for row in rcmp.json():
                        if isinstance(row, dict) and row.get("mapPlotNo"):
                            comp_map[str(row["mapPlotNo"])] = row
            except Exception:
                pass

            poly_cache_geoms: dict[str, dict[str, Any]] = {}
            poly_path = Path(data_dir_str) / "polygons" / f"{gc}.json"
            if poly_path.exists():
                try:
                    pdata = json.loads(poly_path.read_text(encoding="utf-8"))
                    pmap = pdata.get("polygons") if isinstance(pdata.get("polygons"), dict) else pdata
                    if isinstance(pmap, dict):
                        for pkey, pentry in pmap.items():
                            if isinstance(pentry, dict) and pentry.get("geometry"):
                                poly_cache_geoms[str(pkey)] = pentry["geometry"]
                except Exception:
                    pass

            target_items = list(discovered.items())[: max(0, max_plots - len(features))]

            def _fetch_info(item: tuple[str, dict[str, Any]]) -> tuple[str, dict[str, Any], float | None, list[dict[str, Any]]]:
                pno, bbox_hit = item
                area_ac = None
                owners: list[dict[str, Any]] = []
                try:
                    ri = client.post(
                        f"{BHUNAKSHA_BASE_URL}/MapInfo/getPlotInfo",
                        json={"gisCode": gc, "plotNo": pno},
                    )
                    if ri.status_code == 200:
                        area_ac, owners = _parse_plot_info_text(ri.text)
                except Exception:
                    pass
                return pno, bbox_hit, area_ac, owners

            with ThreadPoolExecutor(max_workers=12) as pool:
                enriched = list(pool.map(_fetch_info, target_items))

            for pno, bbox_hit, info_acres, owners in enriched:
                seen_keys.add(f"{gc}:{pno}")
                cmp_row = comp_map.get(pno) or {}
                map_area = cmp_row.get("mapPlotArea")
                ror_area = cmp_row.get("rorPlotArea")
                mismatch = bool(ror_area and map_area and ror_area != "NA" and ror_area != map_area)
                geom = poly_cache_geoms.get(pno)
                if not geom:
                    sw = _utm43n_to_wgs84(float(bbox_hit["minx"]), float(bbox_hit["miny"]))
                    se = _utm43n_to_wgs84(float(bbox_hit["maxx"]), float(bbox_hit["miny"]))
                    ne = _utm43n_to_wgs84(float(bbox_hit["maxx"]), float(bbox_hit["maxy"]))
                    nw = _utm43n_to_wgs84(float(bbox_hit["minx"]), float(bbox_hit["maxy"]))
                    geom = {"type": "Polygon", "coordinates": [[[sw[0], sw[1]], [se[0], se[1]], [ne[0], ne[1]], [nw[0], nw[1]], [sw[0], sw[1]]]]}
                features.append(
                    {
                        "type": "Feature",
                        "properties": {
                            "gisCode": gc,
                            "plotNo": pno,
                            "villageName": str(vmeta.get("villageName") or ""),
                            "tehsilName": str(vmeta.get("tehsilName") or ""),
                            "districtName": str(vmeta.get("districtName") or ""),
                            "areaAcres": info_acres,
                            "mapPlotArea": map_area,
                            "rorPlotArea": ror_area,
                            "areaMismatch": mismatch,
                            "owners": owners,
                        },
                        "geometry": geom,
                    }
                )
    return features


def _fetch_live_bhunaksha_plots(
    bbox: list[float],
    max_plots: int,
    uncached_gis_codes: set[str],
) -> list[dict[str, Any]]:
    """Fallback to Next.js /api/bhunaksha/select-portion or directly to Bhunaksha upstream."""
    if not uncached_gis_codes:
        return []
    base = get_settings().next_app_url.rstrip("/")
    url = f"{base}/api/bhunaksha/select-portion"
    try:
        with httpx.Client(timeout=18.0) as client:
            resp = client.get(
                url,
                params={
                    "bbox": ",".join(f"{c:.7f}" for c in bbox),
                    "gridSize": "6",
                    "maxPlots": str(max_plots),
                    "resolvePolygons": "true",
                    "includeLive": "true",
                },
            )
            if resp.status_code == 200:
                payload = resp.json()
                features = (payload.get("plotsGeoJson") or {}).get("features") or []
                return [
                    f
                    for f in features
                    if str((f.get("properties") or {}).get("gisCode") or "") in uncached_gis_codes
                    and f.get("geometry")
                ]
    except Exception:
        pass
    return _fetch_live_bhunaksha_direct(bbox, max_plots, uncached_gis_codes)


def _intersect_and_record_plot(
    *,
    plot_wgs: Any,
    gis_code: str,
    plot_no: str,
    village_name: str,
    tehsil_name: str,
    district_name: str,
    area_acres_raw: Any,
    map_plot_area: Any,
    ror_plot_area: Any,
    area_mismatch: bool,
    raw_owners: list[dict[str, Any]],
    corridor_poly_m: Polygon | MultiPolygon,
    to_meters: Any,
    to_wgs84: Any,
    stakeholder_map: dict[str, dict[str, Any]],
) -> dict[str, Any] | None:
    if not plot_wgs.is_valid:
        plot_wgs = make_valid(plot_wgs)
    plot_m = shapely_transform(to_meters, plot_wgs)
    if plot_m.is_empty or plot_m.area <= 0:
        return None

    inter_m = _extract_polygonal(corridor_poly_m.intersection(plot_m))
    if inter_m is None:
        return None

    overlap_fraction = round(min(1.0, max(0.0, inter_m.area / plot_m.area)), 4)
    if overlap_fraction < MIN_OVERLAP_FRACTION:
        return None

    full_plot_acres = float(area_acres_raw or round(plot_m.area / 4046.8564224, 4))
    acquired_acres = round(max(0.0001, full_plot_acres * overlap_fraction), 4)

    inter_wgs = shapely_transform(to_wgs84, inter_m)
    inter_poly_part = _extract_polygonal(inter_wgs, min_area=1e-13)
    if inter_poly_part is None:
        return None

    centroid_pt = inter_poly_part.centroid
    parsed_owners = [
        parse_owner_record(own, overlap_fraction, idx)
        for idx, own in enumerate(raw_owners)
    ]
    parsed_owners.sort(key=lambda o: o.get("shareValue") or 0.0, reverse=True)

    private_owners = [o for o in parsed_owners if not o["isInstitutional"]]
    is_institutional = len(parsed_owners) > 0 and len(private_owners) == 0

    if parsed_owners:
        lead = parsed_owners[0]["name"]
        primary_owner = f"{lead} (+{len(parsed_owners) - 1} co-sharers)" if len(parsed_owners) > 1 else lead
    else:
        primary_owner = village_name or "Recorded Landholder"

    for own in private_owners:
        norm_key = re.sub(r"\s+", " ", own["name"]).strip()
        existing = stakeholder_map.get(norm_key)
        if existing:
            existing["plotCount"] += 1
            existing["acquiredAcres"] = round(existing["acquiredAcres"] + acquired_acres, 4)
            existing["plots"].append(plot_no)
        else:
            stakeholder_map[norm_key] = {
                "name": norm_key,
                "villageName": village_name,
                "plotCount": 1,
                "acquiredAcres": acquired_acres,
                "plots": [plot_no],
            }

    return {
        "gisCode": gis_code,
        "plotNo": plot_no,
        "surveyNumber": f"{gis_code}:{plot_no}",
        "villageName": village_name,
        "tehsilName": tehsil_name,
        "districtName": district_name,
        "landType": "Commercial" if is_institutional else "Agricultural",
        "areaAcres": acquired_acres,
        "fullPlotAcres": round(full_plot_acres, 4),
        "overlapFraction": overlap_fraction,
        "mapPlotArea": map_plot_area,
        "rorPlotArea": ror_plot_area,
        "areaMismatch": area_mismatch,
        "ownerName": primary_owner,
        "isInstitutional": is_institutional,
        "owners": parsed_owners,
        "familyHeadName": private_owners[0]["name"] if private_owners else None,
        "familyMembers": [
            {
                "name": o["name"],
                "relation": o["relation"],
                "occupationSkill": o["occupationSkill"],
            }
            for o in private_owners
        ],
        "geometryGeojson": _shapely_to_geojson(inter_poly_part),
        "fullPlotGeojson": _shapely_to_geojson(plot_wgs) if isinstance(plot_wgs, (Polygon, MultiPolygon)) else None,
        "centroidLng": round(centroid_pt.x, 7),
        "centroidLat": round(centroid_pt.y, 7),
    }


def match_corridor_against_data_json(
    raw_vertices: list[dict[str, Any]],
    *,
    max_plots: int = 150,
) -> dict[str, Any]:
    """
    Normalize polygon corner coordinates from an uploaded document, clip intersecting
    cadastral plots from data/villages_index.json & data/villages/*.json in planar metric
    coordinates, calculate exact acquired overlap fractions, and extract recorded landowners.
    """
    warnings: list[str] = []
    coords: list[tuple[float, float]] = []
    normalized_vertices: list[dict[str, Any]] = []

    for idx, v in enumerate(raw_vertices, start=1):
        pt = _disambiguate_vertex(v)
        if pt is None:
            warnings.append(f"Skipped invalid or out-of-bounds vertex #{idx}: {v}")
            continue
        coords.append(pt)
        normalized_vertices.append(
            {
                "label": v.get("label") or f"Corner {idx}",
                "lon": pt[0],
                "lat": pt[1],
                "page": v.get("page"),
            }
        )

    closed_ring = _close_ring(coords)
    if len(closed_ring) < 4:
        return {
            "hasPolygon": False,
            "geometryValid": False,
            "warnings": warnings or ["Need at least 3 distinct corner coordinates to form a polygon."],
            "corridorGeojson": None,
            "vertices": normalized_vertices,
            "corridorAcres": 0.0,
            "bbox": None,
            "matchedParcels": [],
            "uncachedVillages": [],
            "deduplicatedStakeholders": [],
        }

    corridor_poly_wgs = Polygon(closed_ring)
    geometry_valid = bool(corridor_poly_wgs.is_valid and not corridor_poly_wgs.is_empty)
    if not corridor_poly_wgs.is_valid:
        warnings.append("Uploaded polygon had self-intersection; repaired automatically using make_valid().")
        repaired = make_valid(corridor_poly_wgs)
        poly_only = _extract_polygonal(repaired, min_area=1e-13)
        if poly_only is None:
            return {
                "hasPolygon": False,
                "geometryValid": False,
                "warnings": warnings,
                "corridorGeojson": None,
                "vertices": normalized_vertices,
                "corridorAcres": 0.0,
                "bbox": None,
                "matchedParcels": [],
                "uncachedVillages": [],
                "deduplicatedStakeholders": [],
            }
        corridor_poly_wgs = poly_only

    c_min_lon, c_min_lat, c_max_lon, c_max_lat = corridor_poly_wgs.bounds
    ref_lat = (c_min_lat + c_max_lat) / 2.0
    to_meters, to_wgs84 = _metric_projectors(ref_lat)
    corridor_poly_m = shapely_transform(to_meters, corridor_poly_wgs)
    corridor_acres = round(corridor_poly_m.area / 4046.8564224, 4)

    data_dir_str = str(resolve_data_dir())
    all_villages = _load_villages_index(data_dir_str)
    intersecting_villages = []
    for v in all_villages:
        vb = v.get("bboxWgs84")
        if not isinstance(vb, list) or len(vb) != 4:
            continue
        if not (vb[2] < c_min_lon or vb[0] > c_max_lon or vb[3] < c_min_lat or vb[1] > c_max_lat):
            intersecting_villages.append(v)

    matched_parcels: list[dict[str, Any]] = []
    uncached_villages: list[dict[str, str]] = []
    stakeholder_map: dict[str, dict[str, Any]] = {}

    for v in intersecting_villages:
        gis_code = str(v.get("gisCode") or "")
        if not gis_code:
            continue
        v_data = _load_village_file(data_dir_str, gis_code)
        if not v_data:
            uncached_villages.append(
                {
                    "gisCode": gis_code,
                    "villageName": str(v.get("villageName") or ""),
                    "tehsilName": str(v.get("tehsilName") or ""),
                    "districtName": str(v.get("districtName") or ""),
                }
            )
            continue

        saved_geoms: dict[str, dict[str, Any]] = {}
        for gf in (v_data.get("geojson") or {}).get("features") or []:
            if gf.get("geometry"):
                if gf.get("id"):
                    saved_geoms[str(gf["id"])] = gf["geometry"]
                pno = (gf.get("properties") or {}).get("plotNo")
                if pno:
                    saved_geoms[str(pno)] = gf["geometry"]

        poly_cache_geoms: dict[str, dict[str, Any]] = {}
        poly_cache_path = Path(data_dir_str) / "polygons" / f"{gis_code}.json"
        if poly_cache_path.exists():
            try:
                poly_cache_data = json.loads(poly_cache_path.read_text(encoding="utf-8"))
                if isinstance(poly_cache_data, dict):
                    polygons_map = poly_cache_data.get("polygons") if isinstance(poly_cache_data.get("polygons"), dict) else poly_cache_data
                    for pno_key, entry in polygons_map.items():
                        if isinstance(entry, dict) and entry.get("geometry"):
                            poly_cache_geoms[str(pno_key)] = entry["geometry"]
            except Exception:
                pass

        for plot in v_data.get("plots") or []:
            w84 = plot.get("wgs84") or {}
            pb = w84.get("bbox")
            if not isinstance(pb, list) or len(pb) != 4:
                continue
            if pb[2] < c_min_lon or pb[0] > c_max_lon or pb[3] < c_min_lat or pb[1] > c_max_lat:
                continue

            plot_no = str(plot.get("plotNo") or "")
            plot_id = str(plot.get("plotId") or "")
            raw_geom = poly_cache_geoms.get(plot_no) or saved_geoms.get(plot_no) or saved_geoms.get(plot_id)

            try:
                if raw_geom:
                    plot_wgs = shape(raw_geom)
                else:
                    corners = w84.get("cornersList") or []
                    ring = _close_ring([(float(c[0]), float(c[1])) for c in corners])
                    if len(ring) < 4:
                        continue
                    plot_wgs = Polygon(ring)
            except Exception:
                continue

            record = _intersect_and_record_plot(
                plot_wgs=plot_wgs,
                gis_code=gis_code,
                plot_no=plot_no,
                village_name=str(plot.get("villageName") or v.get("villageName") or ""),
                tehsil_name=str(plot.get("tehsilName") or v.get("tehsilName") or ""),
                district_name=str(plot.get("districtName") or v.get("districtName") or ""),
                area_acres_raw=plot.get("areaAcres"),
                map_plot_area=plot.get("mapPlotArea"),
                ror_plot_area=plot.get("rorPlotArea"),
                area_mismatch=bool(plot.get("areaMismatch")),
                raw_owners=plot.get("owners") or [],
                corridor_poly_m=corridor_poly_m,
                to_meters=to_meters,
                to_wgs84=to_wgs84,
                stakeholder_map=stakeholder_map,
            )
            if record is not None:
                matched_parcels.append(record)
            if len(matched_parcels) >= max_plots:
                break
        if len(matched_parcels) >= max_plots:
            break

    # Live BhuNaksha fallback for any intersecting villages not present in data/villages/*.json
    if uncached_villages and len(matched_parcels) < max_plots:
        uncached_codes = {v["gisCode"] for v in uncached_villages if v.get("gisCode")}
        live_features = _fetch_live_bhunaksha_plots(
            [c_min_lon, c_min_lat, c_max_lon, c_max_lat],
            max_plots - len(matched_parcels),
            uncached_codes,
        )
        resolved_live_codes: set[str] = set()
        for feat in live_features:
            props = feat.get("properties") or {}
            gis_code = str(props.get("gisCode") or "")
            plot_no = str(props.get("plotNo") or "")
            if not gis_code or not plot_no:
                continue
            try:
                plot_wgs = shape(feat["geometry"])
            except Exception:
                continue
            owners_raw = props.get("owners")
            if isinstance(owners_raw, str):
                try:
                    owners_raw = json.loads(owners_raw)
                except Exception:
                    owners_raw = []
            record = _intersect_and_record_plot(
                plot_wgs=plot_wgs,
                gis_code=gis_code,
                plot_no=plot_no,
                village_name=str(props.get("villageName") or ""),
                tehsil_name=str(props.get("tehsilName") or ""),
                district_name=str(props.get("districtName") or ""),
                area_acres_raw=props.get("areaAcres"),
                map_plot_area=props.get("mapPlotArea"),
                ror_plot_area=props.get("rorPlotArea"),
                area_mismatch=bool(props.get("areaMismatch")),
                raw_owners=owners_raw if isinstance(owners_raw, list) else [],
                corridor_poly_m=corridor_poly_m,
                to_meters=to_meters,
                to_wgs84=to_wgs84,
                stakeholder_map=stakeholder_map,
            )
            if record is not None:
                matched_parcels.append(record)
                resolved_live_codes.add(gis_code)
            if len(matched_parcels) >= max_plots:
                break
        if resolved_live_codes:
            uncached_villages = [v for v in uncached_villages if v.get("gisCode") not in resolved_live_codes]

    return {
        "hasPolygon": True,
        "geometryValid": geometry_valid,
        "warnings": warnings,
        "corridorGeojson": _shapely_to_geojson(corridor_poly_wgs) if isinstance(corridor_poly_wgs, (Polygon, MultiPolygon)) else None,
        "vertices": normalized_vertices,
        "corridorAcres": corridor_acres,
        "bbox": [round(c_min_lon, 7), round(c_min_lat, 7), round(c_max_lon, 7), round(c_max_lat, 7)],
        "matchedParcels": matched_parcels,
        "uncachedVillages": uncached_villages,
        "deduplicatedStakeholders": sorted(stakeholder_map.values(), key=lambda x: x["plotCount"], reverse=True),
    }
