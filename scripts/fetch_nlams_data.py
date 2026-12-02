#!/usr/bin/env python3
"""
Unified Haryana Revenue WebGIS & NLAMS Local Storage Extractor.

Fetches:
  1. Complete Haryana administrative hierarchy (all 23 districts, 143 tehsils,
     7,104 village summaries, derived GIS layers, and dashboard metrics) into:
       - data/index.json
       - data/districts.json
       - data/all_villages_summary.json
  2. Full tehsil, village, Map-vs-ROR discrepancy reports, AND per-plot land owners
     + 4-corner WGS84 [lon, lat] bounds + GeoJSON FeatureCollections for target
     tehsil(s) (default: 05,026 Gurugram) into:
       - data/<distCode>_<distSlug>__<tehsilCode>_<tehsilSlug>.json
       - data/villages/<gisCode>.json
       - data/nlams/parcels.json
       - data/nlams/discrepancies.json

Designed for 100% local storage consumption so the Next.js app never needs to call
maps.revenueharyana.gov.in at runtime.
"""

import argparse
import datetime
import hashlib
import http.client
import json
import math
import os
import re
import ssl
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

HOST = "maps.revenueharyana.gov.in"
BASE_PREFIX = "/bhunakshaserver"
SOURCE_URL = "https://maps.revenueharyana.gov.in/home"
API_BASE_URL = f"https://{HOST}{BASE_PREFIX}"

AIA_INTERMEDIATE_URL = "http://repository.emsign.com/certs/emSignSSLCAG1.crt"
AIA_INTERMEDIATE_DER_SHA256 = "47b2efbc3670e7db4b41f22c51fc02ee84fb2dbf3082a49f2c2688122e9210a1"
SYSTEM_CA_FILE = "/etc/ssl/cert.pem"
DEFAULT_CA_BUNDLE = "/tmp/ca_bundle.pem"

WMS_CONFIG = {
    "tileUrl": f"{API_BASE_URL}/WMS/tile",
    "wmsUrl": f"{API_BASE_URL}/WMS",
    "layers": {
        "villageMap": {"LAYERS": "VILLAGE_MAP", "STYLES": "VILLAGE_MAP", "transparent": True},
        "villageMapTransparent": {
            "LAYERS": "VILLAGE_MAP",
            "STYLES": "VILLAGE_MAP_TRANSPARENT",
            "transparent": True,
        },
        "plotSelection": {"LAYERS": "PLOT_LIST", "STYLES": "PLOT_SELECTION", "transparent": True},
        "derivedLayer": {"LAYERS": "DERIVED_LAYER"},
        "overlayLayer": {"LAYERS": "OVERLAY_LAYER"},
        "sameOwnerPlotList": {"LAYERS": "SAME_OWNER_PLOT_LIST", "STYLES": "OWNER_PLOTS"},
        "stateBoundary": {"LAYERS": "STATE_BOUNDARY", "STYLES": "STATE_BOUNDARY", "transparent": True},
    },
    "baseLayers": {
        "bhuvanSatellite": "https://bhuvan-ras2.nrsc.gov.in/tilecache/tilecache.py/1.0.0/bhuvan_imagery2/{z}/{x}/{y}.jpg",
        "bhuvanLabelsWms": "https://bhuvan-vec1.nrsc.gov.in/bhuvan/gwc/service/wms",
    },
}

_tls = threading.local()


def ensure_ca_bundle(bundle_path: str = DEFAULT_CA_BUNDLE) -> str:
    """Ensure a CA bundle combining system roots and verified emSign SSL CA - G1 exists."""
    p = Path(bundle_path)
    if p.exists() and p.stat().st_size > 10000:
        return str(p)

    der_bytes = urllib.request.urlopen(AIA_INTERMEDIATE_URL, timeout=20).read()
    digest = hashlib.sha256(der_bytes).hexdigest()
    if digest != AIA_INTERMEDIATE_DER_SHA256:
        raise RuntimeError(
            f"Unexpected SHA-256 for emSign intermediate cert: {digest} != {AIA_INTERMEDIATE_DER_SHA256}"
        )

    tmp_der = Path("/tmp/emSignSSLCAG1.der")
    tmp_pem = Path("/tmp/emSignSSLCAG1.pem")
    tmp_der.write_bytes(der_bytes)
    subprocess.check_call(
        ["openssl", "x509", "-inform", "DER", "-in", str(tmp_der), "-out", str(tmp_pem)]
    )

    sys_roots = Path(SYSTEM_CA_FILE).read_text(encoding="utf-8", errors="ignore")
    inter_pem = tmp_pem.read_text(encoding="utf-8", errors="ignore")
    p.write_text(sys_roots + "\n" + inter_pem, encoding="utf-8")
    return str(p)


class HttpClient:
    """Thread-safe HTTP/1.1 keep-alive client with retries and strict TLS verification."""

    def __init__(self, ca_bundle: str, timeout: int = 45, max_retries: int = 6):
        self.ctx = ssl.create_default_context(cafile=ca_bundle)
        self.timeout = timeout
        self.max_retries = max_retries

    def _get_conn(self) -> http.client.HTTPSConnection:
        conn = getattr(_tls, "conn", None)
        if conn is None:
            conn = http.client.HTTPSConnection(HOST, 443, context=self.ctx, timeout=self.timeout)
            _tls.conn = conn
        return conn

    def _reset_conn(self) -> None:
        conn = getattr(_tls, "conn", None)
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
            _tls.conn = None

    def request(
        self,
        method: str,
        path: str,
        form: Optional[Dict[str, Any]] = None,
        params: Optional[Dict[str, Any]] = None,
        json_body: Any = None,
    ) -> Tuple[int, Any]:
        url_path = BASE_PREFIX + path
        if params:
            url_path += ("&" if "?" in url_path else "?") + urllib.parse.urlencode(params)

        headers: Dict[str, str] = {"Connection": "keep-alive"}
        if form is not None:
            body: Optional[str] = urllib.parse.urlencode(form)
            headers["Content-Type"] = "application/x-www-form-urlencoded;charset=UTF-8"
        elif json_body is not None:
            body = json.dumps(json_body)
            headers["Content-Type"] = "application/json"
        else:
            body = "" if method == "POST" else None

        last_err: Optional[str] = None
        for attempt in range(self.max_retries):
            try:
                conn = self._get_conn()
                conn.request(method, url_path, body=body, headers=headers)
                resp = conn.getresponse()
                raw = resp.read().decode("utf-8", errors="replace")
                conn_hdr = (resp.getheader("Connection") or "").lower()
                if resp.status >= 500 or conn_hdr == "close":
                    self._reset_conn()
                if resp.status == 200:
                    stripped = raw.strip()
                    if stripped.startswith(("[", "{")):
                        return resp.status, json.loads(stripped)
                    return resp.status, raw
                if resp.status in (429, 502, 503, 504) and attempt < self.max_retries - 1:
                    time.sleep(0.4 * (2**attempt))
                    continue
                return resp.status, raw
            except Exception as exc:
                last_err = f"{type(exc).__name__}: {exc}"
                self._reset_conn()
                if attempt < self.max_retries - 1:
                    time.sleep(0.35 * (2**attempt))
        return -1, last_err or "Unknown network error"


