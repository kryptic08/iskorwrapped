#!/usr/bin/env python3
"""
Fetches LIVE official Philippine Statistics Authority (PSA) OpenSTAT JSON tables
into .cache/transparency/psa_openstat.json:
  1. 1E/IE/0011E3ANIE0.px — 2023 FIES Family Income & Expenditure (Cost of Living) by Region, Province & HUC
  2. 2E/CS/0012E4EVCP0.px — 2025 Annual Palay (Rice) & Corn Production (Metric Tons) by Region & Province
  3. 2E/AFC/0832E6CFNA0.px — 2022 Census of Agriculture: Number of Farms & Farmland Area (ha) by Region, Province & HUC
  4. 1B/LFS/0011B3FKEI1.px & 0021B3FKEI2.px — Labor Force Survey: Employed Persons, Jobs YoY & Employment Rate (through 2026)
  5. 1B/LFS/0161B3FADB2.px — Average Daily Basic Pay of Wage & Salary Workers (through July 2026)
"""
import json
import urllib.request
from pathlib import Path

BASE = "https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB"
ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "transparency"
CACHE.mkdir(parents=True, exist_ok=True)


def get_meta(tbl: str) -> dict:
    req = urllib.request.Request(f"{BASE}/{tbl}", headers={"User-Agent": "cowrapped-civic/1.0"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8-sig"))


def query_px(tbl: str, query_items: list[dict]) -> dict:
    payload = json.dumps({
        "query": query_items,
        "response": {"format": "json"},
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{BASE}/{tbl}",
        data=payload,
        headers={
            "User-Agent": "cowrapped-civic/1.0",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8-sig"))


def safe_num(v) -> float:
    try:
        s = str(v).strip().replace(",", "")
        if not s or s in ("..", "-", "…", "nan", "None"):
            return 0.0
        return float(s)
    except Exception:
        return 0.0


def main():
    out = {}

    # 1. 2023 FIES: Family Income & Annual Expenditure (Cost of Living) by Region, Province, HUC
    print("Fetching PSA 2023 FIES (Income & Cost of Living)...")
    t_fies = "1E/IE/0011E3ANIE0.px"
    m_fies = get_meta(t_fies)
    v_geo = m_fies["variables"][0]
    v_ind = m_fies["variables"][1]
    res_fies = query_px(t_fies, [
        {"code": v_geo["code"], "selection": {"filter": "all", "values": ["*"]}},
        {"code": v_ind["code"], "selection": {"filter": "all", "values": ["*"]}},
    ])
    geo_map = dict(zip(v_geo["values"], v_geo["valueTexts"]))
    ind_map = dict(zip(v_ind["values"], v_ind["valueTexts"]))
    fies_rows = {}
    for row in res_fies.get("data", []):
        g_name = geo_map.get(row["key"][0], row["key"][0]).strip()
        i_name = ind_map.get(row["key"][1], "").lower()
        val = safe_num(row["values"][0])
        rec = fies_rows.setdefault(g_name, {"families": 0, "annualIncomePhp": 0, "annualCostPhp": 0})
        if "families" in i_name:
            rec["families"] = round(val * 1000)
        elif "income" in i_name:
            rec["annualIncomePhp"] = round(val * 1000)
        elif "expenditure" in i_name:
            rec["annualCostPhp"] = round(val * 1000)
    out["fies2023"] = fies_rows
    print(f"  -> {len(fies_rows)} geolocations fetched (PH sample: {fies_rows.get('Philippines')})")

    # 2. 2025 Annual Palay (Rice) & Corn Production (Metric Tons) by Region & Province
    print("Fetching PSA 2025 Palay & Corn Harvest (Metric Tons)...")
    t_crop = "2E/CS/0012E4EVCP0.px"
    m_crop = get_meta(t_crop)
    c_vars = {v["code"]: v for v in m_crop["variables"]}
    v_ec = m_crop["variables"][0]
    v_cg = m_crop["variables"][1]
    v_cy = m_crop["variables"][2]
    v_cp = m_crop["variables"][3]
    # Pick Palay & Corn totals, Year 2025 (fallback 2024), Period Annual
    palay_code = next(c for c, t in zip(v_ec["values"], v_ec["valueTexts"]) if t.strip().lower() == "palay")
    corn_code = next(c for c, t in zip(v_ec["values"], v_ec["valueTexts"]) if t.strip().lower() == "corn")
    yr_2025 = next((c for c, t in zip(v_cy["values"], v_cy["valueTexts"]) if t.strip() == "2025"), v_cy["values"][-1])
    yr_2024 = next((c for c, t in zip(v_cy["values"], v_cy["valueTexts"]) if t.strip() == "2024"), v_cy["values"][-2])
    ann_code = next(c for c, t in zip(v_cp["values"], v_cp["valueTexts"]) if "annual" in t.lower())
    res_crop = query_px(t_crop, [
        {"code": v_ec["code"], "selection": {"filter": "item", "values": [palay_code, corn_code]}},
        {"code": v_cg["code"], "selection": {"filter": "all", "values": ["*"]}},
        {"code": v_cy["code"], "selection": {"filter": "item", "values": [yr_2024, yr_2025]}},
        {"code": v_cp["code"], "selection": {"filter": "item", "values": [ann_code]}},
    ])
    cg_map = dict(zip(v_cg["values"], v_cg["valueTexts"]))
    ec_map = dict(zip(v_ec["values"], v_ec["valueTexts"]))
    cy_map = dict(zip(v_cy["values"], v_cy["valueTexts"]))
    crop_rows = {}
    for row in res_crop.get("data", []):
        ec = ec_map.get(row["key"][0], "").strip().lower()
        g_name = cg_map.get(row["key"][1], "").strip().lstrip(".")
        yr = cy_map.get(row["key"][2], "").strip()
        val = safe_num(row["values"][0])
        rec = crop_rows.setdefault(g_name, {"palay2025Mt": 0.0, "palay2024Mt": 0.0, "corn2025Mt": 0.0, "corn2024Mt": 0.0})
        if ec == "palay" and yr == "2025":
            rec["palay2025Mt"] = round(val, 1)
        elif ec == "palay" and yr == "2024":
            rec["palay2024Mt"] = round(val, 1)
        elif ec == "corn" and yr == "2025":
            rec["corn2025Mt"] = round(val, 1)
        elif ec == "corn" and yr == "2024":
            rec["corn2024Mt"] = round(val, 1)
    out["crops2025"] = crop_rows
    print(f"  -> {len(crop_rows)} geolocations fetched (PH sample: {crop_rows.get('PHILIPPINES')})")

    # 3. 2022 Census of Agriculture: Number of Farms & Area (Hectares) by Region, Province & HUC
    print("Fetching PSA 2022 Census of Agriculture (Farms & Hectares)...")
    t_farm = "2E/AFC/0832E6CFNA0.px"
    m_farm = get_meta(t_farm)
    vf_geo = m_farm["variables"][0]
    vf_item = m_farm["variables"][1]
    res_farm = query_px(t_farm, [
        {"code": vf_geo["code"], "selection": {"filter": "all", "values": ["*"]}},
        {"code": vf_item["code"], "selection": {"filter": "all", "values": ["*"]}},
    ])
    fg_map = dict(zip(vf_geo["values"], vf_geo["valueTexts"]))
    fi_map = dict(zip(vf_item["values"], vf_item["valueTexts"]))
    farm_rows = {}
    for row in res_farm.get("data", []):
        g_name = fg_map.get(row["key"][0], "").strip().lstrip(".")
        it = fi_map.get(row["key"][1], "").lower()
        val = safe_num(row["values"][0])
        rec = farm_rows.setdefault(g_name, {"farmCount": 0, "farmAreaHa": 0.0, "avgFarmHa": 0.0})
        if "number of farms" in it:
            rec["farmCount"] = round(val)
        elif "average area" in it:
            rec["avgFarmHa"] = round(val, 2)
        elif "area of farms" in it:
            rec["farmAreaHa"] = round(val, 1)
    out["farms2022"] = farm_rows
    print(f"  -> {len(farm_rows)} geolocations fetched (PH sample: {farm_rows.get('PHILIPPINES')})")

    # 4. Labor Force Survey: Exact 2024-2026 Employed Persons, Jobs Created YoY & Average Daily Basic Pay
    print("Fetching PSA Labor Force Survey (Jobs & Daily Basic Pay 2024-2026)...")
    m_lfs = get_meta("1B/LFS/0011B3FKEI1.px")
    vy, vm, vl, vs = m_lfs["variables"]
    yr_codes = [c for c, t in zip(vy["values"], vy["valueTexts"]) if t.strip() in ("2024", "2025", "2026")]
    mo_codes = [c for c, t in zip(vm["values"], vm["valueTexts"]) if t.strip() in ("Annual", "September", "July", "August")]
    both_code = next(c for c, t in zip(vs["values"], vs["valueTexts"]) if "both" in t.lower())
    res_lfs = query_px("1B/LFS/0011B3FKEI1.px", [
        {"code": vy["code"], "selection": {"filter": "item", "values": yr_codes}},
        {"code": vm["code"], "selection": {"filter": "item", "values": mo_codes}},
        {"code": vl["code"], "selection": {"filter": "all", "values": ["*"]}},
        {"code": vs["code"], "selection": {"filter": "item", "values": [both_code]}},
    ])
    ymap = dict(zip(vy["values"], vy["valueTexts"]))
    mmap = dict(zip(vm["values"], vm["valueTexts"]))
    lmap = dict(zip(vl["values"], vl["valueTexts"]))
    lfs_clean = {}
    for row in res_lfs.get("data", []):
        yr_t = ymap.get(row["key"][0], "").strip()
        mo_t = mmap.get(row["key"][1], "").strip()
        lv_t = lmap.get(row["key"][2], "").strip()
        val = safe_num(row["values"][0])
        if val > 0:
            lfs_clean.setdefault(f"{yr_t}-{mo_t}", {})[lv_t] = round(val * 1000)
    out["lfsLevels"] = lfs_clean

    m_pay = get_meta("1B/LFS/0161B3FADB2.px")
    vi, vpy, vpr = m_pay["variables"]
    py_codes = [c for c, t in zip(vpy["values"], vpy["valueTexts"]) if t.strip() in ("2024", "2025", "2026")]
    res_pay = query_px("1B/LFS/0161B3FADB2.px", [
        {"code": vi["code"], "selection": {"filter": "all", "values": ["*"]}},
        {"code": vpy["code"], "selection": {"filter": "item", "values": py_codes}},
        {"code": vpr["code"], "selection": {"filter": "all", "values": ["*"]}},
    ])
    imap = dict(zip(vi["values"], vi["valueTexts"]))
    pymap = dict(zip(vpy["values"], vpy["valueTexts"]))
    prmap = dict(zip(vpr["values"], vpr["valueTexts"]))
    pay_clean = {}
    for row in res_pay.get("data", []):
        ind_t = imap.get(row["key"][0], "").strip().lstrip(".")
        yr_t = pymap.get(row["key"][1], "").strip()
        ref_t = prmap.get(row["key"][2], "").strip()
        val = safe_num(row["values"][0])
        if val > 0:
            pay_clean.setdefault(f"{yr_t}-{ref_t}", {})[ind_t] = round(val, 2)
    out["avgDailyBasicPay"] = pay_clean

    # Save cached PSA JSON
    out_path = CACHE / "psa_openstat.json"
    out_path.write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nSaved {out_path} ({out_path.stat().st_size / 1e3:.1f} KB)")
    for k in sorted(lfs_clean.keys()):
        print("  LFS", k, "->", lfs_clean[k])
    for k in sorted(pay_clean.keys()):
        d = pay_clean[k]
        print("  PAY", k, "-> TOTAL:", d.get("TOTAL"), "| AGRI:", d.get("AGRICULTURE"), "| IND:", d.get("INDUSTRY"), "| SVC:", d.get("SERVICES"))


if __name__ == "__main__":
    main()