def utm43n_to_wgs84(easting: float, northing: float) -> Tuple[float, float]:
    """Convert EPSG:32643 (WGS84 UTM Zone 43N) coordinates to WGS84 [lon, lat]."""
    a = 6378137.0
    f = 1.0 / 298.257223563
    e2 = 2.0 * f - f * f
    ep2 = e2 / (1.0 - e2)
    k0 = 0.9996
    lon0 = math.radians((43 - 1) * 6 - 180 + 3)

    x = easting - 500000.0
    y = northing

    M = y / k0
    mu = M / (a * (1.0 - e2 / 4.0 - 3.0 * e2**2 / 64.0 - 5.0 * e2**3 / 256.0))
    e1 = (1.0 - math.sqrt(1.0 - e2)) / (1.0 + math.sqrt(1.0 - e2))

    phi1 = (
        mu
        + (3.0 * e1 / 2.0 - 27.0 * e1**3 / 32.0) * math.sin(2.0 * mu)
        + (21.0 * e1**2 / 16.0 - 55.0 * e1**4 / 32.0) * math.sin(4.0 * mu)
        + (151.0 * e1**3 / 96.0) * math.sin(6.0 * mu)
        + (1097.0 * e1**4 / 512.0) * math.sin(8.0 * mu)
    )

    sin_phi1 = math.sin(phi1)
    cos_phi1 = math.cos(phi1)
    tan_phi1 = math.tan(phi1)

    N1 = a / math.sqrt(1.0 - e2 * sin_phi1**2)
    T1 = tan_phi1**2
    C1 = ep2 * cos_phi1**2
    R1 = a * (1.0 - e2) / ((1.0 - e2 * sin_phi1**2) ** 1.5)
    D = x / (N1 * k0)

    lat = phi1 - (N1 * tan_phi1 / R1) * (
        D**2 / 2.0
        - (5.0 + 3.0 * T1 + 10.0 * C1 - 4.0 * C1**2 - 9.0 * ep2) * D**4 / 24.0
        + (61.0 + 90.0 * T1 + 298.0 * C1 + 45.0 * T1**2 - 252.0 * ep2 - 3.0 * C1**2) * D**6 / 720.0
    )
    lon = lon0 + (
        D
        - (1.0 + 2.0 * T1 + C1) * D**3 / 6.0
        + (5.0 - 2.0 * C1 + 28.0 * T1 - 3.0 * C1**2 + 8.0 * ep2 + 24.0 * T1**2) * D**5 / 120.0
    ) / cos_phi1

    return round(math.degrees(lon), 7), round(math.degrees(lat), 7)


def extent_to_corners_wgs84(minx: float, miny: float, maxx: float, maxy: float) -> Optional[Dict[str, Any]]:
    """Convert EPSG:32643 extent into 4 WGS84 [lon, lat] corners, bbox, center, and GeoJSON Polygon."""
    if not (maxx > minx and maxy > miny):
        return None
    sw = utm43n_to_wgs84(minx, miny)
    se = utm43n_to_wgs84(maxx, miny)
    ne = utm43n_to_wgs84(maxx, maxy)
    nw = utm43n_to_wgs84(minx, maxy)
    cx, cy = utm43n_to_wgs84((minx + maxx) / 2.0, (miny + maxy) / 2.0)
    return {
        "corners": {
            "sw": [sw[0], sw[1]],
            "se": [se[0], se[1]],
            "ne": [ne[0], ne[1]],
            "nw": [nw[0], nw[1]],
        },
        "cornersList": [[sw[0], sw[1]], [se[0], se[1]], [ne[0], ne[1]], [nw[0], nw[1]]],
        "bbox": [min(sw[0], nw[0]), min(sw[1], se[1]), max(se[0], ne[0]), max(nw[1], ne[1])],
        "center": [cx, cy],
        "geometry": {
            "type": "Polygon",
            "coordinates": [[[sw[0], sw[1]], [se[0], se[1]], [ne[0], ne[1]], [nw[0], nw[1]], [sw[0], sw[1]]]],
        },
    }


def parse_plot_info(raw_text: str) -> Dict[str, Any]:
    """Parse getPlotInfo string into structured totalArea and owners list."""
    raw = (raw_text or "").strip()
    if not raw or raw.startswith("{"):
        return {"raw": raw, "totalArea": None, "owners": []}

    area_match = re.search(r"Total\s+Area\s*:\s*([0-9.]+)\s*\(([^)]+)\)", raw, re.IGNORECASE)
    total_area = (
        {"value": float(area_match.group(1)), "unit": area_match.group(2).strip()}
        if area_match
        else None
    )

    owners: List[Dict[str, Any]] = []
    owners_match = re.search(r"Owners\s*:\s*(.*)$", raw, re.DOTALL | re.IGNORECASE)
    if owners_match:
        owners_str = owners_match.group(1).strip()
        parts = re.split(r"(?<=\))\s*,\s*", owners_str)
        for part in parts:
            part = part.strip()
            if not part:
                continue
            m = re.match(r"^(.*?)\(([^()]+)\)\s*$", part)
            if m:
                owner_name = m.group(1).strip()
                share_raw = m.group(2).strip()
                sm = re.search(r":\s*([0-9.]+)\s*(.*)$", share_raw)
                owners.append(
                    {
                        "name": owner_name,
                        "shareRaw": share_raw,
                        "shareValue": float(sm.group(1)) if sm else None,
                        "shareUnit": sm.group(2).strip() if sm and sm.group(2).strip() else None,
                    }
                )
            else:
                owners.append({"name": part, "shareRaw": None, "shareValue": None, "shareUnit": None})

    return {
        "raw": raw,
        "totalArea": total_area,
        "owners": owners,
    }


def marla_to_acres(area_str_or_marla: Any) -> Optional[float]:
    """Convert Haryana Kanal/Marla area string or Marla float into approximate acres (1 acre = 160 marla)."""
    if isinstance(area_str_or_marla, (int, float)):
        return round(float(area_str_or_marla) / 160.0, 4)
    if not isinstance(area_str_or_marla, str):
        return None
    m = re.search(r"(\d+(?:\.\d+)?)\s*Kanal\s*(\d+(?:\.\d+)?)\s*Marla", area_str_or_marla, re.I)
    if m:
        total_marla = float(m.group(1)) * 20.0 + float(m.group(2))
        return round(total_marla / 160.0, 4)
    m2 = re.search(r"(\d+(?:\.\d+)?)\s*Marla", area_str_or_marla, re.I)
    if m2:
        return round(float(m2.group(1)) / 160.0, 4)
    return None


def slugify(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "_", text.strip().lower()).strip("_")
    return cleaned or "unknown"


def parse_village_name(raw_name: str) -> Tuple[str, Optional[str]]:
    raw_name = raw_name.strip()
    m = re.match(r"^(.*?)\(([^()]+)\)\s*$", raw_name)
    if m:
        return m.group(1).strip(), m.group(2).strip()
    return raw_name, None


def atomic_write_json(path: Path, payload: Any, indent: Optional[int] = None) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    with tmp_path.open("w", encoding="utf-8") as fh:
        if indent is None:
            json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(payload, fh, ensure_ascii=False, indent=indent)
    os.replace(tmp_path, path)


def index_by(items: Any, key: str) -> Dict[str, Dict[str, Any]]:
    if not isinstance(items, list):
        return {}
    return {str(it[key]): it for it in items if isinstance(it, dict) and key in it}


def fetch_state_and_hierarchy(client: HttpClient) -> Dict[str, Any]:
    """Fetch state metadata, derived layers, and complete 23-district / 143-tehsil hierarchy."""
    _, state_code = client.request("GET", "/Levels/stateCode")
    _, state_name = client.request("GET", "/Levels/getStateName")
    _, level_labels = client.request("GET", "/Levels/levelLabels")
    _, vsr_count = client.request("GET", "/Levels/vsrLevelCount")
    _, map_count = client.request("GET", "/Levels/mapLevelCount")
    _, disclaimer = client.request("POST", "/Levels/getDisclaimer", json_body={})
    _, derived_layers = client.request("POST", "/Layers/getLayers", form={"layerType": "TABLE_DERIVED_LAYERS"})

    _, state_ulpin = client.request("POST", "/Dashboard/state-ulpin-count")
    _, dist_plot_sum = client.request("POST", "/Dashboard/district-plot-summary")
    _, dist_ror_cnt = client.request("POST", "/Dashboard/district-ror-plot-count")
    _, dist_target_cnt = client.request("GET", "/Dashboard/district-target-import-count")
    _, all_vill_summary = client.request("POST", "/Dashboard/getAllVillageUpdateSummary", json_body={})

    _, districts = client.request("POST", "/masterdata/levelvalue", form={"level": "1", "codes": ""})
    if not isinstance(districts, list):
        raise RuntimeError(f"Failed to fetch districts: {districts}")

    def fetch_dist_details(d: Dict[str, Any]) -> Dict[str, Any]:
        dc = d["code"]
        _, tehsils = client.request("POST", "/masterdata/levelvalue", form={"level": "2", "codes": dc})
        _, t_plot_sum = client.request("POST", "/Dashboard/tehsil-plot-summary", params={"districtCode": dc})
        _, t_ror_cnt = client.request("POST", "/Dashboard/tehsil-ror-plot-count", params={"districtCode": dc})
        _, t_target_cnt = client.request("GET", "/Dashboard/tehsil-target-import-count", params={"districtCode": dc})
        return {
            "district": d,
            "tehsils": tehsils if isinstance(tehsils, list) else [],
            "tehsilPlotSummary": t_plot_sum,
            "tehsilRorPlotCount": t_ror_cnt,
            "tehsilTargetImportCount": t_target_cnt,
        }

    with ThreadPoolExecutor(max_workers=8) as ex:
        dist_details = list(ex.map(fetch_dist_details, districts))

    return {
        "state": {
            "code": str(state_code).strip(),
            "name": str(state_name).strip(),
            "levelLabels": level_labels,
            "vsrLevelCount": int(vsr_count) if str(vsr_count).strip().isdigit() else vsr_count,
            "mapLevelCount": int(map_count) if str(map_count).strip().isdigit() else map_count,
            "disclaimer": disclaimer.get("disclaimer") if isinstance(disclaimer, dict) else disclaimer,
            "ulpinCount": state_ulpin.get("data") if isinstance(state_ulpin, dict) else state_ulpin,
        },
        "derivedLayers": derived_layers if isinstance(derived_layers, list) else [],
        "districtDashboard": {
            "plotSummary": dist_plot_sum,
            "rorPlotCount": dist_ror_cnt,
            "targetImportCount": dist_target_cnt,
        },
        "allVillageUpdateSummary": all_vill_summary,
        "districts": dist_details,
    }


def fetch_village_metadata_and_reports(
    client: HttpClient,
    dist_code: str,
    tehsil_code: str,
    village_raw: Dict[str, Any],
    v_plot_sum_map: Dict[str, Any],
    v_ror_cnt_map: Dict[str, Any],
    v_target_cnt_map: Dict[str, Any],
    v_update_sum_map: Dict[Tuple[str, str, str], Any],
) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
    """Fetch level-4 map types, WGS84 extents, custom layers, and all 5 audit reports for a village."""
    vc = village_raw["code"]
    raw_name = village_raw.get("value", "")
    parsed_name, census_code = parse_village_name(raw_name)
    has_data = bool(village_raw.get("extraParams", {}).get("hasData"))
    gis_levels_base = f"{dist_code},{tehsil_code},{vc}"
    errors: List[Dict[str, Any]] = []

    st4, mts = client.request("POST", "/masterdata/levelvalue", form={"level": "4", "codes": gis_levels_base})
    if st4 != 200 or not isinstance(mts, list):
        errors.append({"villageCode": vc, "endpoint": "levelvalue/4", "status": st4, "detail": str(mts)[:200]})
        mts = []

    has_any_active_mt = any(bool(m.get("extraParams", {}).get("hasData")) for m in mts)
    map_types_out: List[Dict[str, Any]] = []

    for mt in mts:
        mt_code = mt.get("code", "")
        mt_name = mt.get("value", "")
        mt_has_data = bool(mt.get("extraParams", {}).get("hasData"))
        mt_gis_levels = f"{gis_levels_base},{mt_code}"

        should_fetch_extent = mt_has_data or (not has_any_active_mt and mt_code == "R")
        extent_data = None
        wgs84_data = None
        custom_layers: Any = []
        reports: Optional[Dict[str, Any]] = None
        gis_code: Optional[str] = None

        if should_fetch_extent:
            st_ext, ext = client.request("POST", "/MapInfo/getVVVVExtentGeoref", form={"gisLevels": mt_gis_levels})
            if st_ext == 200 and isinstance(ext, dict):
                extent_data = ext
                gis_code = ext.get("gisCode")
                xmin = ext.get("xmin", 0) or 0
                ymin = ext.get("ymin", 0) or 0
                xmax = ext.get("xmax", 0) or 0
                ymax = ext.get("ymax", 0) or 0
                if xmax > xmin and ymax > ymin and (ext.get("crs") in (None, "", "EPSG:32643")):
                    wgs84_data = extent_to_corners_wgs84(float(xmin), float(ymin), float(xmax), float(ymax))
            else:
                errors.append(
                    {"villageCode": vc, "gisLevels": mt_gis_levels, "endpoint": "getVVVVExtentGeoref", "status": st_ext, "detail": str(ext)[:200]}
                )

        if mt_has_data and gis_code:
            st_ly, ly = client.request(
                "POST", "/Layers/getLayers", form={"layerType": "TABLE_LAYER_MASTER", "giscode": gis_code}
            )
            custom_layers = ly if st_ly == 200 and isinstance(ly, list) else []
            if st_ly != 200:
                errors.append({"villageCode": vc, "gisCode": gis_code, "endpoint": "Layers/getLayers", "status": st_ly, "detail": str(ly)[:200]})

            reports = {}
            for r_key, r_path in [
                ("blankNullKhasraCounts", "/Reports/blankNullKhasraCounts"),
                ("missingPlotsInMap", "/Reports/missingPlotsInMap"),
                ("missingPlotsInROR", "/Reports/missingPlotsInROR"),
                ("duplicatePlotsInMap", "/Reports/duplicatePlotsInMap"),
                ("mapAndRORAreaComparisonList", "/Reports/mapAndRORAreaComparisonList"),
            ]:
                st_r, r_val = client.request("POST", r_path, params={"gisCode": gis_code})
                if st_r == 200:
                    reports[r_key] = r_val
                else:
                    reports[r_key] = None
                    errors.append({"villageCode": vc, "gisCode": gis_code, "endpoint": r_path, "status": st_r, "detail": str(r_val)[:200]})

            comp_list = reports.get("mapAndRORAreaComparisonList")
            if isinstance(comp_list, list):
                match_cnt = 0
                mismatch_cnt = 0
                missing_ror_in_comp = 0
                for row in comp_list:
                    if row.get("rorPlotArea") == "NA" or row.get("rorPlotNo") == "NA":
                        missing_ror_in_comp += 1
                    elif row.get("mapPlotArea") == row.get("rorPlotArea"):
                        match_cnt += 1
                    else:
                        mismatch_cnt += 1
                reports["summary"] = {
                    "comparisonCount": len(comp_list),
                    "areaMatchCount": match_cnt,
                    "areaMismatchCount": mismatch_cnt,
                    "missingInRorInComparisonCount": missing_ror_in_comp,
                    "missingPlotsInMapCount": len(reports["missingPlotsInMap"])
                    if isinstance(reports.get("missingPlotsInMap"), list)
                    else None,
                    "missingPlotsInRORCount": len(reports["missingPlotsInROR"])
                    if isinstance(reports.get("missingPlotsInROR"), list)
                    else None,
                    "duplicatePlotsInMapCount": len(reports["duplicatePlotsInMap"])
                    if isinstance(reports.get("duplicatePlotsInMap"), list)
                    else None,
                }

        map_types_out.append(
            {
                "code": mt_code,
                "name": mt_name,
                "hasData": mt_has_data,
                "gisLevels": mt_gis_levels,
                "gisCode": gis_code,
                "extent": extent_data,
                "wgs84": wgs84_data,
                "wmsTileParams": (
                    {
                        "url": WMS_CONFIG["tileUrl"],
                        "LAYERS": "VILLAGE_MAP",
                        "STYLES": "VILLAGE_MAP",
                        "transparent": True,
                        "gis_code": gis_code,
                    }
                    if gis_code
                    else None
                ),
                "customLayers": custom_layers,
                "reports": reports,
            }
        )

    village_obj = {
        "code": vc,
        "rawName": raw_name,
        "name": parsed_name,
        "censusCode": census_code,
        "hasData": has_data,
        "gisLevelsBase": gis_levels_base,
        "dashboard": {
            "plotSummary": v_plot_sum_map.get(vc),
            "rorPlotCount": v_ror_cnt_map.get(vc),
            "targetImportCount": v_target_cnt_map.get(vc),
            "updateSummary": v_update_sum_map.get((dist_code, tehsil_code, vc)),
        },
        "mapTypes": map_types_out,
    }
    return village_obj, errors


def fetch_village_plots_full(
    client: HttpClient,
    dist_code: str,
    dist_name: str,
    tehsil_code: str,
    tehsil_name: str,
    village_obj: Dict[str, Any],
    mt_obj: Dict[str, Any],
    villages_dir: Path,
    workers: int,
    limit: int = 0,
    resume: bool = True,
) -> Dict[str, Any]:
    """Fetch every plot's 4 WGS84 [lon, lat] corners and ROR owners list concurrently."""
    gis_code = mt_obj["gisCode"]
    out_path = villages_dir / f"{gis_code}.json"
    if resume and out_path.exists() and out_path.stat().st_size > 100 and limit == 0:
        try:
            existing = json.loads(out_path.read_text(encoding="utf-8"))
            if isinstance(existing, dict) and not existing.get("fetchErrors"):
                return existing
        except Exception:
            pass

    t0 = time.time()
    rep = mt_obj.get("reports") or {}
    comp_map: Dict[str, Dict[str, Any]] = {}
    plot_nos: List[str] = []
    seen = set()

    for row in rep.get("mapAndRORAreaComparisonList") or []:
        pno = row.get("mapPlotNo")
        if pno and pno != "NA":
            comp_map[pno] = row
            if pno not in seen:
                seen.add(pno)
                plot_nos.append(pno)
    for pno in rep.get("missingPlotsInROR") or []:
        if pno and pno != "NA" and pno not in seen:
            seen.add(pno)
            plot_nos.append(pno)

    if limit > 0:
        plot_nos = plot_nos[:limit]

    # Dispatch getPlotByPlotNo and getPlotInfo concurrently across the shared pool
    bbox_results: Dict[str, Tuple[int, Any]] = {}
    info_results: Dict[str, Tuple[int, Any]] = {}

    with ThreadPoolExecutor(max_workers=workers) as ex:
        fut_map: Dict[Any, Tuple[str, str]] = {}
        for pno in plot_nos:
            f1 = ex.submit(
                client.request,
                "POST",
                "/MapInfo/getPlotByPlotNo",
                form={"giscode": gis_code, "plotno": pno},
            )
            fut_map[f1] = ("bbox", pno)
            ror_no = (comp_map.get(pno) or {}).get("rorPlotNo")
            if ror_no != "NA":
                f2 = ex.submit(
                    client.request,
                    "POST",
                    "/MapInfo/getPlotInfo",
                    json_body={"gisCode": gis_code, "plotNo": pno},
                )
                fut_map[f2] = ("info", pno)
            else:
                info_results[pno] = (404, "Not in ROR (rorPlotNo=NA)")

        for fut in as_completed(fut_map):
            kind, pno = fut_map[fut]
            res = fut.result()
            if kind == "bbox":
                bbox_results[pno] = res
            else:
                info_results[pno] = res

    plots_out: List[Dict[str, Any]] = []
    features: List[Dict[str, Any]] = []
    errors: List[Dict[str, Any]] = []

    for pno in plot_nos:
        st_b, bbox_res = bbox_results[pno]
        st_i, info_res = info_results[pno]

        epsg_bounds = None
        wgs84 = None
        plot_id = None
        if st_b == 200 and isinstance(bbox_res, dict) and bbox_res.get("id"):
            plot_id = bbox_res.get("id")
            minx = float(bbox_res["minx"])
            miny = float(bbox_res["miny"])
            maxx = float(bbox_res["maxx"])
            maxy = float(bbox_res["maxy"])
            epsg_bounds = {"xmin": minx, "ymin": miny, "xmax": maxx, "ymax": maxy, "crs": "EPSG:32643"}
            wgs84 = extent_to_corners_wgs84(minx, miny, maxx, maxy)
        elif st_b != 200:
            errors.append({"plotNo": pno, "endpoint": "getPlotByPlotNo", "status": st_b, "detail": str(bbox_res)[:200]})

        if st_i == 200 and isinstance(info_res, str):
            parsed_info = parse_plot_info(info_res)
        else:
            parsed_info = {
                "raw": info_res if isinstance(info_res, str) else json.dumps(info_res, ensure_ascii=False),
                "totalArea": None,
                "owners": [],
                "infoUnavailableStatus": st_i,
            }

        comp_row = comp_map.get(pno) or {}
        ror_area = comp_row.get("rorPlotArea")
        map_area = comp_row.get("mapPlotArea")
        area_mismatch = bool(ror_area and map_area and ror_area != "NA" and ror_area != map_area)

        plot_entry = {
            "plotNo": pno,
            "plotId": plot_id,
            "gisCode": gis_code,
            "districtCode": dist_code,
            "districtName": dist_name,
            "tehsilCode": tehsil_code,
            "tehsilName": tehsil_name,
            "villageCode": village_obj["code"],
            "villageName": village_obj["name"],
            "mapPlotArea": map_area,
            "rorPlotArea": ror_area,
            "rorPlotNo": comp_row.get("rorPlotNo"),
            "areaMismatch": area_mismatch,
            "areaAcres": marla_to_acres((parsed_info["totalArea"] or {}).get("value")) or marla_to_acres(map_area),
            "boundsEpsg32643": epsg_bounds,
            "wgs84": (
                {
                    "corners": wgs84["corners"],
                    "cornersList": wgs84["cornersList"],
                    "bbox": wgs84["bbox"],
                    "center": wgs84["center"],
                }
                if wgs84
                else None
            ),
            "totalArea": parsed_info["totalArea"],
            "owners": parsed_info["owners"],
            "rawOwnerInfo": parsed_info["raw"],
        }
        plots_out.append(plot_entry)

        if wgs84:
            sw, se, ne, nw = wgs84["cornersList"]
            features.append(
                {
                    "type": "Feature",
                    "id": plot_id or pno,
                    "properties": {
                        "plotNo": pno,
                        "plotId": plot_id,
                        "gisCode": gis_code,
                        "villageCode": village_obj["code"],
                        "villageName": village_obj["name"],
                        "mapPlotArea": map_area,
                        "rorPlotArea": ror_area,
                        "areaMismatch": area_mismatch,
                        "areaAcres": plot_entry["areaAcres"],
                        "totalArea": parsed_info["totalArea"],
                        "owners": parsed_info["owners"],
                        "rawOwnerInfo": parsed_info["raw"],
                        "cornersWgs84": wgs84["corners"],
                        "centerWgs84": wgs84["center"],
                    },
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [[sw, se, ne, nw, sw]],
                    },
                }
            )

    payload = {
        "schemaVersion": "2.0.0",
        "source": SOURCE_URL,
        "fetchedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "district": {"code": dist_code, "name": dist_name},
        "tehsil": {"code": tehsil_code, "name": tehsil_name},
        "village": {
            "code": village_obj["code"],
            "name": village_obj["name"],
            "rawName": village_obj["rawName"],
            "censusCode": village_obj["censusCode"],
        },
        "gisCode": gis_code,
        "extent": mt_obj.get("extent"),
        "wgs84": mt_obj.get("wgs84"),
        "wmsTileParams": mt_obj.get("wmsTileParams"),
        "reportsSummary": rep.get("summary"),
        "missingPlotsInMap": rep.get("missingPlotsInMap"),
        "missingPlotsInROR": rep.get("missingPlotsInROR"),
        "duplicatePlotsInMap": rep.get("duplicatePlotsInMap"),
        "geometryNote": (
            "Each plot geometry and wgs84.corners contains the 4 bounding-box corners returned by "
            "MapInfo/getPlotByPlotNo (converted from EPSG:32643 to WGS84 [lon, lat])."
        ),
        "plotCount": len(plots_out),
        "mappedCornerCount": len(features),
        "elapsedSeconds": round(time.time() - t0, 2),
        "plots": plots_out,
        "geojson": {"type": "FeatureCollection", "features": features},
        "fetchErrors": errors,
    }
    atomic_write_json(out_path, payload, indent=None)
    return payload


def tehsil_filename(dist_code: str, dist_name: str, tehsil_code: str, tehsil_name: str) -> str:
    return f"{dist_code}_{slugify(dist_name)}__{tehsil_code}_{slugify(tehsil_name)}.json"


def process_target_tehsil(
    client: HttpClient,
    meta: Dict[str, Any],
    dist_bundle: Dict[str, Any],
    tehsil_raw: Dict[str, Any],
    all_v_update_map: Dict[Tuple[str, str, str], Any],
    data_dir: Path,
    village_executor: ThreadPoolExecutor,
    workers: int,
    limit: int,
    resume: bool,
    skip_plots: bool = False,
) -> Tuple[Dict[str, Any], List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Fetch complete tehsil, village, report, and optional per-plot data for one tehsil."""
    d_raw = dist_bundle["district"]
    dc = d_raw["code"]
    dn = d_raw["value"].strip()
    tc = tehsil_raw["code"]
    tn = tehsil_raw["value"].strip()
    fname = tehsil_filename(dc, dn, tc, tn)
    out_path = data_dir / fname
    villages_dir = data_dir / "villages"

    if resume and skip_plots and out_path.exists() and out_path.stat().st_size > 100:
        try:
            existing = json.loads(out_path.read_text(encoding="utf-8"))
            if (
                isinstance(existing, dict)
                and not existing.get("fetchErrors")
                and isinstance(existing.get("villages"), list)
                and existing.get("villageCount") == len(existing["villages"])
            ):
                wg = existing.get("webgis") or {}
                return (
                    {
                        "file": fname,
                        "districtCode": dc,
                        "districtName": dn,
                        "tehsilCode": tc,
                        "tehsilName": tn,
                        "villageCount": existing["villageCount"],
                        "totalPlotsFetched": existing.get("totalPlotsFetched", 0),
                        "boundsEpsg32643": wg.get("boundsEpsg32643"),
                        "boundsWgs84": wg.get("boundsWgs84"),
                        "errorCount": 0,
                        "elapsedSeconds": 0.0,
                        "skipped": True,
                        "bytes": out_path.stat().st_size,
                    },
                    [],
                    [],
                )
        except Exception:
            pass

    t0 = time.time()
    errors: List[Dict[str, Any]] = []
    loaded_from_disk = False
    villages_out: List[Dict[str, Any]] = []
    ror_plot_numbers = None

    if resume and not skip_plots and out_path.exists() and out_path.stat().st_size > 100:
        try:
            existing = json.loads(out_path.read_text(encoding="utf-8"))
            if (
                isinstance(existing, dict)
                and not existing.get("fetchErrors")
                and isinstance(existing.get("villages"), list)
                and existing.get("villageCount") == len(existing["villages"])
            ):
                villages_out = existing["villages"]
                ror_plot_numbers = existing.get("tehsil", {}).get("rorPlotNumbers")
                loaded_from_disk = True
        except Exception:
            loaded_from_disk = False

    if not loaded_from_disk:
        st_v, villages_raw = client.request("POST", "/masterdata/levelvalue", form={"level": "3", "codes": f"{dc},{tc}"})
        if st_v != 200 or not isinstance(villages_raw, list):
            errors.append({"endpoint": "levelvalue/3", "status": st_v, "detail": str(villages_raw)[:200]})
            villages_raw = []

        _, v_plot_sum = client.request("POST", "/Dashboard/village-plot-summary", params={"districtCode": dc, "tehsilCode": tc})
        _, v_ror_cnt = client.request("POST", "/Dashboard/village-ror-plot-count", params={"districtCode": dc, "tehsilCode": tc})
        _, v_target_cnt = client.request("GET", "/Dashboard/village-target-import-count", params={"districtCode": dc, "tehsilCode": tc})

        v_plot_sum_map = index_by(v_plot_sum.get("data", []) if isinstance(v_plot_sum, dict) else [], "villageCode")
        v_ror_cnt_map = index_by(
            v_ror_cnt.get("data", {}).get("data", [])
            if isinstance(v_ror_cnt, dict) and isinstance(v_ror_cnt.get("data"), dict)
            else [],
            "code",
        )
        v_target_cnt_map = index_by(v_target_cnt.get("data", []) if isinstance(v_target_cnt, dict) else [], "villageCode")

        villages_out = [None] * len(villages_raw)  # type: ignore
        fut_to_idx = {
            village_executor.submit(
                fetch_village_metadata_and_reports,
                client,
                dc,
                tc,
                v_raw,
                v_plot_sum_map,
                v_ror_cnt_map,
                v_target_cnt_map,
                all_v_update_map,
            ): idx
            for idx, v_raw in enumerate(villages_raw)
        }
        for fut in as_completed(fut_to_idx):
            idx = fut_to_idx[fut]
            v_obj, v_errs = fut.result()
            villages_out[idx] = v_obj
            errors.extend(v_errs)

        # Fetch tehsil-wide unique ROR plot numbers via getPlotNosByBhucode
        first_gis = next(
            (mt["gisCode"] for v in villages_out for mt in v.get("mapTypes", []) if mt.get("hasData") and mt.get("gisCode")),
            None,
        )
        if first_gis:
            st_pn, pnos = client.request("GET", "/masterdata/getPlotNosByBhucode", params={"bhucode": first_gis})
            if st_pn == 200 and isinstance(pnos, list):
                seen_pn = set()
                uniq_pnos = []
                for p in pnos:
                    if p not in seen_pn:
                        seen_pn.add(p)
                        uniq_pnos.append(p)
                ror_plot_numbers = {
                    "sourceBhucode": first_gis,
                    "totalRawRows": len(pnos),
                    "uniqueCount": len(uniq_pnos),
                    "uniquePlotNumbers": uniq_pnos,
                }

    # Fetch per-plot owners and WGS84 [lon, lat] corners unless --skip-plots is enabled
    nlams_parcels: List[Dict[str, Any]] = []
    nlams_discrepancies: List[Dict[str, Any]] = []
    total_plots_fetched = 0

    for v in villages_out:
        for mt in v.get("mapTypes", []):
            if mt.get("hasData") and mt.get("gisCode"):
                gc = mt["gisCode"]
                v_file = villages_dir / f"{gc}.json"
                if skip_plots:
                    if v_file.exists() and v_file.stat().st_size > 100:
                        mt["villagePlotsFile"] = f"villages/{gc}.json"
                    else:
                        mt["villagePlotsFile"] = None
                    continue
                print(f"  Fetching plots+owners+corners for {gc} ({v['name']})...", flush=True)
                v_plots_payload = fetch_village_plots_full(
                    client=client,
                    dist_code=dc,
                    dist_name=dn,
                    tehsil_code=tc,
                    tehsil_name=tn,
                    village_obj=v,
                    mt_obj=mt,
                    villages_dir=villages_dir,
                    workers=workers,
                    limit=limit,
                    resume=resume,
                )
                mt["villagePlotsFile"] = f"villages/{gc}.json"
                mt["fetchedPlotCount"] = v_plots_payload["plotCount"]
                mt["mappedCornerCount"] = v_plots_payload["mappedCornerCount"]
                total_plots_fetched += v_plots_payload["plotCount"]
                errors.extend(v_plots_payload.get("fetchErrors") or [])
                print(
                    f"    -> {gc}: {v_plots_payload['plotCount']} plots, "
                    f"{v_plots_payload['mappedCornerCount']} mapped corners, "
                    f"errs={len(v_plots_payload.get('fetchErrors') or [])} ({v_plots_payload.get('elapsedSeconds')}s)",
                    flush=True,
                )

                for p in v_plots_payload.get("plots", []):
                    owner_names = ", ".join(o["name"] for o in p.get("owners") or [] if o.get("name"))
                    nlams_parcels.append(
                        {
                            "id": p.get("plotId") or f"{gc}:{p['plotNo']}",
                            "identifier": p["plotNo"],
                            "surveyNumber": p["plotNo"],
                            "gisCode": gc,
                            "district": dn,
                            "tehsil": tn,
                            "locality": v["name"],
                            "villageCode": v["code"],
                            "area": p.get("areaAcres"),
                            "mapPlotArea": p.get("mapPlotArea"),
                            "rorPlotArea": p.get("rorPlotArea"),
                            "totalArea": p.get("totalArea"),
                            "ownerName": owner_names or "Unmapped / Government / Pending ROR",
                            "owners": p.get("owners") or [],
                            "coordinates": (p.get("wgs84") or {}).get("center"),
                            "cornersWgs84": (p.get("wgs84") or {}).get("corners"),
                            "geometry": (
                                {
                                    "type": "Polygon",
                                    "coordinates": [
                                        [
                                            *p["wgs84"]["cornersList"],
                                            p["wgs84"]["cornersList"][0],
                                        ]
                                    ],
                                }
                                if p.get("wgs84")
                                else None
                            ),
                            "areaMismatch": p.get("areaMismatch", False),
                        }
                    )
                    if p.get("areaMismatch"):
                        nlams_discrepancies.append(
                            {
                                "id": f"DISC-{gc}-{p['plotNo']}",
                                "type": "database_mismatch",
                                "severity": "medium",
                                "gisCode": gc,
                                "villageName": v["name"],
                                "plotNo": p["plotNo"],
                                "mapPlotArea": p.get("mapPlotArea"),
                                "rorPlotArea": p.get("rorPlotArea"),
                                "ownerName": owner_names,
                                "coordinates": (p.get("wgs84") or {}).get("center"),
                            }
                        )

    # Aggregate village bounds & GeoJSON
    features: List[Dict[str, Any]] = []
    ux_mins, uy_mins, ux_maxs, uy_maxs = [], [], [], []
    w_min_lons, w_min_lats, w_max_lons, w_max_lats = [], [], [], []

    for v in villages_out:
        upd = v["dashboard"].get("updateSummary") or {}
        for mt in v.get("mapTypes", []):
            ext = mt.get("extent")
            w84 = mt.get("wgs84")
            if ext and w84:
                ux_mins.append(ext["xmin"])
                uy_mins.append(ext["ymin"])
                ux_maxs.append(ext["xmax"])
                uy_maxs.append(ext["ymax"])
                bbox = w84["bbox"]
                w_min_lons.append(bbox[0])
                w_min_lats.append(bbox[1])
                w_max_lons.append(bbox[2])
                w_max_lats.append(bbox[3])
                features.append(
                    {
                        "type": "Feature",
                        "id": mt.get("gisCode"),
                        "properties": {
                            "districtCode": dc,
                            "districtName": dn,
                            "tehsilCode": tc,
                            "tehsilName": tn,
                            "villageCode": v["code"],
                            "villageName": v["rawName"],
                            "name": v["name"],
                            "censusCode": v["censusCode"],
                            "gisCode": mt.get("gisCode"),
                            "mapTypeCode": mt.get("code"),
                            "mapTypeName": mt.get("name"),
                            "villagePlotsFile": mt.get("villagePlotsFile"),
                            "fetchedPlotCount": mt.get("fetchedPlotCount"),
                            "centerWgs84": w84.get("center"),
                            "ulpinCount": upd.get("ulpinCount"),
                            "mismatchedMapPlot": upd.get("mismatchedMapPlot"),
                            "mismatchedAreaCount": upd.get("mismatched_area_count"),
                            "reportsSummary": (mt.get("reports") or {}).get("summary"),
                        },
                        "geometry": w84["geometry"],
                    }
                )

    bounds_epsg = (
        {"xmin": min(ux_mins), "ymin": min(uy_mins), "xmax": max(ux_maxs), "ymax": max(uy_maxs)}
        if ux_mins
        else None
    )
    bounds_wgs84 = (
        {
            "bbox": [min(w_min_lons), min(w_min_lats), max(w_max_lons), max(w_max_lats)],
            "center": [
                round((min(w_min_lons) + max(w_max_lons)) / 2.0, 7),
                round((min(w_min_lats) + max(w_max_lats)) / 2.0, 7),
            ],
        }
        if w_min_lons
        else None
    )

    d_plot_sum_map = index_by(
        meta["districtDashboard"]["plotSummary"].get("data", []) if isinstance(meta["districtDashboard"]["plotSummary"], dict) else [],
        "districtCode",
    )
    d_ror_cnt_map = index_by(
        meta["districtDashboard"]["rorPlotCount"].get("data", {}).get("data", []) if isinstance(meta["districtDashboard"]["rorPlotCount"], dict) else [],
        "code",
    )
    d_target_cnt_map = index_by(
        meta["districtDashboard"]["targetImportCount"].get("data", []) if isinstance(meta["districtDashboard"]["targetImportCount"], dict) else [],
        "districtCode",
    )

    t_plot_sum_map = index_by(
        dist_bundle["tehsilPlotSummary"].get("data", []) if isinstance(dist_bundle["tehsilPlotSummary"], dict) else [],
        "tehsilCode",
    )
    t_ror_cnt_map = index_by(
        dist_bundle["tehsilRorPlotCount"].get("data", {}).get("data", []) if isinstance(dist_bundle["tehsilRorPlotCount"], dict) else [],
        "code",
    )
    t_target_cnt_map = index_by(
        dist_bundle["tehsilTargetImportCount"].get("data", []) if isinstance(dist_bundle["tehsilTargetImportCount"], dict) else [],
        "tehsilCode",
    )

    tehsil_payload = {
        "schemaVersion": "2.0.0",
        "source": SOURCE_URL,
        "fetchedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "state": meta["state"],
        "district": {
            "code": dc,
            "name": dn,
            "hasData": bool(d_raw.get("extraParams", {}).get("hasData")),
            "dashboard": {
                "plotSummary": d_plot_sum_map.get(dc),
                "rorPlotCount": d_ror_cnt_map.get(dc),
                "targetImportCount": d_target_cnt_map.get(dc),
            },
        },
        "tehsil": {
            "code": tc,
            "name": tn,
            "hasData": bool(tehsil_raw.get("extraParams", {}).get("hasData")),
            "dashboard": {
                "plotSummary": t_plot_sum_map.get(tc),
                "rorPlotCount": t_ror_cnt_map.get(tc),
                "targetImportCount": t_target_cnt_map.get(tc),
            },
            "rorPlotNumbers": ror_plot_numbers,
        },
        "webgis": {
            "crs": "EPSG:32643",
            "boundsEpsg32643": bounds_epsg,
            "boundsWgs84": bounds_wgs84,
            "wms": WMS_CONFIG,
            "derivedLayers": meta["derivedLayers"],
            "villagesGeoJson": {"type": "FeatureCollection", "features": features},
        },
        "villageCount": len(villages_out),
        "totalPlotsFetched": total_plots_fetched,
        "villages": villages_out,
        "fetchErrors": errors,
    }
    atomic_write_json(out_path, tehsil_payload, indent=None)

    summary_meta = {
        "file": fname,
        "districtCode": dc,
        "districtName": dn,
        "tehsilCode": tc,
        "tehsilName": tn,
        "villageCount": len(villages_out),
        "totalPlotsFetched": total_plots_fetched,
        "boundsEpsg32643": bounds_epsg,
        "boundsWgs84": bounds_wgs84,
        "errorCount": len(errors),
        "elapsedSeconds": round(time.time() - t0, 2),
        "skipped": False,
        "bytes": out_path.stat().st_size,
    }
    return summary_meta, nlams_parcels, nlams_discrepancies


def scan_existing_tehsils_on_disk(
    meta: Dict[str, Any], all_v_list: List[Dict[str, Any]], data_dir: Path
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Rebuild districts catalog and fetched tehsil summaries incrementally from all files in data/."""
    districts_catalog: List[Dict[str, Any]] = []
    all_fetched_summaries: List[Dict[str, Any]] = []
    villages_dir = data_dir / "villages"
    existing_village_files = {p.name for p in villages_dir.glob("*.json")} if villages_dir.exists() else set()

    for db in meta["districts"]:
        d_raw = db["district"]
        dc = d_raw["code"]
        dn = d_raw["value"].strip()
        tehsils_list = []
        for t in db["tehsils"]:
            tc = t["code"]
            tn = t["value"].strip()
            fname = tehsil_filename(dc, dn, tc, tn)
            fpath = data_dir / fname
            v_rows = [
                x for x in all_v_list if str(x.get("districtCode")) == dc and str(x.get("tehsilCode")) == tc
            ]
            has_local = fpath.exists() and fpath.stat().st_size > 100
            if has_local:
                try:
                    t_data = json.loads(fpath.read_text(encoding="utf-8"))
                    wg = t_data.get("webgis") or {}
                    v_count = t_data.get("villageCount", len(v_rows))
                    plots_fetched = t_data.get("totalPlotsFetched", 0)
                    err_cnt = len(t_data.get("fetchErrors") or [])
                    summary_entry = {
                        "file": fname,
                        "districtCode": dc,
                        "districtName": dn,
                        "tehsilCode": tc,
                        "tehsilName": tn,
                        "villageCount": v_count,
                        "totalPlotsFetched": plots_fetched,
                        "boundsEpsg32643": wg.get("boundsEpsg32643"),
                        "boundsWgs84": wg.get("boundsWgs84"),
                        "errorCount": err_cnt,
                        "bytes": fpath.stat().st_size,
                    }
                    all_fetched_summaries.append(summary_entry)
                except Exception:
                    has_local = False

            village_plot_files_count = sum(
                1 for vf in existing_village_files if vf.startswith(f"{dc}{tc}")
            )
            tehsils_list.append(
                {
                    "code": tc,
                    "name": tn,
                    "hasData": bool(t.get("extraParams", {}).get("hasData")),
                    "villageCount": len(v_rows),
                    "ulpinCount": sum(int(x.get("ulpinCount") or 0) for x in v_rows),
                    "localFile": fname if has_local else None,
                    "villagePlotFilesCount": village_plot_files_count,
                }
            )

        districts_catalog.append(
            {
                "code": dc,
                "name": dn,
                "hasData": bool(d_raw.get("extraParams", {}).get("hasData")),
                "tehsilCount": len(tehsils_list),
                "tehsils": tehsils_list,
            }
        )

    return districts_catalog, all_fetched_summaries


def build_villages_spatial_index(data_dir: Path) -> Dict[str, Any]:
    """Build lightweight statewide spatial index (data/villages_index.json & villages_bounds.geojson) from local tehsil files."""
    tehsil_files = sorted(
        p for p in data_dir.iterdir()
        if p.is_file() and re.match(r"^[0-9]{2}_.*__[0-9]{3}_.*\.json$", p.name)
    )
    villages_dir = data_dir / "villages"
    cached_village_files = {p.name for p in villages_dir.glob("*.json")} if villages_dir.exists() else set()

    entries: List[Dict[str, Any]] = []
    geo_features: List[Dict[str, Any]] = []

    for tf in tehsil_files:
        d = json.loads(tf.read_text(encoding="utf-8"))
        dist = d.get("district") or {}
        teh = d.get("tehsil") or {}
        dc = dist.get("code", "")
        dn = dist.get("name", "")
        tc = teh.get("code", "")
        tn = teh.get("name", "")

        for v in d.get("villages", []):
            dash = v.get("dashboard") or {}
            upd = dash.get("updateSummary") or {}
            ror_cnt = (dash.get("rorPlotCount") or {}).get("totalParcel")
            ulpin_cnt = upd.get("ulpinCount") or (dash.get("plotSummary") or {}).get("totalUlpinCount")

            for mt in v.get("mapTypes", []):
                gc = mt.get("gisCode")
                if not gc:
                    continue
                ext = mt.get("extent") or {}
                w84 = mt.get("wgs84") or {}
                bbox = w84.get("bbox")
                center = w84.get("center")
                rep_summ = (mt.get("reports") or {}).get("summary") or {}
                has_cached_plots = f"{gc}.json" in cached_village_files

                entry = {
                    "gisCode": gc,
                    "districtCode": dc,
                    "districtName": dn,
                    "tehsilCode": tc,
                    "tehsilName": tn,
                    "tehsilFile": tf.name,
                    "villageCode": v.get("code"),
                    "villageName": v.get("name"),
                    "rawName": v.get("rawName"),
                    "censusCode": v.get("censusCode"),
                    "mapTypeCode": mt.get("code"),
                    "hasData": bool(mt.get("hasData")),
                    "hasCachedPlots": has_cached_plots,
                    "ulpinCount": ulpin_cnt,
                    "rorPlotCount": ror_cnt,
                    "comparisonCount": rep_summ.get("comparisonCount"),
                    "missingPlotsInMapCount": rep_summ.get("missingPlotsInMapCount"),
                    "missingPlotsInRORCount": rep_summ.get("missingPlotsInRORCount"),
                    "bboxWgs84": bbox,
                    "centerWgs84": center,
                    "boundsEpsg32643": (
                        {
                            "xmin": ext.get("xmin"),
                            "ymin": ext.get("ymin"),
                            "xmax": ext.get("xmax"),
                            "ymax": ext.get("ymax"),
                            "crs": ext.get("crs") or "EPSG:32643",
                        }
                        if ext and ext.get("xmax", 0) > ext.get("xmin", 0)
                        else None
                    ),
                    "wmsTileParams": mt.get("wmsTileParams"),
                }
                entries.append(entry)

                if bbox and w84.get("geometry"):
                    geo_features.append(
                        {
                            "type": "Feature",
                            "id": gc,
                            "properties": {
                                "gisCode": gc,
                                "districtCode": dc,
                                "districtName": dn,
                                "tehsilCode": tc,
                                "tehsilName": tn,
                                "villageCode": v.get("code"),
                                "villageName": v.get("name"),
                                "censusCode": v.get("censusCode"),
                                "ulpinCount": ulpin_cnt,
                                "rorPlotCount": ror_cnt,
                                "comparisonCount": rep_summ.get("comparisonCount"),
                                "hasCachedPlots": has_cached_plots,
                                "centerWgs84": center,
                            },
                            "geometry": w84["geometry"],
                        }
                    )

    index_obj = {
        "schemaVersion": "1.0.0",
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "villageEntryCount": len(entries),
        "mappedGeoCount": len(geo_features),
        "villages": entries,
    }
    atomic_write_json(data_dir / "villages_index.json", index_obj, indent=None)
    atomic_write_json(
        data_dir / "villages_bounds.geojson",
        {"type": "FeatureCollection", "features": geo_features},
        indent=None,
    )
    return {"villageEntryCount": len(entries), "mappedGeoCount": len(geo_features)}


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch complete local NLAMS + Haryana WebGIS data into JSON.")
    parser.add_argument("--data-dir", default="data", help="Output directory (default: data)")
    parser.add_argument(
        "--rebuild-spatial-index",
        action="store_true",
        help="Rebuild data/villages_index.json and data/villages_bounds.geojson offline from existing tehsil files",
    )
    parser.add_argument(
        "--tehsil",
        action="append",
        default=[],
        help="Target distCode,tehsilCode (repeatable, e.g. --tehsil 05,026)",
    )
    parser.add_argument(
        "--district",
        action="append",
        default=[],
        help="Target districtCode (repeatable, e.g. --district 01 --district 02)",
    )
    parser.add_argument("--all-tehsils", action="store_true", help="Process all 143 tehsils across Haryana")
    parser.add_argument(
        "--skip-plots",
        action="store_true",
        help="Skip per-plot getPlotByPlotNo/getPlotInfo calls (fast statewide tehsil+village+reports sync)",
    )
    parser.add_argument("--workers", type=int, default=36, help="Concurrent HTTP workers (default: 36)")
    parser.add_argument(
        "--tehsil-workers",
        type=int,
        default=6,
        help="Concurrent tehsil assemblies in --skip-plots mode (default: 6)",
    )
    parser.add_argument("--limit", type=int, default=0, help="Optional max plots per village (0 = all)")
    parser.add_argument("--no-resume", action="store_true", help="Re-fetch existing JSON files")
    args = parser.parse_args()

    data_dir = Path(args.data_dir)
    data_dir.mkdir(parents=True, exist_ok=True)
    if args.rebuild_spatial_index:
        t0 = time.time()
        res = build_villages_spatial_index(data_dir)
        print(
            f"Rebuilt spatial index in {time.time()-t0:.2f}s: "
            f"{res['villageEntryCount']} village entries, {res['mappedGeoCount']} GeoJSON bounds",
            flush=True,
        )
        return 0

    ca_bundle = ensure_ca_bundle()
    client = HttpClient(ca_bundle=ca_bundle)

    print("Fetching Haryana state hierarchy & dashboard summaries...", flush=True)
    meta = fetch_state_and_hierarchy(client)

    all_v_list = (
        meta["allVillageUpdateSummary"].get("data", [])
        if isinstance(meta["allVillageUpdateSummary"], dict)
        else []
    )
    all_v_update_map: Dict[Tuple[str, str, str], Any] = {
        (str(x["districtCode"]), str(x["tehsilCode"]), str(x["villageCode"])): x
        for x in all_v_list
        if isinstance(x, dict)
    }

    target_tehsils_set = set(args.tehsil)
    target_districts_set = set(args.district)
    if not args.all_tehsils and not target_tehsils_set and not target_districts_set:
        target_tehsils_set = {"05,026"}

    target_pairs = []
    for db in meta["districts"]:
        dc = db["district"]["code"]
        for t in db["tehsils"]:
            tc = t["code"]
            if args.all_tehsils or dc in target_districts_set or f"{dc},{tc}" in target_tehsils_set:
                target_pairs.append((db, t))

    if not target_pairs:
        raise RuntimeError("No tehsils matched the provided filters")

    print(
        f"Districts: {len(meta['districts'])}, Target tehsils: {len(target_pairs)}, "
        f"skip_plots={args.skip_plots}, workers={args.workers}",
        flush=True,
    )

    all_nlams_parcels: List[Dict[str, Any]] = []
    all_nlams_discrepancies: List[Dict[str, Any]] = []
    run_summaries: List[Dict[str, Any]] = []
    nlams_dir = data_dir / "nlams"
    print_lock = threading.Lock()
    done_cnt = 0

    if args.skip_plots:
        with ThreadPoolExecutor(max_workers=args.workers) as village_ex, ThreadPoolExecutor(
            max_workers=min(args.tehsil_workers, len(target_pairs))
        ) as tehsil_ex:
            fut_map = {
                tehsil_ex.submit(
                    process_target_tehsil,
                    client,
                    meta,
                    db,
                    t,
                    all_v_update_map,
                    data_dir,
                    village_ex,
                    args.workers,
                    args.limit,
                    not args.no_resume,
                    True,
                ): (db, t)
                for db, t in target_pairs
            }
            for fut in as_completed(fut_map):
                db, t = fut_map[fut]
                dc = db["district"]["code"]
                dn = db["district"]["value"].strip()
                tc = t["code"]
                tn = t["value"].strip()
                s_meta, _, _ = fut.result()
                run_summaries.append(s_meta)
                with print_lock:
                    done_cnt += 1
                    st_lbl = "SKIP" if s_meta.get("skipped") else f"{s_meta['elapsedSeconds']}s"
                    print(
                        f"[{done_cnt}/{len(target_pairs)}] {dc} {dn} / {tc} {tn} -> {s_meta['file']} "
                        f"({s_meta['villageCount']} villages, {s_meta['bytes']/1024:.1f} KB, "
                        f"errs={s_meta['errorCount']}, {st_lbl})",
                        flush=True,
                    )
    else:
        with ThreadPoolExecutor(max_workers=min(args.workers, 16)) as village_ex:
            for idx, (db, t) in enumerate(target_pairs, start=1):
                dc = db["district"]["code"]
                dn = db["district"]["value"].strip()
                tc = t["code"]
                tn = t["value"].strip()
                print(f"[{idx}/{len(target_pairs)}] Processing target tehsil {dc} {dn} / {tc} {tn}...", flush=True)
                s_meta, parcels, discrepancies = process_target_tehsil(
                    client=client,
                    meta=meta,
                    dist_bundle=db,
                    tehsil_raw=t,
                    all_v_update_map=all_v_update_map,
                    data_dir=data_dir,
                    village_executor=village_ex,
                    workers=args.workers,
                    limit=args.limit,
                    resume=not args.no_resume,
                    skip_plots=False,
                )
                run_summaries.append(s_meta)
                if len(target_pairs) <= 3:
                    all_nlams_parcels.extend(parcels)
                    all_nlams_discrepancies.extend(discrepancies)
                # Persist per-tehsil NLAMS datasets incrementally and free memory immediately
                atomic_write_json(
                    nlams_dir / f"parcels_{dc}_{tc}.json",
                    {
                        "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                        "districtCode": dc,
                        "tehsilCode": tc,
                        "count": len(parcels),
                        "parcels": parcels,
                    },
                    indent=None,
                )
                atomic_write_json(
                    nlams_dir / f"discrepancies_{dc}_{tc}.json",
                    {
                        "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                        "districtCode": dc,
                        "tehsilCode": tc,
                        "count": len(discrepancies),
                        "discrepancies": discrepancies,
                    },
                    indent=None,
                )
                del parcels, discrepancies

        # Preserve combined nlams/parcels.json when running small plot batches (<= 3 tehsils)
        if all_nlams_parcels and len(target_pairs) <= 3:
            atomic_write_json(
                nlams_dir / "parcels.json",
                {
                    "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                    "targetTehsils": [f"{s['districtCode']},{s['tehsilCode']}" for s in run_summaries],
                    "count": len(all_nlams_parcels),
                    "parcels": all_nlams_parcels,
                },
                indent=None,
            )
            atomic_write_json(
                nlams_dir / "discrepancies.json",
                {
                    "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                    "targetTehsils": [f"{s['districtCode']},{s['tehsilCode']}" for s in run_summaries],
                    "count": len(all_nlams_discrepancies),
                    "discrepancies": all_nlams_discrepancies,
                },
                indent=None,
            )

    # Incremental rebuild of global catalogs from ALL files currently on disk in data/
    districts_catalog, all_fetched_summaries = scan_existing_tehsils_on_disk(meta, all_v_list, data_dir)
    atomic_write_json(data_dir / "districts.json", districts_catalog, indent=2)
    atomic_write_json(data_dir / "all_villages_summary.json", all_v_list, indent=None)
    atomic_write_json(data_dir / "derived_layers.json", meta["derivedLayers"], indent=2)

    # Write statewide tehsils_bounds.geojson from all fetched tehsils
    tehsil_bounds_features = []
    for s in all_fetched_summaries:
        w84 = s.get("boundsWgs84")
        if w84 and w84.get("bbox"):
            minx, miny, maxx, maxy = w84["bbox"]
            tehsil_bounds_features.append(
                {
                    "type": "Feature",
                    "id": f"{s['districtCode']}{s['tehsilCode']}",
                    "properties": {
                        "districtCode": s["districtCode"],
                        "districtName": s["districtName"],
                        "tehsilCode": s["tehsilCode"],
                        "tehsilName": s["tehsilName"],
                        "villageCount": s["villageCount"],
                        "totalPlotsFetched": s.get("totalPlotsFetched", 0),
                        "file": s["file"],
                    },
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [[[minx, miny], [maxx, miny], [maxx, maxy], [minx, maxy], [minx, miny]]],
                    },
                }
            )
    atomic_write_json(
        data_dir / "tehsils_bounds.geojson",
        {"type": "FeatureCollection", "features": tehsil_bounds_features},
        indent=2,
    )

    # Preserve existing nlams dataset counts if not rebuilt in this run
    existing_parcels_cnt = len(all_nlams_parcels)
    existing_disc_cnt = len(all_nlams_discrepancies)
    if args.skip_plots or len(target_pairs) > 3:
        try:
            existing_idx = json.loads((data_dir / "index.json").read_text(encoding="utf-8"))
            existing_parcels_cnt = existing_idx.get("nlamsDatasets", {}).get("parcelsCount", 0)
            existing_disc_cnt = existing_idx.get("nlamsDatasets", {}).get("discrepanciesCount", 0)
        except Exception:
            pass

    index_payload = {
        "schemaVersion": "2.0.0",
        "source": SOURCE_URL,
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "state": meta["state"],
        "wms": WMS_CONFIG,
        "districtDashboard": meta["districtDashboard"],
        "districtCount": len(districts_catalog),
        "tehsilCount": sum(d["tehsilCount"] for d in districts_catalog),
        "fetchedTehsilCount": len(all_fetched_summaries),
        "totalVillageSummaryRows": len(all_v_list),
        "targetTehsils": all_fetched_summaries,
        "nlamsDatasets": {
            "parcelsFile": "nlams/parcels.json",
            "parcelsCount": existing_parcels_cnt,
            "discrepanciesFile": "nlams/discrepancies.json",
            "discrepanciesCount": existing_disc_cnt,
        },
        "storageNote": (
            "All administrative hierarchy (23 districts, 143 tehsils, 7,104 village summaries) and "
            "fetched tehsil WebGIS JSON files are stored locally in data/ for direct local reads."
        ),
    }
    atomic_write_json(data_dir / "index.json", index_payload, indent=2)
    spatial_res = build_villages_spatial_index(data_dir)

    total_err = sum(t["errorCount"] for t in run_summaries)
    print(
        f"Done! Run tehsils: {len(run_summaries)} (on disk total: {len(all_fetched_summaries)}/143), "
        f"Spatial villages: {spatial_res['mappedGeoCount']}, Run errors: {total_err}",
        flush=True,
    )
    return 0 if total_err == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
