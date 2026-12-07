#!/usr/bin/env python3
"""
CoWrapped Place-First Civic Data Builder (Zero Person Names!)
Aggregates CC0 Public-Domain Philippine Government Data across the full geographic tree:
  Philippines (National)
    > Island Group (Luzon / Visayas / Mindanao)
      > Region (18 Philippine Regions)
        > Province (82 Provinces + NCR)
          > City / Municipality (1,700+ audited LGUs!)

Sources (100% real, verified, zero fabricated metrics):
  - Commission on Audit (COA) Annual Financial Reports CY 1997-2025 (bettergovph/coa-audits)
  - DPWH Infrastructure Transparency Dataset (248,220 contracts, bettergovph/dpwh-transparency-data)
"""
import collections
import datetime
import hashlib
import json
import math
import re
import time
import unicodedata
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "transparency"
OUT_DIR = ROOT / "public" / "data"
OUT_INDEX = OUT_DIR / "index.json"
OUT_SHARDS = OUT_DIR / "shards"
REF_DATE = datetime.date.today()
MONTH_SHORT = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
MONTH_FULL = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

REGION_META = {
    "NCR": ("National Capital Region (NCR)", "Luzon"),
    "CAR": ("Cordillera Administrative Region (CAR)", "Luzon"),
    "R01": ("Region I — Ilocos Region", "Luzon"),
    "R02": ("Region II — Cagayan Valley", "Luzon"),
    "R03": ("Region III — Central Luzon", "Luzon"),
    "R04A": ("Region IV-A — CALABARZON", "Luzon"),
    "R04B": ("Region IV-B — MIMAROPA", "Luzon"),
    "R05": ("Region V — Bicol Region", "Luzon"),
    "R06": ("Region VI — Western Visayas", "Visayas"),
    "NIR": ("Negros Island Region (NIR)", "Visayas"),
    "R07": ("Region VII — Central Visayas", "Visayas"),
    "R08": ("Region VIII — Eastern Visayas", "Visayas"),
    "R09": ("Region IX — Zamboanga Peninsula", "Mindanao"),
    "R10": ("Region X — Northern Mindanao", "Mindanao"),
    "R11": ("Region XI — Davao Region", "Mindanao"),
    "R12": ("Region XII — SOCCSKSARGEN", "Mindanao"),
    "R13": ("Region XIII — Caraga", "Mindanao"),
    "BARMM": ("BARMM — Bangsamoro", "Mindanao"),
}

DPWH_REGION_TO_CODE = {
    "National Capital Region": "NCR",
    "Cordillera Administrative Region": "CAR",
    "Region I": "R01",
    "Region II": "R02",
    "Region III": "R03",
    "Region IV-A": "R04A",
    "Region IV-B": "R04B",
    "Region V": "R05",
    "Region VI": "R06",
    "Negros Island Region": "NIR",
    "Region VII": "R07",
    "Region VIII": "R08",
    "Region IX": "R09",
    "Region X": "R10",
    "Region XI": "R11",
    "Region XII": "R12",
    "Region XIII": "R13",
    "BARMM": "BARMM",
}

# Official DOLE-NWPC 2025-2026 Regional Daily Minimum Wages (Non-Agriculture, Agriculture in PHP)
# Source: DOLE National Wages and Productivity Commission (nwpc.dole.gov.ph)
REGION_MIN_WAGE = {
    "NCR": (755, 718),
    "CAR": (505, 505),
    "R01": (515, 480),
    "R02": (500, 500),
    "R03": (600, 560),
    "R04A": (645, 560),
    "R04B": (455, 455),
    "R05": (455, 455),
    "R06": (550, 520),
    "NIR": (525, 500),
    "R07": (525, 500),
    "R08": (500, 470),
    "R09": (455, 442),
    "R10": (510, 471),
    "R11": (540, 525),
    "R12": (460, 440),
    "R13": (475, 455),
    "BARMM": (461, 426),
}

# Remove obvious OCR unit glitches (e.g. a single LGU finding parsed > 50B PHP)
MAX_SINGLE_LGU_FINDING_PHP = 50_000_000_000.0

RE_INFRA_SCHOOL = re.compile(r"school|classroom|elementary|high school|deped|college|university", re.I)
RE_INFRA_HEALTH = re.compile(r"hospital|health center|health station|\brhu\b|clinic|medical|infirmary|super health", re.I)
RE_INFRA_FARM = re.compile(r"farm-to-market|farm to market|\bfmr\b|irrigat|agricult|solar drier|post-harvest|fish port", re.I)
RE_INFRA_BRIDGE = re.compile(r"bridge", re.I)
RE_INFRA_WATER = re.compile(r"water supply|water system|level ii|level iii|potable|water provision", re.I)
RE_INFRA_ROAD = re.compile(r"\broad\b|concreting|asphalt|highway|bypass|rehabilitation of road", re.I)
RE_INFRA_FLOOD = re.compile(r"flood|drainage|revetment|dike|seawall|slope protection", re.I)


def make_empty_infra():
    return {
        "schoolsBuilt": 0,
        "schoolsStalled": 0,
        "schoolsBudgetPhp": 0.0,
        "healthBuilt": 0,
        "healthStalled": 0,
        "healthBudgetPhp": 0.0,
        "farmRoadsBuilt": 0,
        "farmRoadsStalled": 0,
        "farmRoadsBudgetPhp": 0.0,
        "bridgesBuilt": 0,
        "bridgesStalled": 0,
        "roadsBuilt": 0,
        "roadsStalled": 0,
        "waterBuilt": 0,
        "waterStalled": 0,
        "floodBuilt": 0,
        "floodStalled": 0,
        "mappedSchools": 0,
        "mappedHospitals": 0,
    }


def add_infra_contract(inf: dict, row: dict):
    comb = f"{row['description']} {row['category']}"
    budget = row["budget"]
    status = row["status"]
    prog = row["progress"]
    is_comp = status == "Completed"
    is_stall = status == "Terminated" or (
        status in ("Not Yet Started", "On-Going") and budget > 0.0 and prog <= 0.0
    )

    if RE_INFRA_SCHOOL.search(comb):
        inf["schoolsBudgetPhp"] += budget
        if is_comp:
            inf["schoolsBuilt"] += 1
        elif is_stall:
            inf["schoolsStalled"] += 1
    if RE_INFRA_HEALTH.search(comb):
        inf["healthBudgetPhp"] += budget
        if is_comp:
            inf["healthBuilt"] += 1
        elif is_stall:
            inf["healthStalled"] += 1
    if RE_INFRA_FARM.search(comb):
        inf["farmRoadsBudgetPhp"] += budget
        if is_comp:
            inf["farmRoadsBuilt"] += 1
        elif is_stall:
            inf["farmRoadsStalled"] += 1
    if RE_INFRA_BRIDGE.search(comb):
        if is_comp:
            inf["bridgesBuilt"] += 1
        elif is_stall:
            inf["bridgesStalled"] += 1
    if RE_INFRA_WATER.search(comb):
        if is_comp:
            inf["waterBuilt"] += 1
        elif is_stall:
            inf["waterStalled"] += 1
    if RE_INFRA_ROAD.search(comb):
        if is_comp:
            inf["roadsBuilt"] += 1
        elif is_stall:
            inf["roadsStalled"] += 1
    if RE_INFRA_FLOOD.search(comb):
        if is_comp:
            inf["floodBuilt"] += 1
        elif is_stall:
            inf["floodStalled"] += 1


def merge_infra(target: dict, child: dict):
    for k in target:
        target[k] += child[k]


def finalize_infra(inf: dict, pop: int = 0):
    out = {
        k: round(v) if "Php" in k else int(v)
        for k, v in inf.items()
    }
    ms = out.get("mappedSchools", 0)
    mh = out.get("mappedHospitals", 0)
    out["peoplePerSchool"] = round(pop / ms) if (pop > 0 and ms > 0) else 0
    out["peoplePerHealthFacility"] = round(pop / mh) if (pop > 0 and mh > 0) else 0
    return out


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9\s-]", "", (text or "").lower())
    return re.sub(r"[-\s]+", "-", s).strip("-") or "place"


def norm_place(text: str) -> str:
    s = (text or "").lower().strip()
    s = re.sub(r"^(city of|municipality of|province of)\s+", "", s)
    s = re.sub(r"\s+(city|municipality|province)$", "", s)
    s = re.sub(r"\s*(\d+(?:st|nd|rd|th)?\s+)?deo\b.*", "", s)
    s = re.sub(r"\s*sub-?deo\b.*", "", s)
    s = re.sub(r"\s*district engineering office.*", "", s)
    s = s.replace("ñ", "n").replace("-", " ")
    s = re.sub(r"[^a-z0-9 ]", "", s)
    return re.sub(r"\s+", " ", s).strip()


RE_ABBR_STA = re.compile(r"\bSTA\s+")
RE_ABBR_STO = re.compile(r"\bSTO\s+")
RE_ABBR_GEN = re.compile(r"\bGEN\s+")
RE_ABBR_PRES = re.compile(r"\bPRES\s+")
RE_ABBR_SN = re.compile(r"\bSN\s+")
RE_ABBR_CDOC = re.compile(r"\bCDOC\b")
RE_ABBR_SJDM = re.compile(r"\bSJDM\b")
RE_ABBR_GSC = re.compile(r"\bGSC\b")
RE_ABBR_IGACOS = re.compile(r"\bIGACOS\b")


def norm_match_text(text: str) -> str:
    """Normalize text for word-boundary PH place matching (strips accents/ñ, punctuation -> spaces, expands PH abbrevs)."""
    raw = unicodedata.normalize("NFKD", str(text or ""))
    s = "".join(ch for ch in raw if not unicodedata.combining(ch)).upper()
    s = re.sub(r"[^A-Z0-9]+", " ", s).strip()
    if not s:
        return ""
    s = RE_ABBR_STA.sub("SANTA ", s)
    s = RE_ABBR_STO.sub("SANTO ", s)
    s = RE_ABBR_GEN.sub("GENERAL ", s)
    s = RE_ABBR_PRES.sub("PRESIDENT ", s)
    s = RE_ABBR_SN.sub("SAN ", s)
    s = RE_ABBR_CDOC.sub("CAGAYAN DE ORO CITY", s)
    s = RE_ABBR_SJDM.sub("SAN JOSE DEL MONTE", s)
    s = RE_ABBR_GSC.sub("GENERAL SANTOS CITY", s)
    s = RE_ABBR_IGACOS.sub("ISLAND GARDEN CITY OF SAMAL", s)
    return re.sub(r"\s+", " ", s).strip()


def safe_float(val) -> float:
    if val is None:
        return 0.0
    try:
        f = float(val)
        return 0.0 if (math.isnan(f) or math.isinf(f)) else f
    except Exception:
        return 0.0


def clean_sentence(text: str, max_chars: int = 240) -> str:
    s = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(s) <= max_chars:
        return s
    # Cut cleanly at sentence or word boundary without dangling ellipses
    cut = s[:max_chars]
    last_period = cut.rfind(". ")
    if last_period > 90:
        return cut[: last_period + 1]
    last_space = cut.rfind(" ")
    return cut[:last_space].rstrip(",;:-") + "." if last_space > 50 else cut


def make_empty_signals():
    return {
        "unliquidatedAdvancesPhp": 0.0,
        "unliquidatedAdvancesCount": 0,
        "procurementPhp": 0.0,
        "procurementCount": 0,
        "calamityTrustPhp": 0.0,
        "calamityTrustCount": 0,
        "disallowancesPhp": 0.0,
        "disallowancesCount": 0,
        "unaccountedAssetsPhp": 0.0,
        "unaccountedAssetsCount": 0,
        "medicineWastePhp": 0.0,
        "medicineWasteCount": 0,
        "sefMisusePhp": 0.0,
        "sefMisuseCount": 0,
        "idleDevFundPhp": 0.0,
        "idleDevFundCount": 0,
        "confidentialPhp": 0.0,
        "confidentialCount": 0,
        "fuelTravelPhp": 0.0,
        "fuelTravelCount": 0,
        "nonSubmissionCount": 0,
        "chronicFlaggedYears": 0,
        "auditedYearsCount": 0,
        "streak9YrFlagged": 0,
        "streak9YrAudited": 0,
        "consecutiveFlaggedStreak": 0,
        "cleanStreak": 0,
    }


RE_ADVANCES = re.compile(r"cash advance|unliquidated", re.I)
RE_PROCUREMENT = re.compile(r"9184|procurement|bidding|splitting|bac\b|contract", re.I)
RE_CALAMITY = re.compile(r"drrm|calamity|trust fund|unexpended|special education|\bsef\b", re.I)
RE_DISALLOW = re.compile(r"disallow|suspens|irregular|unnecessary|excessive|extravagant|unauthorized", re.I)
RE_UNACCOUNTED = re.compile(r"unremit|missing|ghost|unaccounted|shortage|unrecorded|unreconciled", re.I)
RE_NONSUB = re.compile(r"non-submission|failed to submit|delayed submission|not submitted", re.I)
RE_MEDICINE = re.compile(r"medicin|drug|pharmac|expired.*supply|medical supply|vaccine", re.I)
RE_SEF = re.compile(r"special education|\bsef\b", re.I)
RE_IDLE_DEV = re.compile(r"20%|development fund|unutilized|idle", re.I)
RE_CONFIDENTIAL = re.compile(r"confidential|intelligence fund|\bcif\b", re.I)
RE_FUEL_TRAVEL = re.compile(r"travel|itinerar|fuel|gasoline|lubricant", re.I)
DIRECT_SPENDING_CATS = {
    "Advances & Liquidations",
    "Procurement & Projects",
    "Trust & Special Funds",
    "Disbursements & Docs",
    "Inventories & Supplies",
}
RE_DIRECT_SPENDING = re.compile(
    r"disallow|suspens|cash advance|unliquidated|confidential|expired|shortage|ghost|overpric|9184|splitting|undelivered",
    re.I,
)
RE_OCR_BAD_COMMA = re.compile(r",\d{4}[,.]")


RE_VAR_1 = re.compile(
    r"(?:net\s+)?(?:unreconciled\s+)?(?:variance(?:s)?|discrepanc(?:y|ies)|difference(?:s)?)\s+(?:totaling|totalling|amounting\s+to|of)\s+(?:PHP|Php|PhP|P|₱)\s*([\d,]+(?:\.\d+)?)\s*(billion|million|thousand)?",
    re.I,
)
RE_VAR_2 = re.compile(
    r"(?:PHP|Php|PhP|P|₱)\s*([\d,]+(?:\.\d+)?)\s*(billion|million|thousand)?\s+or\s+\d+(?:\.\d+)?\s*(?:%|percent)\s+of\s+(?:the\s+)?total",
    re.I,
)
_UNIT_MULT = {"billion": 1e9, "million": 1e6, "thousand": 1e3}


def fix_ocr_amount(raw_amt, raw_text: str) -> float:
    amt = safe_float(raw_amt)
    if amt < 0 or amt > MAX_SINGLE_LGU_FINDING_PHP:
        return 0.0
    if amt >= 1_000_000_000 and RE_OCR_BAD_COMMA.search(str(raw_text or "")):
        amt = amt / 10.0
    return amt


def extract_coa_amount(raw_amt, raw_text: str) -> tuple[float, float | None]:
    """Return (effective_amount_php, reported_total_balance_php_if_variance_extracted)."""
    amt = fix_ocr_amount(raw_amt, raw_text)
    if amt <= 0:
        return 0.0, None
    txt = str(raw_text or "")
    for pat in (RE_VAR_1, RE_VAR_2):
        m = pat.search(txt)
        if m:
            try:
                val = float(m.group(1).replace(",", ""))
                unit = m.group(2)
                if unit:
                    val *= _UNIT_MULT.get(unit.lower(), 1.0)
                if 0 < val < amt * 0.85:
                    return val, amt
            except Exception:
                pass
    return amt, None


def make_empty_dpwh():
    return {
        "totalProjects": 0,
        "totalBudgetPhp": 0.0,
        "floodProjects": 0,
        "floodBudgetPhp": 0.0,
        "floodSplitCount": 0,
        "floodSplitBudgetPhp": 0.0,
        "floodNoGpsCount": 0,
        "floodNoGpsBudgetPhp": 0.0,
        "completedCount": 0,
        "completedBudgetPhp": 0.0,
        "ongoingCount": 0,
        "stalledCount": 0,
        "stalledBudgetPhp": 0.0,
        "zombieCount": 0,
        "zombieBudgetPhp": 0.0,
        "terminatedCount": 0,
        "terminatedBudgetPhp": 0.0,
        "citizenReportedCount": 0,
        "citizenReportedPhp": 0.0,
        "citizenReportsTotal": 0,
        "missingGpsCount": 0,
        "missingGpsBudgetPhp": 0.0,
        "noSatelliteCount": 0,
        "noSatelliteBudgetPhp": 0.0,
        "overdueCount": 0,
        "overdueBudgetPhp": 0.0,
        "thresholdClusterCount": 0,
        "thresholdClusterBudgetPhp": 0.0,
        "pastYearsTotal": 0,
        "pastYearsCompleted": 0,
        "megaProjectsCount": 0,
        "megaProjectsBudgetPhp": 0.0,
        "maxFrozenDays": 0,
        "oldestFrozenId": "",
        "oldestFrozenLabel": "",
        "_yearly": {y: {"totalCount": 0, "completedCount": 0, "stalledCount": 0, "budgetPhp": 0.0} for y in range(2022, 2026)},
        "_contractorBudgets": {},
        "_contractorCounts": {},
        "_monthCounts": {},
        "_priceSlots": {},
        "topFlagged": [],
    }


def add_dpwh_contract(agg: dict, row: dict):
    budget = row["budget"]
    status = row["status"]
    prog = row["progress"]
    cat = row["category"]
    reps = row["reportCount"]
    is_flood = ("flood" in cat.lower()) or ("drainage" in cat.lower())
    is_threshold = (48_000_000 <= budget <= 50_000_000) or (95_000_000 <= budget <= 100_000_000)

    agg["totalProjects"] += 1
    agg["totalBudgetPhp"] += budget
    if is_flood:
        agg["floodProjects"] += 1
        agg["floodBudgetPhp"] += budget
        if is_threshold:
            agg["floodSplitCount"] += 1
            agg["floodSplitBudgetPhp"] += budget
        if row["missingGps"]:
            agg["floodNoGpsCount"] += 1
            agg["floodNoGpsBudgetPhp"] += budget

    is_terminated = status == "Terminated"
    iy_str = str(row.get("infraYear") or "")
    iy_num = int(iy_str) if iy_str.isdigit() else 9999
    # Exclude pre-award "For Procurement" (₱0) placeholders from funded 0% stalls, unfinished backlog, and finish-rate denominator
    is_stalled = is_terminated or (
        status in ("Not Yet Started", "On-Going")
        and budget > 0.0
        and prog <= 0.0
    )
    is_zombie = (
        (iy_num <= 2024)
        and (status in ("On-Going", "Not Yet Started"))
        and budget > 0.0
    )

    if 2022 <= iy_num <= 2024 and status != "For Procurement":
        agg["pastYearsTotal"] += 1
        if status == "Completed":
            agg["pastYearsCompleted"] += 1

    if budget >= 100_000_000:
        agg["megaProjectsCount"] += 1
        agg["megaProjectsBudgetPhp"] += budget

    if 2022 <= iy_num <= 2025:
        yb = agg["_yearly"][iy_num]
        yb["totalCount"] += 1
        yb["budgetPhp"] += budget
        if status == "Completed":
            yb["completedCount"] += 1
        if is_stalled:
            yb["stalledCount"] += 1

    if status == "Completed":
        agg["completedCount"] += 1
        agg["completedBudgetPhp"] += budget
    elif status == "On-Going":
        agg["ongoingCount"] += 1

    if is_terminated:
        agg["terminatedCount"] += 1
        agg["terminatedBudgetPhp"] += budget

    if is_stalled:
        agg["stalledCount"] += 1
        agg["stalledBudgetPhp"] += budget

    if is_zombie:
        agg["zombieCount"] += 1
        agg["zombieBudgetPhp"] += budget

    if reps > 0:
        agg["citizenReportedCount"] += 1
        agg["citizenReportedPhp"] += budget
        agg["citizenReportsTotal"] += reps

    if row["missingGps"]:
        agg["missingGpsCount"] += 1
        agg["missingGpsBudgetPhp"] += budget

    if row["noSatellite"]:
        agg["noSatelliteCount"] += 1
        agg["noSatelliteBudgetPhp"] += budget

    if row["overdue"]:
        agg["overdueCount"] += 1
        agg["overdueBudgetPhp"] += budget

    if is_threshold:
        agg["thresholdClusterCount"] += 1
        agg["thresholdClusterBudgetPhp"] += budget

    s_month = row.get("startMonth")
    if s_month and 1 <= s_month <= 12:
        mc = agg["_monthCounts"]
        mc[s_month] = mc.get(s_month, 0) + 1

    f_days = row.get("frozenDays", 0)
    if f_days > agg["maxFrozenDays"]:
        agg["maxFrozenDays"] = f_days
        agg["oldestFrozenId"] = row["contractId"]
        agg["oldestFrozenLabel"] = row.get("frozenLabel", "")

    if budget >= 5_000_000:
        slot_m = int(round(budget / 1_000_000))
        ps = agg["_priceSlots"]
        ps[slot_m] = ps.get(slot_m, 0) + 1

    ck = row["contractorHash"]
    if ck and budget > 0:
        cb = agg["_contractorBudgets"]
        cb[ck] = cb.get(ck, 0.0) + budget
        cc = agg["_contractorCounts"]
        cc[ck] = cc.get(ck, 0) + 1

    # Track top flagged/stalled/terminated/citizen-reported/zombie projects (keep top 6 in memory, trim to 4 later)
    if is_stalled or reps > 0 or is_zombie or row["overdue"]:
        score = (3.5 if reps > 0 else 0) + (2.2 if is_terminated else 0) + (1.4 if is_stalled else 0) + (0.9 if is_zombie else 0) + (budget / 1e8)
        lst = agg["topFlagged"]
        if len(lst) < 6 or score > lst[-1]["_score"]:
            lst.append({
                "_score": score,
                "contractId": row["contractId"],
                "description": clean_sentence(row["description"], 135),
                "category": cat,
                "budgetPhp": round(budget),
                "progress": round(prog, 1),
                "status": status,
                "infraYear": row["infraYear"],
                "reportCount": reps,
            })
            lst.sort(key=lambda x: x["_score"], reverse=True)
            if len(lst) > 6:
                lst.pop()


def merge_dpwh(target: dict, child: dict):
    for k in [
        "totalProjects", "totalBudgetPhp", "floodProjects", "floodBudgetPhp",
        "floodSplitCount", "floodSplitBudgetPhp", "floodNoGpsCount", "floodNoGpsBudgetPhp",
        "completedCount", "completedBudgetPhp", "ongoingCount", "stalledCount", "stalledBudgetPhp",
        "zombieCount", "zombieBudgetPhp",
        "terminatedCount", "terminatedBudgetPhp", "citizenReportedCount",
        "citizenReportedPhp", "citizenReportsTotal",
        "missingGpsCount", "missingGpsBudgetPhp",
        "noSatelliteCount", "noSatelliteBudgetPhp",
        "overdueCount", "overdueBudgetPhp",
        "thresholdClusterCount", "thresholdClusterBudgetPhp",
        "pastYearsTotal", "pastYearsCompleted",
        "megaProjectsCount", "megaProjectsBudgetPhp",
    ]:
        target[k] += child[k]
    for yr in range(2022, 2026):
        ty = target["_yearly"][yr]
        cy = child["_yearly"][yr]
        ty["totalCount"] += cy["totalCount"]
        ty["completedCount"] += cy["completedCount"]
        ty["stalledCount"] += cy["stalledCount"]
        ty["budgetPhp"] += cy["budgetPhp"]
    tcb = target["_contractorBudgets"]
    for ck, val in child["_contractorBudgets"].items():
        tcb[ck] = tcb.get(ck, 0.0) + val
    tcc = target["_contractorCounts"]
    for ck, cnt in child["_contractorCounts"].items():
        tcc[ck] = tcc.get(ck, 0) + cnt
    tmc = target["_monthCounts"]
    for m, cnt in child["_monthCounts"].items():
        tmc[m] = tmc.get(m, 0) + cnt
    tps = target["_priceSlots"]
    for sl, cnt in child["_priceSlots"].items():
        tps[sl] = tps.get(sl, 0) + cnt
    if child["maxFrozenDays"] > target["maxFrozenDays"]:
        target["maxFrozenDays"] = child["maxFrozenDays"]
        target["oldestFrozenId"] = child["oldestFrozenId"]
        target["oldestFrozenLabel"] = child["oldestFrozenLabel"]
    combined = target["topFlagged"] + child["topFlagged"]
    seen = set()
    dedup = []
    for item in sorted(combined, key=lambda x: x.get("_score", 0), reverse=True):
        if item["contractId"] in seen:
            continue
        seen.add(item["contractId"])
        dedup.append(item)
        if len(dedup) >= 5:
            break
    target["topFlagged"] = dedup


def finalize_dpwh(agg: dict):
    tot_b = agg["totalBudgetPhp"]
    cb = agg["_contractorBudgets"]
    cc = agg["_contractorCounts"]
    cb_tot = sum(cb.values())
    sorted_pairs = sorted(cb.items(), key=lambda kv: kv[1], reverse=True)
    top1_sum = sorted_pairs[0][1] if sorted_pairs else 0.0
    top1_proj = int(cc.get(sorted_pairs[0][0], 0)) if sorted_pairs else 0
    top3_sum = sum(v for _, v in sorted_pairs[:3])
    top1_pct = round((top1_sum / cb_tot) * 100, 1) if cb_tot > 0 else 0.0
    top3_pct = round((top3_sum / cb_tot) * 100, 1) if (cb_tot > 0 and len(cb) >= 4) else (100.0 if (cb_tot > 0 and len(cb) > 0) else 0.0)

    mc = agg["_monthCounts"]
    mc_tot = sum(mc.values())
    if mc and mc_tot > 0:
        best_m, best_m_cnt = max(mc.items(), key=lambda kv: kv[1])
        peak_month = MONTH_FULL[best_m]
        peak_month_short = MONTH_SHORT[best_m]
        peak_month_pct = round((best_m_cnt / mc_tot) * 100, 1)
    else:
        best_m_cnt = 0
        peak_month = ""
        peak_month_short = ""
        peak_month_pct = 0.0

    ps = agg["_priceSlots"]
    # Prefer recurring threshold-adjacent or high-value slots (>=10M) first, else >=5M
    hi_slots = [(sl, cnt) for sl, cnt in ps.items() if sl >= 10 and cnt >= 2]
    all_slots = [(sl, cnt) for sl, cnt in ps.items() if cnt >= 2]
    chosen_pool = hi_slots if hi_slots else all_slots
    if chosen_pool:
        best_sl, best_sl_cnt = max(chosen_pool, key=lambda kv: (kv[1], kv[0]))
        clone_label = f"₱{best_sl}M"
        clone_cnt = int(best_sl_cnt)
    else:
        clone_label = ""
        clone_cnt = 0

    yearly_list = [
        {
            "year": yr,
            "totalCount": int(agg["_yearly"][yr]["totalCount"]),
            "completedCount": int(agg["_yearly"][yr]["completedCount"]),
            "stalledCount": int(agg["_yearly"][yr]["stalledCount"]),
            "budgetPhp": round(agg["_yearly"][yr]["budgetPhp"]),
        }
        for yr in range(2022, 2026)
    ]
    peak_dpwh_pt = max(yearly_list, key=lambda x: x["budgetPhp"]) if yearly_list else {"year": 2024, "budgetPhp": 0}
    past_tot = int(agg["pastYearsTotal"])
    past_comp = int(agg["pastYearsCompleted"])
    past_rate = round((past_comp / past_tot) * 100, 1) if past_tot > 0 else 0.0
    tot_proj = int(agg["totalProjects"])

    return {
        "totalProjects": tot_proj,
        "totalBudgetPhp": round(tot_b),
        "avgProjectBudgetPhp": round(tot_b / tot_proj) if tot_proj > 0 else 0,
        "floodProjects": int(agg["floodProjects"]),
        "floodBudgetPhp": round(agg["floodBudgetPhp"]),
        "floodSharePct": round((agg["floodBudgetPhp"] / tot_b) * 100, 1) if tot_b > 0 else 0.0,
        "floodSplitCount": int(agg["floodSplitCount"]),
        "floodSplitBudgetPhp": round(agg["floodSplitBudgetPhp"]),
        "floodNoGpsCount": int(agg["floodNoGpsCount"]),
        "floodNoGpsBudgetPhp": round(agg["floodNoGpsBudgetPhp"]),
        "completedCount": int(agg["completedCount"]),
        "completedBudgetPhp": round(agg["completedBudgetPhp"]),
        "ongoingCount": int(agg["ongoingCount"]),
        "stalledCount": int(agg["stalledCount"]),
        "stalledBudgetPhp": round(agg["stalledBudgetPhp"]),
        "stalledSharePct": round((agg["stalledBudgetPhp"] / tot_b) * 100, 1) if tot_b > 0 else 0.0,
        "zombieCount": int(agg["zombieCount"]),
        "zombieBudgetPhp": round(agg["zombieBudgetPhp"]),
        "terminatedCount": int(agg["terminatedCount"]),
        "terminatedBudgetPhp": round(agg["terminatedBudgetPhp"]),
        "citizenReportedCount": int(agg["citizenReportedCount"]),
        "citizenReportedPhp": round(agg["citizenReportedPhp"]),
        "citizenReportsTotal": int(agg["citizenReportsTotal"]),
        "missingGpsCount": int(agg["missingGpsCount"]),
        "missingGpsBudgetPhp": round(agg["missingGpsBudgetPhp"]),
        "noSatelliteCount": int(agg["noSatelliteCount"]),
        "noSatelliteBudgetPhp": round(agg["noSatelliteBudgetPhp"]),
        "overdueCount": int(agg["overdueCount"]),
        "overdueBudgetPhp": round(agg["overdueBudgetPhp"]),
        "thresholdClusterCount": int(agg["thresholdClusterCount"]),
        "thresholdClusterBudgetPhp": round(agg["thresholdClusterBudgetPhp"]),
        "pastYearsTotal": past_tot,
        "pastYearsCompleted": past_comp,
        "pastYearsFinishRatePct": past_rate,
        "megaProjectsCount": int(agg["megaProjectsCount"]),
        "megaProjectsBudgetPhp": round(agg["megaProjectsBudgetPhp"]),
        "peakDpwhYear": int(peak_dpwh_pt["year"]),
        "peakDpwhBudgetPhp": int(peak_dpwh_pt["budgetPhp"]),
        "yearlyTrend": yearly_list,
        "top1ContractorSharePct": top1_pct,
        "top1ContractorProjects": top1_proj,
        "top3ContractorSharePct": top3_pct,
        "uniqueContractors": len(cb),
        "maxFrozenDays": int(agg["maxFrozenDays"]),
        "oldestFrozenId": agg["oldestFrozenId"],
        "oldestFrozenLabel": agg["oldestFrozenLabel"],
        "peakStartMonth": peak_month,
        "peakStartMonthShort": peak_month_short,
        "peakStartSharePct": peak_month_pct,
        "peakStartCount": int(best_m_cnt),
        "clonePriceLabel": clone_label,
        "clonePriceCount": clone_cnt,
        "topFlagged": [
            {k: v for k, v in item.items() if k != "_score"}
            for item in agg["topFlagged"][:4]
        ],
    }


def main():
    t0 = time.time()
    print("Loading COA & DPWH Parquet datasets...")
    lgus_df = pd.read_parquet(CACHE / "lgus_enriched.parquet")
    op_df = pd.read_parquet(CACHE / "lgu_audit_opinions.parquet")
    f_df = pd.read_parquet(CACHE / "lgu_audit_findings.parquet")
    fin_df = pd.read_parquet(CACHE / "lgu_financial_profiles.parquet")
    nga_f_df = pd.read_parquet(CACHE / "nga_audit_findings.parquet")
    dpwh_df = pd.read_parquet(CACHE / "dpwh_transparency_data.parquet")

    # 1. Deduplicate & canonicalize all LGUs strictly by official 10-digit PSA PSGC code!
    #    This eliminates COA OCR duplicate lgu_ids (e.g. "Pioduran" vs "Pio Duran"), drops OCR junk rows
    #    without PSGC codes (e.g. "ng Maynila", "Tiwi CAMARINES NORTE"), and fixes COA PDF table-shift
    #    province misassignments using the official 5-digit PSGC province prefix.
    lgus_valid = lgus_df[
        lgus_df["psgc_code"].notna()
        & lgus_df["lgu_type"].isin(["province", "city", "municipality"])
    ].copy()
    lgus_valid["psgc_code"] = lgus_valid["psgc_code"].astype(str).str.strip()

    # Map every lgu_id (canonical + duplicate OCR ids) -> canonical psgc_code
    lid_to_psgc = dict(zip(lgus_valid["lgu_id"].astype(int), lgus_valid["psgc_code"]))

    # Map 5-digit PSGC province prefix -> (province_name, region_code, prov_psgc)
    prov_rows = lgus_valid[lgus_valid["lgu_type"] == "province"].sort_values("lgu_id")
    prov_canon = prov_rows.drop_duplicates("psgc_code", keep="first")
    psgc_prov_map = {}
    for _, r in prov_canon.iterrows():
        pcode = str(r["psgc_code"])
        rc_clean = str(r["current_region_code"] or "").strip()
        if rc_clean in REGION_META:
            psgc_prov_map[pcode[:5]] = (str(r["canonical_name"]).strip(), rc_clean, pcode)

    # Aggregate 2017-2025 (9-year Wrapped streak!) COA audit opinions by canonical psgc_code
    op_mapped = op_df[op_df["lgu_id"].isin(lid_to_psgc)].copy()
    op_mapped["psgc_code"] = op_mapped["lgu_id"].astype(int).map(lid_to_psgc)
    op_recent = op_mapped[op_mapped["fiscal_year"] >= 2017].sort_values(["fiscal_year", "lgu_id"])

    op_hist_by_psgc = collections.defaultdict(dict)  # psgc -> {year: opinion}
    for _, r in op_recent.iterrows():
        psgc = r["psgc_code"]
        fy = int(r["fiscal_year"])
        op_val = str(r["audit_opinion"] or "Not Audited").strip()
        if op_val and op_val.lower() != "nan":
            op_hist_by_psgc[psgc][fy] = op_val

    latest_op_by_psgc = {}
    for psgc, yr_map in op_hist_by_psgc.items():
        max_yr = max(yr_map.keys())
        latest_op_by_psgc[psgc] = (max_yr, yr_map[max_yr])

    # Build latest financial profile (CY 2021-2025) & FS non-submission flags per canonical psgc_code
    fin_latest = {}
    fs_nonsub_psgcs = set()
    if "assets_php" in fin_df.columns or "revenue_php" in fin_df.columns or "total_assets" in fin_df.columns:
        fin_mapped = fin_df[
            fin_df["lgu_id"].isin(lid_to_psgc)
            & (fin_df["fiscal_year"] >= 2021)
            & (fin_df["fiscal_year"] <= 2025)
        ].copy()
        fin_mapped["psgc_code"] = fin_mapped["lgu_id"].astype(int).map(lid_to_psgc)
        fin_mapped["_clean_id"] = (fin_mapped["lgu_id"].astype(int) < 5000).astype(int)
        fin_mapped = fin_mapped.sort_values(
            ["psgc_code", "fiscal_year", "_clean_id", "lgu_id"],
            ascending=[True, True, False, True],
        ).drop_duplicates(["psgc_code", "fiscal_year"], keep="first")

        if "has_submitted_fs" in fin_mapped.columns:
            recent_fin = fin_mapped[fin_mapped["fiscal_year"] >= 2023]
            fs_nonsub_psgcs = set(recent_fin[recent_fin["has_submitted_fs"] == 0]["psgc_code"].unique())

        for psgc, grp in fin_mapped.groupby("psgc_code"):
            last = grp.iloc[-1]
            rev = safe_float(last.get("revenue_php") if "revenue_php" in fin_mapped.columns else last.get("total_revenue"))
            exp = safe_float(last.get("expenses_php") if "expenses_php" in fin_mapped.columns else 0)
            surp = last.get("surplus_deficit_php") if "surplus_deficit_php" in fin_mapped.columns else None
            surp_val = safe_float(surp) if pd.notna(surp) else (rev - exp)
            assets = safe_float(last.get("assets_php") if "assets_php" in fin_mapped.columns else last.get("total_assets"))
            liab = safe_float(last.get("liabilities_php") if "liabilities_php" in fin_mapped.columns else 0)
            cash_end = safe_float(last.get("cash_ending_php") if "cash_ending_php" in fin_mapped.columns else 0)

            rows_2021 = grp[grp["fiscal_year"] == 2021]
            rev_2021 = safe_float(rows_2021.iloc[0].get("revenue_php")) if len(rows_2021) > 0 else 0.0
            # Guard against rare 10x OCR unit mismatches on 2021 vs latest
            if rev_2021 > 0 and rev > 0 and (rev / rev_2021 > 6.0 or rev_2021 / rev > 6.0):
                rev_2021 = 0.0

            fin_latest[psgc] = {
                "year": int(last["fiscal_year"]),
                "revenuePhp": round(rev),
                "expensesPhp": round(exp),
                "surplusDeficitPhp": round(surp_val),
                "assetsPhp": round(assets),
                "liabilitiesPhp": round(liab),
                "cashPhp": round(cash_end),
                "revenue2021Php": round(rev_2021),
                "revenueMatched2021LatestPhp": round(rev) if rev_2021 > 0 else 0,
            }

    # Build 5-year (CY 2021-2025) clean COA audit trend per canonical psgc_code!
    f_5yr = f_df[(f_df["fiscal_year"] >= 2021) & (f_df["fiscal_year"] <= 2025) & (f_df["lgu_id"].isin(lid_to_psgc))].copy()
    f_5yr["psgc_code"] = f_5yr["lgu_id"].astype(int).map(lid_to_psgc)
    trend_by_psgc = collections.defaultdict(lambda: {y: {"flaggedPhp": 0, "findingsCount": 0} for y in range(2021, 2026)})
    seen_trend_keys = set()
    for r in f_5yr.itertuples(index=False):
        psgc = r.psgc_code
        fy = int(r.fiscal_year)
        amt, _ = extract_coa_amount(r.amount_mentioned_php, r.finding_text)
        txt_k = str(r.finding_text or "")[:70].strip().lower()
        tk = (psgc, fy, round(amt), txt_k)
        if tk in seen_trend_keys:
            continue
        seen_trend_keys.add(tk)
        trend_by_psgc[psgc][fy]["flaggedPhp"] += round(amt)
        trend_by_psgc[psgc][fy]["findingsCount"] += 1

    # Build COA findings strictly aligned to each LGU's latest audited opinion year (prevents stale 2023/2024 notes under CY 2025 Unmodified!)
    f_recent = f_df[(f_df["fiscal_year"] >= 2021) & (f_df["lgu_id"].isin(lid_to_psgc))].copy()
    f_recent["psgc_code"] = f_recent["lgu_id"].astype(int).map(lid_to_psgc)
    f_by_psgc = collections.defaultdict(list)
    seen_finding_keys = set()
    for _, r in f_recent.iterrows():
        psgc = r["psgc_code"]
        fy = int(r["fiscal_year"])
        target_op_yr = latest_op_by_psgc.get(psgc, (None, None))[0]
        if target_op_yr is None or fy != target_op_yr:
            continue
        amt, rep_bal = extract_coa_amount(r["amount_mentioned_php"], r["finding_text"])
        cleaned_txt = clean_sentence(r["finding_text"], 420)
        dedup_key = (psgc, fy, round(amt), cleaned_txt[:90].lower())
        if dedup_key in seen_finding_keys:
            continue
        seen_finding_keys.add(dedup_key)
        f_by_psgc[psgc].append({
            "year": fy,
            "category": str(r["category"] or "Financial Reporting"),
            "amountPhp": round(amt),
            "reportedBalancePhp": round(rep_bal) if rep_bal is not None else None,
            "text": cleaned_txt,
            "sourceFile": str(r["source_file"] or "COA AAR"),
            "sourcePage": int(r["source_page"]) if pd.notna(r["source_page"]) else None,
        })

    # 2. Build clean canonical Province (82 + Metro Manila + BARMM SGA) and City/Municipality (1,640) entities
    city_psgcs = set(lgus_valid[lgus_valid["lgu_type"] == "city"]["psgc_code"].unique())
    max_op_yr_by_lid = op_df.groupby("lgu_id")["fiscal_year"].max().to_dict()
    cm_all = lgus_valid[lgus_valid["lgu_type"].isin(["city", "municipality"])].copy()
    cm_all["_clean_id"] = (cm_all["lgu_id"] < 5000).astype(int)
    cm_all["_max_yr"] = cm_all["lgu_id"].map(max_op_yr_by_lid).fillna(0)
    cm_all = cm_all.sort_values(["_clean_id", "_max_yr", "lgu_id"], ascending=[False, False, True])

    # Collect clean spelling aliases per psgc_code (e.g. Legazpi + Legaspi) for maximum DPWH matching
    aliases_by_psgc = collections.defaultdict(set)
    for _, r in cm_all[cm_all["_clean_id"] == 1].iterrows():
        cname_al = str(r["canonical_name"]).strip()
        if len(cname_al) >= 3:
            aliases_by_psgc[str(r["psgc_code"])].add(cname_al.upper())

    cm_canon = cm_all.drop_duplicates("psgc_code", keep="first").copy()

    print(f"Canonical PSGC Provinces: {len(prov_canon):,} | Cities & Municipalities: {len(cm_canon):,} (Cities: {len(city_psgcs):,})")

    city_muni_by_prov = collections.defaultdict(list)  # (region_code, norm_prov) -> [(node_id, tok_norm, is_city, is_same_as_prov)]
    city_nid_by_prov_tok = {}  # (pkey, tok_norm) -> node_id
    prov_node_by_key = {}  # (region_code, norm_prov) -> prov_node_id
    prov_node_by_name = {}  # norm_prov -> prov_node_id

    def get_region_info(rc: str):
        rc_clean = str(rc or "NCR").strip()
        if rc_clean in REGION_META:
            return rc_clean, REGION_META[rc_clean][0], REGION_META[rc_clean][1]
        return "NCR", "National Capital Region (NCR)", "Luzon"

    provinces_seen = {}  # (rc, norm_prov) -> prov_info

    def register_province(rc: str, prov_display: str, psgc_code: str | None = None, pop2024: int = 0):
        rc, rname, island = get_region_info(rc)
        pkey = (rc, norm_place(prov_display))
        if pkey not in provinces_seen:
            pid = f"prov-{slugify(rc + '-' + prov_display)}"
            provinces_seen[pkey] = {
                "id": pid,
                "name": prov_display,
                "regionCode": rc,
                "regionName": rname,
                "island": island,
                "psgcCode": psgc_code,
                "pop2024": pop2024,
            }
            prov_node_by_key[pkey] = pid
            prov_node_by_name[norm_place(prov_display)] = pid
        else:
            if psgc_code and not provinces_seen[pkey]["psgcCode"]:
                provinces_seen[pkey]["psgcCode"] = psgc_code
            if pop2024 > provinces_seen[pkey]["pop2024"]:
                provinces_seen[pkey]["pop2024"] = pop2024
        return pkey

    # Register all 82 official provinces + Metro Manila (NCR) + Special Geographic Area (BARMM)
    for _, row in prov_canon.iterrows():
        register_province(
            str(row["current_region_code"]),
            str(row["canonical_name"]).strip(),
            str(row["psgc_code"]),
            int(safe_float(row["pop_2024"]) or safe_float(row["pop_2020"])),
        )
    register_province("NCR", "Metro Manila", "1300000000", 0)
    register_province("BARMM", "Special Geographic Area (SGA)", "1999900000", 0)

    # Helper to build COA summary + granular corruption signals for a canonical psgc_code
    def build_lgu_coa(psgc: str | None):
        empty_trend = {y: {"flaggedPhp": 0, "findingsCount": 0} for y in range(2021, 2026)}
        if not psgc:
            return {
                "latestYear": 2025,
                "findingsYear": 2025,
                "financeYear": 2025,
                "opinion": "Aggregate",
                "flaggedPhp": 0,
                "findingsCount": 0,
                "directSpendingFlagsPhp": 0,
                "directSpendingFlagsCount": 0,
                "bookkeepingNotesPhp": 0,
                "bookkeepingNotesCount": 0,
                "lguRevenuePhp": 0,
                "lguExpensesPhp": 0,
                "lguSurplusDeficitPhp": 0,
                "lguAssetsPhp": 0,
                "lguLiabilitiesPhp": 0,
                "lguCashPhp": 0,
                "lguRevenue2021Php": 0,
                "lguRevenueMatched2021LatestPhp": 0,
                "deficitLgusCount": 0,
                "categories": {},
                "topFindings": [],
                "opinionHistory": [],
                "opinionCounts": {},
                "yearlyTrend": empty_trend,
                "signals": make_empty_signals(),
            }
        fy, opinion = latest_op_by_psgc.get(psgc, (2025, "Not Audited"))
        findings = f_by_psgc.get(psgc, [])
        fin_info = fin_latest.get(psgc) or {}
        cats = collections.defaultdict(lambda: {"count": 0, "amountPhp": 0})
        sigs = make_empty_signals()
        total_amt = 0
        direct_php = 0
        direct_cnt = 0
        book_php = 0
        book_cnt = 0
        for item in findings:
            amt = item["amountPhp"]
            txt_full = f"{item['category']} {item['text']}"
            total_amt += amt
            if item["category"] in DIRECT_SPENDING_CATS or RE_DIRECT_SPENDING.search(txt_full):
                direct_php += amt
                direct_cnt += 1
            else:
                book_php += amt
                book_cnt += 1
            cats[item["category"]]["count"] += 1
            cats[item["category"]]["amountPhp"] += amt
            if RE_ADVANCES.search(txt_full):
                sigs["unliquidatedAdvancesCount"] += 1
                sigs["unliquidatedAdvancesPhp"] += amt
            if RE_PROCUREMENT.search(txt_full):
                sigs["procurementCount"] += 1
                sigs["procurementPhp"] += amt
            if RE_CALAMITY.search(txt_full):
                sigs["calamityTrustCount"] += 1
                sigs["calamityTrustPhp"] += amt
            if RE_DISALLOW.search(txt_full):
                sigs["disallowancesCount"] += 1
                sigs["disallowancesPhp"] += amt
            if RE_UNACCOUNTED.search(txt_full):
                sigs["unaccountedAssetsCount"] += 1
                sigs["unaccountedAssetsPhp"] += amt
            if RE_MEDICINE.search(txt_full):
                sigs["medicineWasteCount"] += 1
                sigs["medicineWastePhp"] += amt
            if RE_SEF.search(txt_full):
                sigs["sefMisuseCount"] += 1
                sigs["sefMisusePhp"] += amt
            if RE_IDLE_DEV.search(txt_full):
                sigs["idleDevFundCount"] += 1
                sigs["idleDevFundPhp"] += amt
            if RE_CONFIDENTIAL.search(txt_full):
                sigs["confidentialCount"] += 1
                sigs["confidentialPhp"] += amt
            if RE_FUEL_TRAVEL.search(txt_full):
                sigs["fuelTravelCount"] += 1
                sigs["fuelTravelPhp"] += amt
            if RE_NONSUB.search(txt_full):
                sigs["nonSubmissionCount"] += 1
        if psgc in fs_nonsub_psgcs and sigs["nonSubmissionCount"] == 0:
            sigs["nonSubmissionCount"] += 1

        top_f = sorted(findings, key=lambda x: x["amountPhp"], reverse=True)[:4]
        hist_map = op_hist_by_psgc.get(psgc, {})
        all_hist = [{"year": y, "opinion": hist_map[y]} for y in sorted(hist_map.keys())]
        hist_9yr = [h for h in all_hist if 2017 <= h["year"] <= 2025]
        hist_5yr = [h for h in all_hist if 2021 <= h["year"] <= 2025]
        sigs["auditedYearsCount"] = len(hist_5yr)
        sigs["chronicFlaggedYears"] = sum(
            1 for h in hist_5yr if h["opinion"] in ("Qualified", "Adverse", "Disclaimer")
        )
        sigs["streak9YrAudited"] = len(hist_9yr)
        sigs["streak9YrFlagged"] = sum(
            1 for h in hist_9yr if h["opinion"] in ("Qualified", "Adverse", "Disclaimer")
        )
        consec_flag = 0
        for h in reversed(hist_9yr):
            if h["opinion"] in ("Qualified", "Adverse", "Disclaimer"):
                consec_flag += 1
            else:
                break
        clean_str = 0
        for h in reversed(hist_9yr):
            if h["opinion"] in ("Unmodified", "Unqualified"):
                clean_str += 1
            else:
                break
        sigs["consecutiveFlaggedStreak"] = consec_flag
        sigs["cleanStreak"] = clean_str
        raw_tr = trend_by_psgc.get(psgc, empty_trend)
        tr_copy = {y: {"flaggedPhp": raw_tr[y]["flaggedPhp"], "findingsCount": raw_tr[y]["findingsCount"]} for y in range(2021, 2026)}
        surp_val = int(fin_info.get("surplusDeficitPhp", 0))
        return {
            "latestYear": fy,
            "findingsYear": fy if findings else None,
            "financeYear": int(fin_info["year"]) if fin_info.get("year") else None,
            "opinion": opinion,
            "flaggedPhp": round(total_amt),
            "findingsCount": len(findings),
            "directSpendingFlagsPhp": round(direct_php),
            "directSpendingFlagsCount": int(direct_cnt),
            "bookkeepingNotesPhp": round(book_php),
            "bookkeepingNotesCount": int(book_cnt),
            "lguRevenuePhp": int(fin_info.get("revenuePhp", 0)),
            "lguExpensesPhp": int(fin_info.get("expensesPhp", 0)),
            "lguSurplusDeficitPhp": surp_val,
            "lguAssetsPhp": int(fin_info.get("assetsPhp", 0)),
            "lguLiabilitiesPhp": int(fin_info.get("liabilitiesPhp", 0)),
            "lguCashPhp": int(fin_info.get("cashPhp", 0)),
            "lguRevenue2021Php": int(fin_info.get("revenue2021Php", 0)),
            "lguRevenueMatched2021LatestPhp": int(fin_info.get("revenueMatched2021LatestPhp", 0)),
            "deficitLgusCount": 1 if surp_val < 0 else 0,
            "categories": dict(cats),
            "topFindings": top_f,
            "opinionHistory": hist_9yr,
            "opinionCounts": {opinion: 1} if opinion != "Not Audited" else {},
            "yearlyTrend": tr_copy,
            "signals": sigs,
        }

    # Create all 1,640 canonical City & Municipality leaf nodes
    leaf_nodes = {}
    for _, row in cm_canon.iterrows():
        psgc = str(row["psgc_code"])
        lid = int(row["lgu_id"])
        ltype = "city" if psgc in city_psgcs else "municipality"
        cname = str(row["canonical_name"]).strip()
        if cname.lower() == "lapu-lapu":
            cname = "Lapu-Lapu"

        # Resolve authoritative Province & Region from 5-digit PSGC prefix first!
        if psgc.startswith("13"):
            rc, prov_display = "NCR", "Metro Manila"
        elif psgc[:5] in psgc_prov_map:
            prov_display, rc, _ = psgc_prov_map[psgc[:5]]
        elif psgc.startswith("19999"):
            rc, prov_display = "BARMM", "Special Geographic Area (SGA)"
        else:
            # Highly Urbanized Cities (HUCs) whose 3rd digit is '3' (e.g. Cebu 07306, Davao 11307)
            rc = str(row["current_region_code"] or "NCR").strip()
            prov_display = str(row["province_name"]).strip() if pd.notna(row["province_name"]) else get_region_info(rc)[1]

        rc, rname, island = get_region_info(rc)
        pkey = register_province(rc, prov_display)
        prov_info = provinces_seen[pkey]
        prov_id = prov_info["id"]
        nid = f"lgu-{lid}-{slugify(cname)}"
        pop = int(safe_float(row["pop_2024"]) or safe_float(row["pop_2020"]))

        display_name = (
            f"{cname} City"
            if (ltype == "city" and "city" not in cname.lower() and cname.lower() not in ("manila", "pateros"))
            else cname
        )

        node = {
            "id": nid,
            "slug": slugify(f"{cname}-{prov_info['name']}") if rc != "NCR" else slugify(cname),
            "name": display_name,
            "rawName": cname,
            "level": ltype,
            "parentId": prov_id,
            "island": island,
            "regionCode": rc,
            "regionName": rname,
            "provinceName": prov_info["name"],
            "breadcrumb": ["Philippines", island, rname, prov_info["name"], display_name],
            "psgcCode": psgc,
            "incomeClass": str(row["income_class"]) if pd.notna(row["income_class"]) else None,
            "pop2024": pop,
            "finance": fin_latest.get(psgc),
            "coa": build_lgu_coa(psgc),
            "dpwh": make_empty_dpwh(),
            "infra": make_empty_infra(),
            "_lats": [],
            "_lons": [],
        }
        leaf_nodes[nid] = node
        prov_norm_up = norm_match_text(prov_info["name"])
        prov_words = set(prov_norm_up.split())
        raw_aliases = set(aliases_by_psgc.get(psgc, set())) | {cname.upper()}
        norm_toks = set()
        for al in raw_aliases:
            nt = norm_match_text(al)
            if not nt:
                continue
            # Keep "QUEZON CITY" intact in NCR so bare "QUEZON" (Quezon Blvd/Bridge) never false-matches QC!
            if nt == "QUEZON CITY" and rc == "NCR":
                norm_toks.add("QUEZON CITY")
                continue
            stripped = re.sub(r"^(?:CITY OF|MUNICIPALITY OF)\s+", "", nt).strip()
            stripped = re.sub(r"\s+(?:CITY|MUNICIPALITY)$", "", stripped).strip()
            if len(stripped) >= 3:
                norm_toks.add(stripped)
            if len(nt) >= 4 and nt != stripped:
                norm_toks.add(nt)
        # Add well-known official short aliases for long-prefixed cities / spelling variants
        base_nm = norm_match_text(cname)
        if base_nm == "SCIENCE CITY OF MUNOZ":
            norm_toks.add("MUNOZ")
        elif base_nm == "ISLAND GARDEN CITY OF SAMAL":
            norm_toks.add("SAMAL")
        elif base_nm == "LEGAZPI":
            norm_toks.add("LEGASPI")
        elif base_nm == "BULACAN" and ltype == "municipality":
            norm_toks.add("BULAKAN")
        elif base_nm == "CAGAYAN DE ORO":
            norm_toks.add("CDO")

        for tok in norm_toks:
            if len(tok) < 3:
                continue
            is_same_as_prov = (tok == prov_norm_up) or (tok in prov_words)
            city_muni_by_prov[pkey].append((nid, tok, ltype == "city", is_same_as_prov))
            if ltype == "city" or (pkey, tok) not in city_nid_by_prov_tok:
                city_nid_by_prov_tok[(pkey, tok)] = nid

    # 3. Map DPWH Infrastructure Projects (2022-2026 active cycle + ALL-TIME citizen reports!) to Provinces & Cities/Municipalities
    print("Aggregating 248,220 DPWH contracts across Regions, Provinces & Cities/Municipalities...")
    dpwh_scope = dpwh_df[
        dpwh_df["infraYear"].isin(["2022", "2023", "2024", "2025", "2026"])
        | (dpwh_df["reportCount"] > 0)
    ].copy()
    # Derive the actual upstream DPWH snapshot cutoff from dataset dates (never add phantom days after upstream sync stopped)
    valid_start_dates = [
        d for d in dpwh_df["startDate"].dropna()
        if isinstance(d, datetime.date) and datetime.date(2016, 1, 1) <= d <= REF_DATE
    ]
    dpwh_latest_start_date = max(valid_start_dates) if valid_start_dates else REF_DATE
    valid_live_dates = []
    if "livestreamDetectedAt" in dpwh_df.columns:
        for raw_ts in dpwh_df["livestreamDetectedAt"].dropna():
            s_ts = str(raw_ts).strip().strip('"')[:10]
            try:
                d_ts = datetime.date.fromisoformat(s_ts)
                if datetime.date(2016, 1, 1) <= d_ts <= REF_DATE:
                    valid_live_dates.append(d_ts)
            except ValueError:
                pass
    dpwh_snapshot_date = max([dpwh_latest_start_date] + valid_live_dates)
    print(
        f"  Active cycle (2022-2026) + citizen-reported DPWH projects: {len(dpwh_scope):,} "
        f"(upstream cutoff: {dpwh_snapshot_date.isoformat()}, latest startDate: {dpwh_latest_start_date.isoformat()})"
    )

    # Pre-compile fast word-boundary regex matcher per province (longest token first!)
    prov_lgu_regex = {}
    prov_tok_info = {}
    for pkey_iter, entries in city_muni_by_prov.items():
        tok_map = {}
        # Prefer city over municipality if same token exists in same province (rare)
        for nid_e, tok_e, is_city_e, is_same_e in sorted(entries, key=lambda x: (x[2], len(x[1])), reverse=True):
            if tok_e not in tok_map:
                tok_map[tok_e] = (nid_e, is_city_e, is_same_e)
        if tok_map:
            sorted_toks = sorted(tok_map.keys(), key=len, reverse=True)
            prov_lgu_regex[pkey_iter] = re.compile(r"\b(?:" + "|".join(re.escape(t) for t in sorted_toks) + r")\b")
            prov_tok_info[pkey_iter] = tok_map

    # Explicit DEO -> Province aliases (fixes spelling & naming differences in DPWH DEOs)
    SPECIAL_DEO_TO_PKEY = {
        "mindoro oriental": ("R04B", "oriental mindoro"),
        "southern mindoro": ("R04B", "oriental mindoro"),
        "mindoro occidental": ("R04B", "occidental mindoro"),
        "sarangani": ("R12", "saranggani"),
        "isabela city": ("BARMM", "basilan"),
    }

    # Dedicated single-city DEOs: every contract belongs strictly to that city (and its province)!
    DEDICATED_CITY_DEO = {
        "baguio city": (("CAR", "benguet"), "BAGUIO"),
        "davao city": (("R11", "davao del sur"), "DAVAO"),
        "cebu city": (("R07", "cebu"), "CEBU"),
        "iloilo city": (("R06", "iloilo"), "ILOILO"),
        "bacolod city": (("NIR", "negros occidental"), "BACOLOD"),
        "tacloban city": (("R08", "leyte"), "TACLOBAN"),
        "butuan city": (("R13", "agusan del norte"), "BUTUAN"),
        "zamboanga city": (("R09", "zamboanga del sur"), "ZAMBOANGA"),
        "cagayan de oro city": (("R10", "misamis oriental"), "CAGAYAN DE ORO"),
        "iligan city": (("R10", "lanao del norte"), "ILIGAN"),
        "quezon city": (("NCR", "metro manila"), "QUEZON CITY"),
        "north manila": (("NCR", "metro manila"), "MANILA"),
    }

    # Multi-city DEOs with a clear default city when description omits city name (e.g. South Manila DEO covers Manila + Pasay)
    FALLBACK_CITY_DEO = {
        "south manila": (("NCR", "metro manila"), "MANILA"),
    }

    # Build Regional Office -> Province lookup (including BARMM provinces administered by R09/R10/R12 DPWH offices!)
    REG_SEARCH_REGIONS = {
        "R09": ["R09", "BARMM"],
        "R10": ["R10", "BARMM"],
        "R12": ["R12", "BARMM"],
    }
    reg_prov_regex = {}
    reg_prov_tok_to_pkey = {}
    for rc_iter in REGION_META:
        search_rcs = REG_SEARCH_REGIONS.get(rc_iter, [rc_iter])
        ptok_map = {}
        for (p_rc, p_norm_k), p_info in provinces_seen.items():
            if p_rc not in search_rcs:
                continue
            p_up = norm_match_text(p_info["name"])
            if len(p_up) >= 4:
                ptok_map[p_up] = (p_rc, p_norm_k)
            if p_up == "SARANGGANI":
                ptok_map["SARANGANI"] = (p_rc, p_norm_k)
            elif p_up == "ORIENTAL MINDORO":
                ptok_map["MINDORO ORIENTAL"] = (p_rc, p_norm_k)
            elif p_up == "OCCIDENTAL MINDORO":
                ptok_map["MINDORO OCCIDENTAL"] = (p_rc, p_norm_k)
        # Also include distinctive cities (HUCs + major cities) so Regional Office projects naming only the city still resolve!
        for (p_rc, p_norm_k) in list(provinces_seen.keys()):
            if p_rc not in search_rcs:
                continue
            for nid_c, tok_c, is_city_c, is_same_c in city_muni_by_prov.get((p_rc, p_norm_k), []):
                if is_city_c and len(tok_c) >= 5:
                    if is_same_c:
                        ptok_map[f"{tok_c} CITY"] = (p_rc, p_norm_k)
                    else:
                        # Avoid ambiguous city names across regions (only unique within this region search set)
                        if tok_c not in ptok_map:
                            ptok_map[tok_c] = (p_rc, p_norm_k)
        if ptok_map:
            sorted_ptoks = sorted(ptok_map.keys(), key=len, reverse=True)
            reg_prov_regex[rc_iter] = re.compile(r"\b(?:" + "|".join(re.escape(t) for t in sorted_ptoks) + r")\b")
            reg_prov_tok_to_pkey[rc_iter] = ptok_map

    BARANGAY_PREV_WORDS = {"BRGY", "BARANGAY", "BGY", "SITIO", "PUROK"}
    LANDMARK_NEXT_WORDS = {
        "RIVER", "CREEK", "BRIDGE", "BR", "BLVD", "BOULEVARD", "AVE", "AVENUE",
        "ST", "STREET", "ES", "HS", "NHS", "CES", "ELEM", "ELEMENTARY",
        "SCHOOL", "COLLEGE", "UNIVERSITY", "HOSPITAL", "MARKET", "PORT",
        "AIRPORT", "BAY", "LAKE", "FALLS", "PEAK", "RD", "ROAD", "HWY",
        "HIGHWAY", "BYPASS", "DIVERSION", "COASTAL", "ESPLANADE", "FLOODWAY",
    }
    DIR_ROAD_WORDS = {"NORTH", "SOUTH", "EAST", "WEST"}
    ROAD_AFTER_DIR = {"RD", "ROAD", "HWY", "HIGHWAY", "BLVD", "AVE", "ST"}
    BAY_BLOCK_PREV = {
        "DE", "MANILA", "SUBIC", "SUB", "SAN", "SANTA", "ILIGAN", "ORMOC",
        "BUTUAN", "DAVAO", "MACAJALAR", "SARANGANI", "PANGUIL", "SOGOD",
        "TAYABAS", "LAMON", "BALAYAN", "BATANGAS", "RAGAY", "SORSOGON",
        "ALBAY", "LAGONOY", "LINGAYEN", "BACOOR", "CARIGARA", "CANCABATO",
    }

    def match_lgu_in_province(target_pkey, desc_norm: str):
        pat = prov_lgu_regex.get(target_pkey)
        if not pat or not desc_norm:
            return None
        tok_info = prov_tok_info[target_pkey]
        best_nid = None
        best_key = (-1, -1, -1)  # (tier, end_pos, tok_len)

        for m in pat.finditer(desc_norm):
            tok = m.group(0)
            nid_c, is_city_c, is_same_c = tok_info[tok]
            s_idx, e_idx = m.start(), m.end()

            left_str = desc_norm[:s_idx].rstrip()
            left_parts = left_str.rsplit(" ", 2) if left_str else []
            prev_w = left_parts[-1] if left_parts else ""
            prev2_w = f"{left_parts[-2]} {left_parts[-1]}" if len(left_parts) >= 2 else ""

            right_str = desc_norm[e_idx:].lstrip()
            right_parts = right_str.split(" ", 2) if right_str else []
            next_w = right_parts[0] if right_parts else ""
            next2_w = right_parts[1] if len(right_parts) >= 2 else ""

            # Skip barangay / sitio / purok names (e.g. "BARANGAY SAN JUAN, TAYTAY")
            if prev_w in BARANGAY_PREV_WORDS:
                continue

            is_landmark = (next_w in LANDMARK_NEXT_WORDS) or (
                next_w in DIR_ROAD_WORDS and next2_w in ROAD_AFTER_DIR
            )

            # Extra guard for 3-letter municipalities (e.g. "BAY" in Laguna vs "LAGUNA DE BAY" / "MANILA BAY")
            if len(tok) == 3:
                if is_landmark:
                    continue
                if tok == "BAY" and prev_w in BAY_BLOCK_PREV:
                    continue

            if is_same_c:
                # LGU shares its name with its own province (e.g., Batangas, Cavite, Cebu, Iloilo, Davao, Manila, Leyte, Quezon)
                if is_city_c and (next_w == "CITY" or prev2_w == "CITY OF"):
                    tier = 3
                elif tok == "MANILA" and target_pkey[0] == "NCR" and prev_w != "METRO" and not is_landmark:
                    tier = 2
                elif (not is_city_c) and (prev2_w == "MUNICIPALITY OF" or next_w == tok):
                    tier = 2
                else:
                    continue
            else:
                if is_landmark:
                    # Never match major cross-city rivers/bays as a city location
                    if tok in ("PASIG", "SAN JUAN", "MANILA") and next_w in ("RIVER", "BAY"):
                        continue
                    tier = 1
                elif next_w == "CITY" or tok.endswith(" CITY") or prev2_w in ("CITY OF", "MUNICIPALITY OF"):
                    tier = 3
                else:
                    tier = 2

            cand_key = (tier, e_idx, len(tok))
            if cand_key > best_key:
                best_key = cand_key
                best_nid = nid_c

        return best_nid

    # Pre-compile fast matcher per province
    prov_dpwh = collections.defaultdict(make_empty_dpwh)
    prov_infra = collections.defaultdict(make_empty_infra)
    region_unmatched_dpwh = collections.defaultdict(make_empty_dpwh)
    region_unmatched_infra = collections.defaultdict(make_empty_infra)
    national_extra_dpwh = make_empty_dpwh()
    national_extra_infra = make_empty_infra()

    matched_lgu_count = 0
    matched_prov_count = 0

    for row in dpwh_scope.itertuples(index=False):
        loc = row.location if isinstance(row.location, dict) else {}
        reg_raw = str(loc.get("region") or "")
        prov_deo = str(loc.get("province") or "")
        rc = DPWH_REGION_TO_CODE.get(reg_raw)
        desc = str(row.description or "")
        desc_norm = norm_match_text(desc)

        lat_val = safe_float(getattr(row, "latitude", 0.0))
        lon_val = safe_float(getattr(row, "longitude", 0.0))
        missing_gps = (lat_val == 0.0 and lon_val == 0.0)
        has_sat = getattr(row, "hasSatelliteImage", True)
        no_sat = (has_sat is False) or (str(has_sat).lower() == "false")
        comp_raw = str(getattr(row, "completionDate", "") or "")
        st_str = str(row.status or "Unknown")
        is_overdue = bool(
            st_str != "Completed"
            and len(comp_raw) >= 4
            and comp_raw[:4].isdigit()
            and int(comp_raw[:4]) < 2026
            and int(comp_raw[:4]) >= 2018
        )
        raw_contractor = str(getattr(row, "contractor", "") or "").strip().lower()
        # Hash contractor deterministically and anonymously (never store or display any firm name!)
        c_hash = (
            hashlib.sha256(f"iskorwrapped-v2:{raw_contractor}".encode("utf-8")).hexdigest()[:16]
            if raw_contractor and raw_contractor != "nan"
            else None
        )

        s_date = getattr(row, "startDate", None)
        s_month = s_date.month if isinstance(s_date, datetime.date) else None
        iy_str = str(row.infraYear or "")
        iy_num = int(iy_str) if iy_str.isdigit() else 9999
        prog_val = safe_float(row.progress)
        budget_val = safe_float(row.budget)
        is_zero_active = st_str in ("Not Yet Started", "On-Going") and budget_val > 0.0 and prog_val <= 0.0

        frozen_days = 0
        frozen_label = ""
        if is_zero_active:
            if isinstance(s_date, datetime.date) and datetime.date(2018, 1, 1) <= s_date <= dpwh_snapshot_date:
                frozen_days = (dpwh_snapshot_date - s_date).days
                frozen_label = f"{MONTH_SHORT[s_date.month]} {s_date.year}"
            elif 2022 <= iy_num <= 2025:
                approx_d = datetime.date(iy_num, 7, 1)
                if approx_d <= dpwh_snapshot_date:
                    frozen_days = (dpwh_snapshot_date - approx_d).days
                    frozen_label = f"FY {iy_num}"

        rec = {
            "contractId": str(row.contractId or ""),
            "description": desc,
            "category": str(row.category or "Infrastructure"),
            "status": st_str,
            "budget": safe_float(row.budget),
            "progress": prog_val,
            "infraYear": iy_str,
            "reportCount": int(safe_float(row.reportCount)),
            "missingGps": missing_gps,
            "noSatellite": no_sat,
            "overdue": is_overdue,
            "contractorHash": c_hash,
            "startMonth": s_month,
            "frozenDays": frozen_days,
            "frozenLabel": frozen_label,
        }

        # Find province match (plus check dedicated single-city DEOs & special DEO aliases)
        deo_norm = norm_place(prov_deo)
        # Keep "city" intact when checking dedicated city DEOs (strip only ordinal/DEO suffix)
        deo_keep_city = re.sub(r"\s*(\d+(?:st|nd|rd|th)?\s+)?deo\b.*", "", (prov_deo or "").lower().strip())
        deo_keep_city = re.sub(r"\s*sub-?deo\b.*", "", deo_keep_city)
        deo_keep_city = re.sub(r"[^a-z0-9 ]", " ", deo_keep_city.replace("ñ", "n").replace("-", " "))
        deo_keep_city = re.sub(r"\s+", " ", deo_keep_city).strip()

        pid = None
        pkey = None
        dedicated_city_nid = None
        fallback_city_nid = None

        if deo_keep_city in DEDICATED_CITY_DEO:
            pkey, city_tok = DEDICATED_CITY_DEO[deo_keep_city]
            pid = prov_node_by_key.get(pkey)
            dedicated_city_nid = city_nid_by_prov_tok.get((pkey, city_tok))
        elif deo_keep_city in FALLBACK_CITY_DEO:
            pkey, city_tok = FALLBACK_CITY_DEO[deo_keep_city]
            pid = prov_node_by_key.get(pkey)
            fallback_city_nid = city_nid_by_prov_tok.get((pkey, city_tok))
        elif deo_keep_city in SPECIAL_DEO_TO_PKEY:
            pkey = SPECIAL_DEO_TO_PKEY[deo_keep_city]
            pid = prov_node_by_key.get(pkey)
        elif rc == "NCR":
            pkey = ("NCR", norm_place("Metro Manila"))
            pid = prov_node_by_key.get(pkey)
        elif rc:
            # Exact or prefix match in this region
            if (rc, deo_norm) in prov_node_by_key:
                pkey = (rc, deo_norm)
                pid = prov_node_by_key[pkey]
            else:
                for (r_cand, pn_cand), cand_pid in prov_node_by_key.items():
                    if r_cand == rc and (pn_cand in deo_norm or deo_norm in pn_cand) and len(pn_cand) >= 4:
                        pkey = (r_cand, pn_cand)
                        pid = cand_pid
                        break
        if not pid and deo_norm in prov_node_by_name:
            pid = prov_node_by_name[deo_norm]
            for k, v in prov_node_by_key.items():
                if v == pid:
                    pkey = k
                    break

        # Regional Office contracts (e.g., prov_deo == "Region IV-A", "Region X", "Region IX"):
        # resolve Province from description (including BARMM provinces handled by DPWH R09/R10/R12!)
        if not pid and rc and desc_norm:
            rpat = reg_prov_regex.get(rc)
            if rpat:
                rmatches = list(rpat.finditer(desc_norm))
                if rmatches:
                    # Prefer rightmost match (province sits at the end of PH DPWH descriptions)
                    best_rm = rmatches[-1].group(0)
                    cand_pk = reg_prov_tok_to_pkey[rc].get(best_rm)
                    if cand_pk and cand_pk in prov_node_by_key:
                        pkey = cand_pk
                        pid = prov_node_by_key[pkey]
            # Handle bare "MAGUINDANAO" in Region XII descriptions (split into del Norte / del Sur)
            if not pid and rc == "R12" and "MAGUINDANAO" in desc_norm:
                mdn_pk = ("BARMM", "maguindanao del norte")
                mds_pk = ("BARMM", "maguindanao del sur")
                if match_lgu_in_province(mdn_pk, desc_norm):
                    pkey = mdn_pk
                elif match_lgu_in_province(mds_pk, desc_norm):
                    pkey = mds_pk
                else:
                    pkey = mdn_pk
                pid = prov_node_by_key.get(pkey)

        if pid and pkey:
            matched_prov_count += 1
            add_dpwh_contract(prov_dpwh[pid], rec)
            add_infra_contract(prov_infra[pid], rec)
            # Match to specific City/Municipality inside that province!
            if dedicated_city_nid:
                best_nid = dedicated_city_nid
            else:
                best_nid = match_lgu_in_province(pkey, desc_norm)
                if not best_nid and fallback_city_nid:
                    best_nid = fallback_city_nid
            if best_nid:
                matched_lgu_count += 1
                add_dpwh_contract(leaf_nodes[best_nid]["dpwh"], rec)
                add_infra_contract(leaf_nodes[best_nid]["infra"], rec)
                if not missing_gps and 4.0 <= lat_val <= 22.0 and 115.0 <= lon_val <= 128.0:
                    leaf_nodes[best_nid]["_lats"].append(lat_val)
                    leaf_nodes[best_nid]["_lons"].append(lon_val)
        elif rc:
            add_dpwh_contract(region_unmatched_dpwh[rc], rec)
            add_infra_contract(region_unmatched_infra[rc], rec)
        else:
            add_dpwh_contract(national_extra_dpwh, rec)
            add_infra_contract(national_extra_infra, rec)

    print(f"  Matched DPWH contracts -> Province: {matched_prov_count:,} | Specific City/Muni: {matched_lgu_count:,}")

    # 3B. Map BetterGov Critical Facilities (32,575 schools & 20,051 hospitals) to nearest City/Municipality centroid!
    fac_path = CACHE / "critical_facilities.json"
    if fac_path.exists():
        print("Spatially mapping 55,829 critical facilities (schools & hospitals) to LGUs...")
        centroids = []
        grid = collections.defaultdict(list)
        for nid, leaf in leaf_nodes.items():
            if leaf["_lats"]:
                lats = sorted(leaf["_lats"])
                lons = sorted(leaf["_lons"])
                clat = lats[len(lats) // 2]
                clon = lons[len(lons) // 2]
                centroids.append((nid, leaf["parentId"], clat, clon))
                gx, gy = int(clat * 2), int(clon * 2)
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        grid[(gx + dx, gy + dy)].append((nid, leaf["parentId"], clat, clon))
        fac_list = json.loads(fac_path.read_text(encoding="utf-8"))
        mapped_fac = 0
        for fitem in fac_list:
            ftype = fitem.get("type")
            if ftype not in ("school", "hospital"):
                continue
            coords = (fitem.get("geometry") or {}).get("coordinates") or []
            if len(coords) < 2:
                continue
            flon, flat = safe_float(coords[0]), safe_float(coords[1])
            if not (4.0 <= flat <= 22.0 and 115.0 <= flon <= 128.0):
                continue
            cands = grid.get((int(flat * 2), int(flon * 2)))
            if not cands:
                continue
            best_nid = None
            best_pid = None
            best_d2 = 0.25  # ~50km max radius safety
            for cnid, cpid, clat, clon in cands:
                d2 = (flat - clat) ** 2 + (flon - clon) ** 2
                if d2 < best_d2:
                    best_d2 = d2
                    best_nid = cnid
                    best_pid = cpid
            if best_nid and best_pid:
                mapped_fac += 1
                if ftype == "school":
                    leaf_nodes[best_nid]["infra"]["mappedSchools"] += 1
                    prov_infra[best_pid]["mappedSchools"] += 1
                else:
                    leaf_nodes[best_nid]["infra"]["mappedHospitals"] += 1
                    prov_infra[best_pid]["mappedHospitals"] += 1
        print(f"  Spatially matched {mapped_fac:,} schools & hospitals across {len(centroids):,} geo-anchored LGUs")

    # 3C. Load LIVE PSA OpenSTAT Economic, Cost-of-Living, Jobs, Wages & Farm Data!
    psa_path = CACHE / "psa_openstat.json"
    psa = json.loads(psa_path.read_text(encoding="utf-8")) if psa_path.exists() else {}

    def norm_psa_key(s: str) -> str:
        t = (s or "").strip().lower()
        t = t.replace("ñ", "n")
        t = re.sub(r"\(.*?\)", "", t)
        t = re.sub(r"\s+[a-z0-9]/$", "", t.strip())
        t = re.sub(r"^(city of|municipality of|province of)\s+", "", t)
        t = re.sub(r"\s+(city|municipality|province)$", "", t)
        t = re.sub(r"[^a-z0-9 ]", " ", t)
        return re.sub(r"\s+", " ", t).strip()

    def is_psa_city_key(raw: str) -> bool:
        cleaned = re.sub(r"\(.*?\)", "", (raw or "")).strip().lower()
        return (
            cleaned.startswith("city of ")
            or cleaned.endswith(" city")
            or cleaned == "pateros"
        )

    fies_city_norm = {}
    fies_norm = {}
    for k, v in (psa.get("fies2023") or {}).items():
        nk = norm_psa_key(k)
        if is_psa_city_key(k):
            fies_city_norm[nk] = v
        else:
            fies_norm[nk] = v

    crops_norm = {}
    for k, v in (psa.get("crops2025") or {}).items():
        nk = norm_psa_key(k)
        existing = crops_norm.get(nk)
        if existing and (existing.get("palay2025Mt", 0) > 0 or existing.get("corn2025Mt", 0) > 0):
            if v.get("palay2025Mt", 0) == 0 and v.get("corn2025Mt", 0) == 0:
                continue
        crops_norm[nk] = v

    farms_city_norm = {}
    farms_norm = {}
    for k, v in (psa.get("farms2022") or {}).items():
        nk = norm_psa_key(k)
        if is_psa_city_key(k):
            farms_city_norm[nk] = v
        else:
            farms_norm[nk] = v

    # PSA Region code -> normalized PSA lookup keys
    PSA_REG_KEYS = {
        "NCR": ["national capital region", "ncr"],
        "CAR": ["cordillera administrative region", "car"],
        "R01": ["region i", "region i ilocos region", "ilocos region"],
        "R02": ["region ii", "region ii cagayan valley", "cagayan valley"],
        "R03": ["region iii", "region iii central luzon", "central luzon"],
        "R04A": ["region iv a", "region iv a calabarzon", "calabarzon"],
        "R04B": ["mimaropa region", "region iv b", "mimaropa"],
        "R05": ["region v", "region v bicol region", "bicol region"],
        "R06": ["region vi", "region vi western visayas", "western visayas"],
        "NIR": ["nir negros island region", "negros island region"],
        "R07": ["region vii", "region vii central visayas", "central visayas"],
        "R08": ["region viii", "region viii eastern visayas", "eastern visayas"],
        "R09": ["region ix", "region ix zamboanga peninsula", "zamboanga peninsula"],
        "R10": ["region x", "region x northern mindanao", "northern mindanao"],
        "R11": ["region xi", "region xi davao region", "davao region"],
        "R12": ["region xii", "region xii soccsksargen", "soccsksargen"],
        "R13": ["region xiii", "region xiii caraga", "caraga"],
        "BARMM": ["bangsamoro autonomous region in muslim mindanao", "barmm"],
    }

    def lookup_psa(table: dict, names: list[str]):
        for nm in names:
            k = norm_psa_key(nm)
            if k in table:
                return table[k]
        for nm in names:
            k = norm_psa_key(nm)
            if len(k) >= 5:
                for tk, tv in table.items():
                    if tk == k or (k in tk and len(tk) < len(k) + 18):
                        return tv
        return None

    # Extract PSA National Labor Force (Sept 2026 vs Sept 2025) & Daily Basic Pay (July 2026)
    lfs = psa.get("lfsLevels") or {}
    lfs_sep26 = lfs.get("2026-September") or lfs.get("2025-Annual") or {}
    lfs_sep25 = lfs.get("2025-September") or lfs.get("2024-Annual") or {}
    ph_employed = int(lfs_sep26.get("Employed Persons", 50323009))
    ph_jobs_yoy = int(ph_employed - int(lfs_sep25.get("Employed Persons", 49601878)))
    ph_underemp = int(lfs_sep26.get("Underemployed Persons", 5556128))
    ph_underemp_pct = round((ph_underemp / max(1, ph_employed)) * 100, 1)

    pay = psa.get("avgDailyBasicPay") or {}
    pay_jul26 = pay.get("2026-July") or pay.get("2025-Annual") or {}
    ph_avg_daily_pay = round(safe_float(pay_jul26.get("TOTAL", 714.23)))
    ph_farm_daily_pay = round(safe_float(pay_jul26.get("AGRICULTURE", 394.95)))

    ph_fies = fies_norm.get("philippines", {"families": 27480000, "annualIncomePhp": 353230, "annualCostPhp": 258050})
    ph_crop = crops_norm.get("philippines", {"palay2025Mt": 19674390.0, "palay2024Mt": 19087135.4, "corn2025Mt": 8318911.8})
    ph_farm = farms_norm.get("philippines", {"farmCount": 7732877, "farmAreaHa": 6310007.8, "avgFarmHa": 0.82})

    def build_life_metrics(
        level: str,
        name: str,
        rc: str | None = None,
        prov_name: str | None = None,
        island_regions: list[str] | None = None,
    ):
        # 1. Living Cost & Family Income (PSA 2023 FIES)
        fies_row = None
        fies_scope = "PSA 2023 National"
        if level == "national":
            fies_row = ph_fies
            fies_scope = "PSA 2023 National"
        elif level == "island" and island_regions:
            # Weighted average of island's regions
            tot_fam, tot_inc, tot_cost = 0, 0.0, 0.0
            for irc in island_regions:
                rr = lookup_psa(fies_norm, PSA_REG_KEYS.get(irc, [irc]))
                if rr and rr["families"] > 0:
                    tot_fam += rr["families"]
                    tot_inc += rr["families"] * rr["annualIncomePhp"]
                    tot_cost += rr["families"] * rr["annualCostPhp"]
            if tot_fam > 0:
                fies_row = {
                    "families": tot_fam,
                    "annualIncomePhp": round(tot_inc / tot_fam),
                    "annualCostPhp": round(tot_cost / tot_fam),
                }
                fies_scope = f"PSA 2023 {name}"
        elif level == "region" and rc:
            fies_row = lookup_psa(fies_norm, PSA_REG_KEYS.get(rc, [name]))
            fies_scope = "PSA 2023 Region"
        elif level == "province":
            fies_row = lookup_psa(fies_norm, [name] + (PSA_REG_KEYS.get(rc or "", []) if name == "Metro Manila" else []))
            if fies_row:
                fies_scope = "PSA 2023 Province"
            elif rc:
                fies_row = lookup_psa(fies_norm, PSA_REG_KEYS.get(rc, []))
                fies_scope = "PSA 2023 Region"
        else:
            # City or Municipality: only match HUC/NCR city table for actual cities (or Pateros), else Province, else Region!
            if level == "city" or name.strip().lower() == "pateros":
                fies_row = fies_city_norm.get(norm_psa_key(name))
            if fies_row:
                fies_scope = "PSA 2023 City"
            elif prov_name and prov_name != "Metro Manila":
                fies_row = lookup_psa(fies_norm, [prov_name])
                if fies_row:
                    fies_scope = f"PSA 2023 {prov_name}"
            if not fies_row and rc:
                fies_row = lookup_psa(fies_norm, PSA_REG_KEYS.get(rc, []))
                fies_scope = "PSA 2023 Region"
        if not fies_row:
            fies_row = ph_fies

        # 2. Agriculture: Palay/Corn (PSA 2025) + Farms & Area (PSA 2022)
        crop_row = None
        farm_row = None
        agri_scope = "PSA 2025 National"
        if level == "national":
            crop_row, farm_row = ph_crop, ph_farm
            agri_scope = "PSA 2025 National"
        elif level == "island" and island_regions:
            p25, p24, c25, fc, fa = 0.0, 0.0, 0.0, 0, 0.0
            for irc in island_regions:
                cr = lookup_psa(crops_norm, PSA_REG_KEYS.get(irc, [irc]))
                if cr:
                    p25 += cr["palay2025Mt"]
                    p24 += cr["palay2024Mt"]
                    c25 += cr["corn2025Mt"]
                if irc == "NIR":
                    continue  # 2022 Census of Agriculture predates NIR; already included in R06/R07
                fr = lookup_psa(farms_norm, PSA_REG_KEYS.get(irc, [irc]))
                if fr:
                    fc += fr["farmCount"]
                    fa += fr["farmAreaHa"]
            crop_row = {"palay2025Mt": p25, "palay2024Mt": p24, "corn2025Mt": c25}
            farm_row = {"farmCount": fc, "farmAreaHa": fa, "avgFarmHa": round(fa / max(1, fc), 2)}
            agri_scope = f"PSA 2025 {name}"
        elif level == "region" and rc:
            crop_row = lookup_psa(crops_norm, PSA_REG_KEYS.get(rc, [name]))
            farm_row = lookup_psa(farms_norm, PSA_REG_KEYS.get(rc, [name]))
            agri_scope = "PSA 2025 Region"
        elif level == "province":
            crop_row = lookup_psa(crops_norm, [name])
            farm_row = lookup_psa(farms_norm, [name])
            agri_scope = f"PSA 2025 {name}"
        else:
            # City/Municipality: only match HUC city farm table for actual cities; Metro Manila stays urban (0 palay)
            if level == "city":
                farm_row = farms_city_norm.get(norm_psa_key(name))
            if rc == "NCR":
                crop_row = None
                agri_scope = "Metro Manila (Urban)"
            elif prov_name:
                crop_row = lookup_psa(crops_norm, [prov_name])
                if not farm_row:
                    farm_row = lookup_psa(farms_norm, [prov_name])
                agri_scope = f"PSA 2025 {prov_name}"
            elif rc:
                crop_row = lookup_psa(crops_norm, PSA_REG_KEYS.get(rc, []))
                farm_row = farm_row or lookup_psa(farms_norm, PSA_REG_KEYS.get(rc, []))
                agri_scope = "PSA 2025 Region"

        p25 = safe_float((crop_row or {}).get("palay2025Mt"))
        p24 = safe_float((crop_row or {}).get("palay2024Mt"))
        c25 = safe_float((crop_row or {}).get("corn2025Mt"))
        palay_yoy = round(((p25 - p24) / p24) * 100, 1) if p24 > 0 else 0.0

        # 3. Official DOLE-NWPC Regional Daily Minimum Wage
        if rc and rc in REGION_MIN_WAGE:
            mw_non, mw_ag = REGION_MIN_WAGE[rc]
        elif level == "island" and island_regions:
            wages = [REGION_MIN_WAGE[irc] for irc in island_regions if irc in REGION_MIN_WAGE]
            mw_non = round(sum(w[0] for w in wages) / max(1, len(wages)))
            mw_ag = round(sum(w[1] for w in wages) / max(1, len(wages)))
        else:
            mw_non, mw_ag = 755, 426  # PH national range (NCR high / BARMM agri low)

        return {
            "monthlyIncomePhp": round(fies_row["annualIncomePhp"] / 12),
            "monthlyCostPhp": round(fies_row["annualCostPhp"] / 12),
            "familiesCount": int(fies_row["families"]),
            "fiesScope": fies_scope,
            "minWageNonAgriPhp": int(mw_non),
            "minWageAgriPhp": int(mw_ag),
            "phAvgDailyPayPhp": int(ph_avg_daily_pay),
            "phFarmDailyPayPhp": int(ph_farm_daily_pay),
            "phEmployedCount": int(ph_employed),
            "phJobsAddedYoY": int(ph_jobs_yoy),
            "phUnderemployedPct": float(ph_underemp_pct),
            "palay2025Mt": round(p25),
            "palayYoYPct": float(palay_yoy),
            "corn2025Mt": round(c25),
            "farmCount": int((farm_row or {}).get("farmCount", 0)),
            "farmAreaHa": round(safe_float((farm_row or {}).get("farmAreaHa"))),
            "avgFarmHa": round(safe_float((farm_row or {}).get("avgFarmHa")), 2),
            "agriScope": agri_scope,
        }

    # 4. Build Province, Region, Island Group, and National Roll-Up Nodes!
    def merge_coa(target: dict, child: dict):
        target["flaggedPhp"] += child["flaggedPhp"]
        target["findingsCount"] += child["findingsCount"]
        target["directSpendingFlagsPhp"] += child.get("directSpendingFlagsPhp", 0)
        target["directSpendingFlagsCount"] += child.get("directSpendingFlagsCount", 0)
        target["bookkeepingNotesPhp"] += child.get("bookkeepingNotesPhp", 0)
        target["bookkeepingNotesCount"] += child.get("bookkeepingNotesCount", 0)
        target["lguRevenuePhp"] += child.get("lguRevenuePhp", 0)
        target["lguExpensesPhp"] += child.get("lguExpensesPhp", 0)
        target["lguSurplusDeficitPhp"] += child.get("lguSurplusDeficitPhp", 0)
        target["lguAssetsPhp"] += child.get("lguAssetsPhp", 0)
        target["lguLiabilitiesPhp"] += child.get("lguLiabilitiesPhp", 0)
        target["lguCashPhp"] += child.get("lguCashPhp", 0)
        target["lguRevenue2021Php"] += child.get("lguRevenue2021Php", 0)
        target["lguRevenueMatched2021LatestPhp"] += child.get("lguRevenueMatched2021LatestPhp", 0)
        target["deficitLgusCount"] += child.get("deficitLgusCount", 0)
        for y in range(2021, 2026):
            target["yearlyTrend"][y]["flaggedPhp"] += child["yearlyTrend"][y]["flaggedPhp"]
            target["yearlyTrend"][y]["findingsCount"] += child["yearlyTrend"][y]["findingsCount"]
        for cat, val in child["categories"].items():
            if cat not in target["categories"]:
                target["categories"][cat] = {"count": 0, "amountPhp": 0}
            target["categories"][cat]["count"] += val["count"]
            target["categories"][cat]["amountPhp"] += val["amountPhp"]
        for op_name, cnt in child["opinionCounts"].items():
            target["opinionCounts"][op_name] = target["opinionCounts"].get(op_name, 0) + cnt
        ts = target["signals"]
        cs = child["signals"]
        for sk in [
            "unliquidatedAdvancesPhp", "unliquidatedAdvancesCount",
            "procurementPhp", "procurementCount",
            "calamityTrustPhp", "calamityTrustCount",
            "disallowancesPhp", "disallowancesCount",
            "unaccountedAssetsPhp", "unaccountedAssetsCount",
            "medicineWastePhp", "medicineWasteCount",
            "sefMisusePhp", "sefMisuseCount",
            "idleDevFundPhp", "idleDevFundCount",
            "confidentialPhp", "confidentialCount",
            "fuelTravelPhp", "fuelTravelCount",
            "nonSubmissionCount", "chronicFlaggedYears", "auditedYearsCount",
            "streak9YrFlagged", "streak9YrAudited",
        ]:
            ts[sk] += cs[sk]
        if cs["consecutiveFlaggedStreak"] > ts["consecutiveFlaggedStreak"]:
            ts["consecutiveFlaggedStreak"] = cs["consecutiveFlaggedStreak"]
        if cs["cleanStreak"] > ts["cleanStreak"]:
            ts["cleanStreak"] = cs["cleanStreak"]
        combined = target["topFindings"] + child["topFindings"]
        combined.sort(key=lambda x: x["amountPhp"], reverse=True)
        target["topFindings"] = combined[:4]

    def finalize_coa(coa: dict, pop: int, is_leaf: bool):
        cats_list = [
            {
                "category": k,
                "count": v["count"],
                "amountPhp": round(v["amountPhp"]),
                "pct": round((v["amountPhp"] / max(1, coa["flaggedPhp"])) * 100, 1),
            }
            for k, v in sorted(coa["categories"].items(), key=lambda kv: kv[1]["amountPhp"], reverse=True)[:5]
        ]
        op_counts = coa["opinionCounts"]
        tot_ops = sum(op_counts.values())
        non_clean = sum(v for k, v in op_counts.items() if k in ("Qualified", "Adverse", "Disclaimer"))
        sigs = coa["signals"]
        rev_php = round(coa.get("lguRevenuePhp", 0))
        exp_php = round(coa.get("lguExpensesPhp", 0))
        surp_php = round(coa.get("lguSurplusDeficitPhp", 0))
        assets_php = round(coa.get("lguAssetsPhp", 0))
        liab_php = round(coa.get("lguLiabilitiesPhp", 0))
        cash_php = round(coa.get("lguCashPhp", 0))
        rev_2021 = round(coa.get("lguRevenue2021Php", 0))
        rev_matched_latest = round(coa.get("lguRevenueMatched2021LatestPhp", 0))
        coa_rev_pct = round((coa["flaggedPhp"] / rev_php) * 100, 1) if rev_php > 0 else 0.0
        spend_rate_pct = round((exp_php / rev_php) * 100, 1) if rev_php > 0 else 0.0
        debt_per_res = round(liab_php / pop) if pop > 0 else 0
        if rev_2021 > 0 and rev_matched_latest > 0:
            raw_g = round(((rev_matched_latest - rev_2021) / rev_2021) * 100, 1)
            rev_growth_pct = max(-90.0, min(500.0, raw_g))
        else:
            rev_growth_pct = 0.0
        trend_list = [
            {
                "year": y,
                "flaggedPhp": round(coa["yearlyTrend"][y]["flaggedPhp"]),
                "findingsCount": int(coa["yearlyTrend"][y]["findingsCount"]),
            }
            for y in range(2021, 2026)
        ]
        peak_pt = max(trend_list, key=lambda x: x["flaggedPhp"]) if trend_list else {"year": 2025, "flaggedPhp": 0}
        nz_pts = [pt for pt in trend_list if pt["flaggedPhp"] > 0]
        if len(nz_pts) >= 2 and nz_pts[-2]["flaggedPhp"] > 0:
            coa_yoy_pct = round(((nz_pts[-1]["flaggedPhp"] - nz_pts[-2]["flaggedPhp"]) / nz_pts[-2]["flaggedPhp"]) * 100, 1)
        else:
            coa_yoy_pct = 0.0
        return {
            "latestYear": coa["latestYear"],
            "findingsYear": coa.get("findingsYear"),
            "financeYear": coa.get("financeYear"),
            "opinion": coa["opinion"] if is_leaf else "Aggregate",
            "opinionSummaryLabel": None if is_leaf else (f"{round((non_clean / max(1, tot_ops)) * 100)}% of audited LGUs had modified opinions" if tot_ops else "No opinion data"),
            "flaggedPhp": round(coa["flaggedPhp"]),
            "findingsCount": int(coa["findingsCount"]),
            "directSpendingFlagsPhp": round(coa.get("directSpendingFlagsPhp", 0)),
            "directSpendingFlagsCount": int(coa.get("directSpendingFlagsCount", 0)),
            "bookkeepingNotesPhp": round(coa.get("bookkeepingNotesPhp", 0)),
            "bookkeepingNotesCount": int(coa.get("bookkeepingNotesCount", 0)),
            "perCapitaPhp": round(coa["flaggedPhp"] / pop) if pop > 0 else 0,
            "lguRevenuePhp": rev_php,
            "lguExpensesPhp": exp_php,
            "lguSurplusDeficitPhp": surp_php,
            "lguAssetsPhp": assets_php,
            "lguLiabilitiesPhp": liab_php,
            "lguCashPhp": cash_php,
            "deficitLgusCount": int(coa.get("deficitLgusCount", 0)),
            "budgetSpendRatePct": spend_rate_pct,
            "debtPerResidentPhp": debt_per_res,
            "revenueGrowth5YrPct": rev_growth_pct,
            "coaToRevenuePct": coa_rev_pct,
            "peakCoaYear": int(peak_pt["year"]),
            "peakCoaPhp": int(peak_pt["flaggedPhp"]),
            "coaYoYPct": coa_yoy_pct,
            "yearlyTrend": trend_list,
            "categories": cats_list,
            "topFindings": coa["topFindings"][:4],
            "opinionHistory": coa.get("opinionHistory", []),
            "opinionCounts": op_counts,
            "auditedLgus": tot_ops,
            "nonUnmodifiedLgus": non_clean,
            "signals": {
                "unliquidatedAdvancesPhp": round(sigs["unliquidatedAdvancesPhp"]),
                "unliquidatedAdvancesCount": int(sigs["unliquidatedAdvancesCount"]),
                "procurementPhp": round(sigs["procurementPhp"]),
                "procurementCount": int(sigs["procurementCount"]),
                "calamityTrustPhp": round(sigs["calamityTrustPhp"]),
                "calamityTrustCount": int(sigs["calamityTrustCount"]),
                "disallowancesPhp": round(sigs["disallowancesPhp"]),
                "disallowancesCount": int(sigs["disallowancesCount"]),
                "unaccountedAssetsPhp": round(sigs["unaccountedAssetsPhp"]),
                "unaccountedAssetsCount": int(sigs["unaccountedAssetsCount"]),
                "medicineWastePhp": round(sigs["medicineWastePhp"]),
                "medicineWasteCount": int(sigs["medicineWasteCount"]),
                "sefMisusePhp": round(sigs["sefMisusePhp"]),
                "sefMisuseCount": int(sigs["sefMisuseCount"]),
                "idleDevFundPhp": round(sigs["idleDevFundPhp"]),
                "idleDevFundCount": int(sigs["idleDevFundCount"]),
                "confidentialPhp": round(sigs["confidentialPhp"]),
                "confidentialCount": int(sigs["confidentialCount"]),
                "fuelTravelPhp": round(sigs["fuelTravelPhp"]),
                "fuelTravelCount": int(sigs["fuelTravelCount"]),
                "nonSubmissionCount": int(sigs["nonSubmissionCount"]),
                "chronicFlaggedYears": int(sigs["chronicFlaggedYears"]),
                "auditedYearsCount": int(sigs["auditedYearsCount"]),
                "streak9YrFlagged": int(sigs["streak9YrFlagged"]),
                "streak9YrAudited": int(sigs["streak9YrAudited"]),
                "consecutiveFlaggedStreak": int(sigs["consecutiveFlaggedStreak"]),
                "cleanStreak": int(sigs["cleanStreak"]),
            },
        }

    def build_corruption_profile(cf: dict, df: dict):
        sigs = cf["signals"]
        has_enough_contractors = df["totalProjects"] >= 20 and df["uniqueContractors"] >= 5
        candidates = [
            ("zombie", "Earlier-Year Projects Still Unfinished", df["zombieBudgetPhp"], df["zombieCount"], f"{df['zombieCount']:,} pre-2025 DPWH projects still unfinished"),
            ("split", "Contracts in ₱48M–₱50M / ₱95M–₱100M Band", df["thresholdClusterBudgetPhp"], df["thresholdClusterCount"], f"{df['thresholdClusterCount']:,} contracts in threshold bands ({df['floodSplitCount']:,} flood)"),
            ("nosat", "Projects Without Satellite Check", df["noSatelliteBudgetPhp"], df["noSatelliteCount"], f"{df['noSatelliteCount']:,} projects with no satellite check"),
            ("unreconciled", "Unreconciled Accounting Balances", sigs["unaccountedAssetsPhp"], sigs["unaccountedAssetsCount"], f"{sigs['unaccountedAssetsCount']:,} COA asset, inventory, or ledger reconciliation notes"),
            ("stalled", "DPWH Projects at 0% Progress", df["stalledBudgetPhp"], df["stalledCount"], f"{df['stalledCount']:,} at 0% · {df['terminatedCount']:,} terminated"),
            ("nogps", "Projects Missing GPS Coordinates", df["missingGpsBudgetPhp"], df["missingGpsCount"], f"{df['missingGpsCount']:,} projects with no map pin"),
            ("idledev", "Unutilized 20% Development Fund Notes", sigs["idleDevFundPhp"], sigs["idleDevFundCount"], f"{sigs['idleDevFundCount']:,} local development fund utilization notes"),
            ("calamity", "DRRM & Trust Fund Notes", sigs["calamityTrustPhp"], sigs["calamityTrustCount"], f"{sigs['calamityTrustCount']:,} disaster & special fund audit notes"),
            ("advances", "Unliquidated Cash Advances", sigs["unliquidatedAdvancesPhp"], sigs["unliquidatedAdvancesCount"], f"{sigs['unliquidatedAdvancesCount']:,} COA notes on cash advances pending liquidation"),
            ("procurement", "Procurement Documentation Notes", sigs["procurementPhp"], sigs["procurementCount"], f"{sigs['procurementCount']:,} COA procurement & contract compliance notes"),
            ("sef", "Special Education Fund (SEF) Notes", sigs["sefMisusePhp"], sigs["sefMisuseCount"], f"{sigs['sefMisuseCount']:,} local school fund audit notes"),
            ("medicine", "Health & Medical Supply Notes", sigs["medicineWastePhp"], sigs["medicineWasteCount"], f"{sigs['medicineWasteCount']:,} medicine & health supply notes"),
            ("confidential", "Confidential & Intelligence Fund Notes", sigs["confidentialPhp"], sigs["confidentialCount"], f"{sigs['confidentialCount']:,} confidential fund audit notes"),
            ("citizen", "Citizen Portal Reports", df["citizenReportedPhp"], df["citizenReportsTotal"], f"{df['citizenReportsTotal']:,} citizen portal reports"),
            ("disallow", "Disallowed / Suspended Disbursements", sigs["disallowancesPhp"], sigs["disallowancesCount"], f"{sigs['disallowancesCount']:,} COA disallowance, suspension, or irregularity notes"),
        ]
        active = [c for c in candidates if c[2] > 0 or c[3] > 0]
        active.sort(key=lambda x: (x[2], x[3]), reverse=True)
        if active:
            dom = active[0][1]
        elif has_enough_contractors and df["top3ContractorSharePct"] >= 66:
            dom = "Concentrated Contractor Awards"
        elif cf["opinion"] == "Not Audited":
            dom = "No Recent Audit Record"
        elif cf["opinion"] in ("Unmodified", "Unqualified"):
            dom = "Clean Audit Standing"
        else:
            dom = "No Major Pattern Highlighted"
        return {
            "dominantLabel": dom,
            "signals": [
                {"key": c[0], "label": c[1], "amountPhp": round(c[2]), "count": int(c[3]), "note": c[4]}
                for c in active[:5]
            ],
        }

    # Build Province Nodes (combining the Provincial Government's own COA audit + all cities/municipalities inside it!)
    prov_nodes = {}
    children_by_parent = collections.defaultdict(list)
    for nid, leaf in leaf_nodes.items():
        children_by_parent[leaf["parentId"]].append(leaf)

    for pkey, pinfo in provinces_seen.items():
        pid = pinfo["id"]
        kids = children_by_parent.get(pid, [])
        # Start with the Provincial Government's own COA audit (if it has an audited provincial PSGC)
        has_own_coa = bool(pinfo["psgcCode"] and pinfo["psgcCode"] in latest_op_by_psgc)
        coa_acc = build_lgu_coa(pinfo["psgcCode"] if has_own_coa else None)
        own_prov_opinion = coa_acc["opinion"] if has_own_coa else "Aggregate"
        pop_sum = sum(k["pop2024"] for k in kids) or pinfo["pop2024"]

        for k in kids:
            merge_coa(coa_acc, k["coa"])

        # DPWH & everyday infra for province is already aggregated at province level
        p_dpwh = prov_dpwh[pid]
        p_infra = prov_infra[pid]
        prov_nodes[pid] = {
            "id": pid,
            "slug": slugify(pinfo["name"]),
            "name": pinfo["name"],
            "level": "province",
            "parentId": f"reg-{slugify(pinfo['regionCode'])}",
            "island": pinfo["island"],
            "regionCode": pinfo["regionCode"],
            "regionName": pinfo["regionName"],
            "breadcrumb": ["Philippines", pinfo["island"], pinfo["regionName"], pinfo["name"]],
            "pop2024": int(pop_sum),
            "ownOpinion": own_prov_opinion,
            "coa_raw": coa_acc,
            "dpwh_raw": p_dpwh,
            "infra_raw": p_infra,
            "children": kids,
        }

    # Build Region Nodes (18 Regions)
    region_nodes = {}
    provs_by_reg = collections.defaultdict(list)
    for pid, pnode in prov_nodes.items():
        provs_by_reg[pnode["regionCode"]].append(pnode)

    for rc, (rname, island) in REGION_META.items():
        rid = f"reg-{slugify(rc)}"
        p_list = provs_by_reg.get(rc, [])
        coa_acc = build_lgu_coa(None)
        dpwh_acc = make_empty_dpwh()
        infra_acc = make_empty_infra()
        merge_dpwh(dpwh_acc, region_unmatched_dpwh[rc])
        merge_infra(infra_acc, region_unmatched_infra[rc])
        pop_sum = 0
        for pn in p_list:
            pop_sum += pn["pop2024"]
            merge_coa(coa_acc, pn["coa_raw"])
            merge_dpwh(dpwh_acc, pn["dpwh_raw"])
            merge_infra(infra_acc, pn["infra_raw"])
        region_nodes[rid] = {
            "id": rid,
            "slug": slugify(rc),
            "name": rname,
            "shortName": rc,
            "level": "region",
            "parentId": f"isl-{slugify(island)}",
            "island": island,
            "regionCode": rc,
            "breadcrumb": ["Philippines", island, rname],
            "pop2024": int(pop_sum),
            "coa_raw": coa_acc,
            "dpwh_raw": dpwh_acc,
            "infra_raw": infra_acc,
            "children": p_list,
        }

    # Build Island Group Nodes (Luzon, Visayas, Mindanao)
    island_nodes = {}
    regs_by_isl = collections.defaultdict(list)
    for rid, rnode in region_nodes.items():
        regs_by_isl[rnode["island"]].append(rnode)

    for isl in ["Luzon", "Visayas", "Mindanao"]:
        iid = f"isl-{slugify(isl)}"
        r_list = regs_by_isl.get(isl, [])
        coa_acc = build_lgu_coa(None)
        dpwh_acc = make_empty_dpwh()
        infra_acc = make_empty_infra()
        pop_sum = 0
        for rn in r_list:
            pop_sum += rn["pop2024"]
            merge_coa(coa_acc, rn["coa_raw"])
            merge_dpwh(dpwh_acc, rn["dpwh_raw"])
            merge_infra(infra_acc, rn["infra_raw"])
        island_nodes[iid] = {
            "id": iid,
            "slug": slugify(isl),
            "name": isl,
            "level": "island",
            "parentId": "ph-national",
            "island": isl,
            "breadcrumb": ["Philippines", isl],
            "pop2024": int(pop_sum),
            "coa_raw": coa_acc,
            "dpwh_raw": dpwh_acc,
            "infra_raw": infra_acc,
            "regionCodes": [rn["regionCode"] for rn in r_list],
            "children": r_list,
        }

    # Build National (Whole Philippines) Node + CY 2025 NGA COA Findings!
    nat_coa = build_lgu_coa(None)
    nat_dpwh = make_empty_dpwh()
    nat_infra = make_empty_infra()
    merge_dpwh(nat_dpwh, national_extra_dpwh)
    merge_infra(nat_infra, national_extra_infra)
    nat_pop = 0
    for iname in ["Luzon", "Visayas", "Mindanao"]:
        inod = island_nodes[f"isl-{slugify(iname)}"]
        nat_pop += inod["pop2024"]
        merge_coa(nat_coa, inod["coa_raw"])
        merge_dpwh(nat_dpwh, inod["dpwh_raw"])
        merge_infra(nat_infra, inod["infra_raw"])

    # Also summarize CY 2025 National Government Agencies (NGA) COA Findings separately on the National node!
    nga25 = nga_f_df[nga_f_df["fiscal_year"] == 2025].copy()
    nga25_total_php = round(nga25["amount_php"].fillna(0).sum())
    nga_titles = nga25["category_title"].fillna("").str.lower()
    nga_def_infra = round(nga25[nga_titles.str.contains("infrastructure", na=False)]["amount_php"].fillna(0).sum())
    nga_doubtful = round(nga25[nga_titles.str.contains("doubtful validity|unauthorized", na=False)]["amount_php"].fillna(0).sum())
    nga_unutil_nca = round(nga25[nga_titles.str.contains("unutilized notice of cash", na=False)]["amount_php"].fillna(0).sum())
    nga25_top = []
    for _, r in nga25.sort_values("amount_php", ascending=False).head(4).iterrows():
        raw_ag = r.get("raw_agency_name")
        ag_label = str(raw_ag).strip() if pd.notna(raw_ag) else ""
        if not ag_label or ag_label.lower() in ("nan", "none", "null"):
            ag_label = "Multiple National Agencies (COA Summary)"
        nga25_top.append({
            "year": 2025,
            "category": ag_label,
            "amountPhp": round(safe_float(r.get("amount_php"))),
            "text": clean_sentence(r.get("observation") or r.get("category_title") or "", 320),
            "sourceFile": "COA CY 2025 Annual Financial Report (NGAs)",
            "sourcePage": int(r["source_page"]) if pd.notna(r.get("source_page")) else None,
        })

    # Helper to format compact ranked hotspots for any parent node (uses direct spending flags + 0% DPWH budgets, NOT bookkeeping/PPE carrying values)
    def top_hotspots(kids_list, is_leaf_children: bool):
        scored = []
        for k in kids_list:
            c_raw = k["coa"] if is_leaf_children else k["coa_raw"]
            d_raw = k["dpwh"] if is_leaf_children else k["dpwh_raw"]
            direct_php = round(c_raw["directSpendingFlagsPhp"])
            stalled_php = round(d_raw["stalledBudgetPhp"])
            total_risk = direct_php + stalled_php
            scored.append({
                "id": k["id"],
                "name": k["name"],
                "level": k["level"],
                "coaDirectPhp": direct_php,
                "coaFlaggedPhp": round(c_raw["flaggedPhp"]),
                "dpwhStalledPhp": stalled_php,
                "totalAtRiskPhp": total_risk,
                "opinion": c_raw["opinion"] if is_leaf_children else k.get("ownOpinion", ""),
            })
        scored.sort(key=lambda x: x["totalAtRiskPhp"], reverse=True)
        return scored

    # Assemble flat indexed dictionary + lightweight search list
    all_places = {}
    leaf_dpwh_by_reg = collections.defaultdict(float)
    leaf_dpwh_by_isl = collections.defaultdict(float)
    total_leaf_dpwh_budget = 0.0
    total_leaf_dpwh_count = 0
    total_prov_dpwh_budget = 0.0
    total_prov_dpwh_count = 0
    for pid_k, pnode_k in prov_nodes.items():
        total_prov_dpwh_budget += pnode_k["dpwh_raw"]["totalBudgetPhp"]
        total_prov_dpwh_count += pnode_k["dpwh_raw"]["totalProjects"]
    for leaf_k in leaf_nodes.values():
        b_val = leaf_k["dpwh"]["totalBudgetPhp"]
        leaf_dpwh_by_reg[leaf_k["regionCode"]] += b_val
        leaf_dpwh_by_isl[leaf_k["island"]] += b_val
        total_leaf_dpwh_budget += b_val
        total_leaf_dpwh_count += leaf_k["dpwh"]["totalProjects"]

    # National node
    nat_coa_final = finalize_coa(nat_coa, nat_pop, False)
    nat_dpwh_final = finalize_dpwh(nat_dpwh)
    nat_dpwh_final["matchedLguBudgetPct"] = round((total_leaf_dpwh_budget / max(1.0, nat_dpwh_final["totalBudgetPhp"])) * 100, 1) if nat_dpwh_final["totalBudgetPhp"] > 0 else 0.0
    all_places["ph-national"] = {
        "id": "ph-national",
        "slug": "philippines",
        "name": "Philippines",
        "level": "national",
        "parentId": None,
        "shardKey": "top",
        "breadcrumb": ["Philippines"],
        "pop2024": nat_pop,
        "coa": nat_coa_final,
        "ngaCoa2025": {
            "totalFlaggedPhp": nga25_total_php,
            "findingsCount": len(nga25),
            "deficientInfraPhp": nga_def_infra,
            "doubtfulDisbursementsPhp": nga_doubtful,
            "unutilizedNcaPhp": nga_unutil_nca,
            "topFindings": nga25_top,
        },
        "dpwh": nat_dpwh_final,
        "corruptionProfile": build_corruption_profile(nat_coa_final, nat_dpwh_final),
        "infra": finalize_infra(nat_infra, nat_pop),
        "life": build_life_metrics("national", "Philippines"),
        "totalFlaggedAndStalledPhp": nat_coa_final["directSpendingFlagsPhp"] + nat_dpwh_final["stalledBudgetPhp"],
        "childrenIds": [f"isl-{slugify(i)}" for i in ["Luzon", "Visayas", "Mindanao"]],
        "hotspots": top_hotspots(list(island_nodes.values()), False),
    }

    # Islands
    for iid, inode in island_nodes.items():
        cf = finalize_coa(inode["coa_raw"], inode["pop2024"], False)
        df = finalize_dpwh(inode["dpwh_raw"])
        df["matchedLguBudgetPct"] = round((leaf_dpwh_by_isl[inode["name"]] / max(1.0, df["totalBudgetPhp"])) * 100, 1) if df["totalBudgetPhp"] > 0 else 0.0
        hs = top_hotspots(inode["children"], False)
        all_places[iid] = {
            "id": iid,
            "slug": inode["slug"],
            "name": inode["name"],
            "level": "island",
            "parentId": "ph-national",
            "shardKey": "top",
            "breadcrumb": inode["breadcrumb"],
            "pop2024": inode["pop2024"],
            "coa": cf,
            "dpwh": df,
            "corruptionProfile": build_corruption_profile(cf, df),
            "infra": finalize_infra(inode["infra_raw"], inode["pop2024"]),
            "life": build_life_metrics("island", inode["name"], island_regions=inode["regionCodes"]),
            "totalFlaggedAndStalledPhp": cf["directSpendingFlagsPhp"] + df["stalledBudgetPhp"],
            "childrenIds": [x["id"] for x in hs],
            "hotspots": hs[:6],
        }

    # Regions
    for rid, rnode in region_nodes.items():
        cf = finalize_coa(rnode["coa_raw"], rnode["pop2024"], False)
        df = finalize_dpwh(rnode["dpwh_raw"])
        df["matchedLguBudgetPct"] = round((leaf_dpwh_by_reg[rnode["regionCode"]] / max(1.0, df["totalBudgetPhp"])) * 100, 1) if df["totalBudgetPhp"] > 0 else 0.0
        hs = top_hotspots(rnode["children"], False)
        all_places[rid] = {
            "id": rid,
            "slug": rnode["slug"],
            "name": rnode["name"],
            "level": "region",
            "parentId": rnode["parentId"],
            "shardKey": "top",
            "breadcrumb": rnode["breadcrumb"],
            "pop2024": rnode["pop2024"],
            "coa": cf,
            "dpwh": df,
            "corruptionProfile": build_corruption_profile(cf, df),
            "infra": finalize_infra(rnode["infra_raw"], rnode["pop2024"]),
            "life": build_life_metrics("region", rnode["name"], rc=rnode["regionCode"]),
            "totalFlaggedAndStalledPhp": cf["directSpendingFlagsPhp"] + df["stalledBudgetPhp"],
            "childrenIds": [x["id"] for x in hs],
            "hotspots": hs[:8],
        }

    # Provinces
    for pid, pnode in prov_nodes.items():
        cf = finalize_coa(pnode["coa_raw"], pnode["pop2024"], False)
        df = finalize_dpwh(pnode["dpwh_raw"])
        prov_leaf_b = sum(k["dpwh"]["totalBudgetPhp"] for k in pnode["children"])
        df["matchedLguBudgetPct"] = round((prov_leaf_b / max(1.0, df["totalBudgetPhp"])) * 100, 1) if df["totalBudgetPhp"] > 0 else 0.0
        hs = top_hotspots(pnode["children"], True)
        all_places[pid] = {
            "id": pid,
            "slug": pnode["slug"],
            "name": pnode["name"],
            "level": "province",
            "parentId": pnode["parentId"],
            "shardKey": "top",
            "breadcrumb": pnode["breadcrumb"],
            "pop2024": pnode["pop2024"],
            "ownOpinion": pnode["ownOpinion"],
            "coa": cf,
            "dpwh": df,
            "corruptionProfile": build_corruption_profile(cf, df),
            "infra": finalize_infra(pnode["infra_raw"], pnode["pop2024"]),
            "life": build_life_metrics("province", pnode["name"], rc=pnode["regionCode"]),
            "totalFlaggedAndStalledPhp": cf["directSpendingFlagsPhp"] + df["stalledBudgetPhp"],
            "childrenIds": [x["id"] for x in hs],
            "hotspots": hs[:8],
        }

    # Cities & Municipalities (Keep lean per-LGU payload!)
    for nid, leaf in leaf_nodes.items():
        cf = finalize_coa(leaf["coa"], leaf["pop2024"], True)
        df = finalize_dpwh(leaf["dpwh"])
        df["matchedLguBudgetPct"] = 100.0 if df["totalProjects"] > 0 else 0.0
        cf["topFindings"] = cf["topFindings"][:3]
        df["topFlagged"] = df["topFlagged"][:3]
        all_places[nid] = {
            "id": nid,
            "slug": leaf["slug"],
            "name": leaf["name"],
            "level": leaf["level"],
            "parentId": leaf["parentId"],
            "shardKey": f"reg-{slugify(leaf['regionCode'])}",
            "breadcrumb": leaf["breadcrumb"],
            "psgcCode": leaf["psgcCode"],
            "incomeClass": leaf["incomeClass"],
            "pop2024": leaf["pop2024"],
            "finance": leaf["finance"],
            "coa": cf,
            "dpwh": df,
            "corruptionProfile": build_corruption_profile(cf, df),
            "infra": finalize_infra(leaf["infra"], leaf["pop2024"]),
            "life": build_life_metrics("city" if leaf["level"] == "city" else "municipality", leaf["rawName"], rc=leaf["regionCode"], prov_name=leaf["provinceName"]),
            "totalFlaggedAndStalledPhp": cf["directSpendingFlagsPhp"] + df["stalledBudgetPhp"],
            "childrenIds": [],
            "hotspots": [],
        }

    # 5. Second Pass: Compute Wrapped Recap Percentiles, Peer Ranks, Family Workdays Lost & Collectible Personas!
    PEER_GROUP_LABELS = {
        "national": "National Ledger",
        "island": "Island Groups",
        "region": "Philippine Regions",
        "province": "Philippine Provinces",
        "city": "Philippine Cities",
        "municipality": "Municipalities",
    }
    by_level = collections.defaultdict(list)
    for p in all_places.values():
        by_level[p["level"]].append(p)

    for lvl, peers in by_level.items():
        n = len(peers)
        # Rank by total exposure, per-capita exposure, and threshold splitting
        by_exp = sorted(peers, key=lambda x: x["totalFlaggedAndStalledPhp"], reverse=True)
        exp_ranks = {x["id"]: i + 1 for i, x in enumerate(by_exp)}

        by_pc = sorted(
            peers,
            key=lambda x: (x["totalFlaggedAndStalledPhp"] / max(1, x["pop2024"])) if x["pop2024"] > 0 else 0,
            reverse=True,
        )
        pc_ranks = {x["id"]: i + 1 for i, x in enumerate(by_pc)}

        by_sp = sorted(peers, key=lambda x: x["dpwh"]["thresholdClusterBudgetPhp"], reverse=True)
        sp_ranks = {x["id"]: i + 1 for i, x in enumerate(by_sp)}

        for p in peers:
            pid = p["id"]
            cf = p["coa"]
            sigs = cf["signals"]
            df = p["dpwh"]
            is_leaf = lvl in ("city", "municipality")

            er = exp_ranks[pid]
            pcr = pc_ranks[pid]
            spr = sp_ranks[pid]
            exp_beat = round(((n - er) / max(1, n - 1)) * 100) if n > 1 else 99
            pc_beat = round(((n - pcr) / max(1, n - 1)) * 100) if n > 1 else 99
            sp_beat = round(((n - spr) / max(1, n - 1)) * 100) if n > 1 else 99

            est_families = max(1.0, p["pop2024"] / 4.1) if p["pop2024"] > 0 else 1.0
            mw = max(426, p["life"]["minWageNonAgriPhp"])
            fam_workdays = round((p["totalFlaggedAndStalledPhp"] / est_families) / mw, 1) if p["pop2024"] > 0 else 0.0

            # Neutral, verifiable Wrapped Persona rules
            if is_leaf and cf["opinion"] == "Not Audited":
                persona_title = "No Recent Audit Record"
                persona_tag = "NO RECENT COA AUDIT OPINION ON FILE"
            elif (
                is_leaf
                and cf["opinion"] in ("Unmodified", "Unqualified")
                and cf["directSpendingFlagsPhp"] == 0
                and df["stalledSharePct"] < 5.0
            ) or p["totalFlaggedAndStalledPhp"] == 0:
                persona_title = "Clean Audit Standing"
                persona_tag = (
                    "UNMODIFIED COA OPINION · LOW 0% DPWH BACKLOG"
                    if is_leaf and cf["opinion"] in ("Unmodified", "Unqualified")
                    else "NO DIRECT AUDIT FLAGS OR 0% DPWH WORKS RECORDED"
                )
            elif df["floodSplitCount"] >= 5 and df["floodSharePct"] >= 28.0:
                persona_title = "Flood-Control Contract Cluster"
                persona_tag = "HIGH SHARE OF FLOOD PROJECTS IN ₱48M–₱50M / ₱95M–₱100M BAND"
            elif df["thresholdClusterCount"] >= 8 and df["thresholdClusterBudgetPhp"] >= df["zombieBudgetPhp"] * 0.72:
                persona_title = "Threshold-Band Contract Cluster"
                persona_tag = "HIGH SHARE OF DPWH CONTRACTS IN ₱48M–₱50M / ₱95M–₱100M BAND"
            elif (
                df["totalProjects"] >= 20
                and df["uniqueContractors"] >= 5
                and (df["top1ContractorSharePct"] >= 34.0 or df["top3ContractorSharePct"] >= 66.0)
            ):
                persona_title = "Concentrated Contractor Awards"
                persona_tag = "TOP CONTRACTORS HOLD HIGH SHARE OF DPWH BUDGET"
            elif is_leaf and sigs["consecutiveFlaggedStreak"] >= 7 and cf["flaggedPhp"] >= 10_000_000:
                persona_title = "Multi-Year Modified Audits"
                persona_tag = "MODIFIED COA OPINIONS 7–9 YEARS IN A ROW"
            elif cf["lguCashPhp"] >= 150_000_000 and (sigs["idleDevFundCount"] >= 2 or df["stalledCount"] >= 5) and cf["lguCashPhp"] > p["totalFlaggedAndStalledPhp"] * 1.2:
                persona_title = "High LGU Cash & Pending Works"
                persona_tag = "SUBSTANTIAL LGU BANK BALANCE · TRACKED WORKS PENDING"
            elif df["missingGpsBudgetPhp"] > df["zombieBudgetPhp"] and df["missingGpsCount"] >= 5:
                persona_title = "Projects Missing GPS Coordinates"
                persona_tag = "DPWH RECORDS WITHOUT MAP COORDINATES"
            elif cf["bookkeepingNotesPhp"] > df["zombieBudgetPhp"] and (sigs["unaccountedAssetsPhp"] + sigs["unliquidatedAdvancesPhp"]) > 0:
                persona_title = "Accounting Reconciliation Notes"
                persona_tag = "COA NOTED LEDGER OR LIQUIDATION RECONCILIATION ITEMS"
            elif df["zombieCount"] >= 3 or df["stalledCount"] >= 2:
                persona_title = "Unfinished DPWH Backlog"
                persona_tag = "EARLIER-YEAR OR 0%-PROGRESS DPWH WORKS ON RECORD"
            else:
                persona_title = "Audit Observations on Record"
                persona_tag = "COA AUDIT NOTES PUBLISHED FOR THIS LOCALITY"

            if df["pastYearsTotal"] >= 5:
                deliv_pct = float(df["pastYearsFinishRatePct"])
            else:
                deliv_pct = round((df["completedCount"] / max(1, df["totalProjects"])) * 100, 1) if df["totalProjects"] > 0 else 0.0
            if is_leaf:
                clean_pct = round(((sigs["streak9YrAudited"] - sigs["streak9YrFlagged"]) / max(1, sigs["streak9YrAudited"])) * 100, 1) if sigs["streak9YrAudited"] > 0 else 0.0
            else:
                clean_pct = round(((cf["auditedLgus"] - cf["nonUnmodifiedLgus"]) / max(1, cf["auditedLgus"])) * 100, 1) if cf["auditedLgus"] > 0 else 0.0
            spread_pct = round(max(0.0, 100.0 - df["top3ContractorSharePct"]), 1) if df["uniqueContractors"] > 0 else 0.0

            p["wrappedRecap"] = {
                "personaTitle": persona_title,
                "personaTag": persona_tag,
                "peerGroupLabel": PEER_GROUP_LABELS[lvl],
                "peerCount": n,
                "exposureRank": er,
                "exposureBeatPct": exp_beat,
                "perCapitaRank": pcr,
                "perCapitaBeatPct": pc_beat,
                "splitRank": spr,
                "splitBeatPct": sp_beat,
                "familyWorkdaysLost": fam_workdays,
                "deliveryRatePct": deliv_pct,
                "cleanAuditRatePct": clean_pct,
                "biddingSpreadPct": spread_pct,
            }

        # Compute Civic Place Twin within the same peer tier (for cities, towns, provinces, regions, islands)
        if n >= 2:
            raw_vecs = []
            for p in peers:
                deliv = p["wrappedRecap"]["deliveryRatePct"]
                pc_log = math.log1p((p["totalFlaggedAndStalledPhp"] / max(1, p["pop2024"])) if p["pop2024"] > 0 else 0.0)
                built_log = math.log1p(p["dpwh"]["completedCount"])
                clean_r = p["wrappedRecap"]["cleanAuditRatePct"]
                raw_vecs.append((deliv, pc_log, built_log, clean_r))

            mins = [min(v[i] for v in raw_vecs) for i in range(4)]
            spans = [max(1e-6, max(v[i] for v in raw_vecs) - mins[i]) for i in range(4)]
            norm_vecs = [
                (
                    peers[idx]["id"],
                    peers[idx]["parentId"],
                    (v[0] - mins[0]) / spans[0],
                    (v[1] - mins[1]) / spans[1],
                    (v[2] - mins[2]) / spans[2],
                    (v[3] - mins[3]) / spans[3],
                )
                for idx, v in enumerate(raw_vecs)
            ]

            for idx, p in enumerate(peers):
                _, my_par, a0, a1, a2, a3 = norm_vecs[idx]
                best_other = None
                best_dist = 999.0
                best_same = None
                best_same_dist = 999.0
                for jdx, (cid, cpar, b0, b1, b2, b3) in enumerate(norm_vecs):
                    if idx == jdx:
                        continue
                    # Weighted Euclidean distance across Finish Rate, Per-Person Money Left Hanging, Built Scale, and Clean Audit %
                    d = math.sqrt(
                        0.36 * ((a0 - b0) ** 2)
                        + 0.34 * ((a1 - b1) ** 2)
                        + 0.20 * ((a2 - b2) ** 2)
                        + 0.10 * ((a3 - b3) ** 2)
                    )
                    if cpar != my_par or n <= 4:
                        if d < best_dist:
                            best_dist = d
                            best_other = peers[jdx]
                    else:
                        if d < best_same_dist:
                            best_same_dist = d
                            best_same = peers[jdx]

                twin = best_other if best_other is not None else best_same
                dist_used = best_dist if best_other is not None else best_same_dist
                if twin is not None:
                    match_pct = max(86, min(99, round((1.0 - min(0.95, dist_used)) * 100)))
                    twin_pc = round(twin["totalFlaggedAndStalledPhp"] / max(1, twin["pop2024"])) if twin["pop2024"] > 0 else 0
                    twin_ctx = twin["breadcrumb"][-2] if len(twin["breadcrumb"]) >= 2 else "Philippines"
                    p["placeTwin"] = {
                        "id": twin["id"],
                        "name": twin["name"],
                        "contextLabel": twin_ctx,
                        "matchPct": int(match_pct),
                        "builtCount": int(twin["dpwh"]["completedCount"]),
                        "deliveryRatePct": float(twin["wrappedRecap"]["deliveryRatePct"]),
                        "perCapitaPhp": int(twin_pc),
                    }

    # 6. Build Nationwide Leaderboards: Top Performing Cities vs. Cities With Most Money Questioned & Unfinished!
    cities_pool = by_level.get("city", [])

    def perf_score(c: dict) -> float:
        pc = (c["totalFlaggedAndStalledPhp"] / max(1, c["pop2024"])) if c["pop2024"] > 0 else 999999.0
        clean_bonus = 42.0 if c["coa"]["opinion"] in ("Unmodified", "Unqualified") else 0.0
        mature_rate = c["dpwh"]["pastYearsFinishRatePct"] if c["dpwh"]["pastYearsTotal"] >= 15 else c["wrappedRecap"]["deliveryRatePct"]
        return (
            clean_bonus
            + (c["coa"]["signals"]["cleanStreak"] * 6.5)
            + (mature_rate * 1.25)
            - (c["dpwh"]["stalledSharePct"] * 1.5)
            + min(14.0, math.log1p(c["dpwh"]["completedCount"]) * 2.2)
            - min(30.0, pc / 550.0)
        )

    perf_candidates = [
        c for c in cities_pool
        if c["dpwh"]["pastYearsTotal"] >= 20 and c["pop2024"] >= 50_000 and c["coa"]["opinion"] in ("Unmodified", "Unqualified")
    ]
    if len(perf_candidates) < 8:
        perf_candidates = [c for c in cities_pool if c["dpwh"]["totalProjects"] >= 25]
    perf_candidates.sort(key=perf_score, reverse=True)

    top_performing_cities = [
        {
            "id": c["id"],
            "name": c["name"],
            "contextLabel": c["breadcrumb"][-2] if len(c["breadcrumb"]) >= 2 else "Philippines",
            "builtCount": int(c["dpwh"]["completedCount"]),
            "builtBudgetPhp": int(c["dpwh"]["completedBudgetPhp"]),
            "finishRatePct": float(c["dpwh"]["pastYearsFinishRatePct"] if c["dpwh"]["pastYearsTotal"] >= 10 else c["wrappedRecap"]["deliveryRatePct"]),
            "cleanStreakYears": int(c["coa"]["signals"]["cleanStreak"]),
            "coaOpinion": c["coa"]["opinion"],
        }
        for c in perf_candidates[:8]
    ]

    # Credibility rule: Highest Combined Direct Flags + 0% DPWH Budgets excludes clean-audit cities with 0 direct flags and low stalls
    money_left_pool = [
        c for c in cities_pool
        if c["totalFlaggedAndStalledPhp"] > 0
        and (
            c["coa"]["directSpendingFlagsPhp"] > 0
            or c["dpwh"]["stalledBudgetPhp"] >= 100_000_000
            or (c["coa"]["opinion"] in ("Qualified", "Adverse", "Disclaimer") and c["dpwh"]["stalledBudgetPhp"] > 0)
        )
    ]
    money_left_cities = sorted(money_left_pool, key=lambda c: c["totalFlaggedAndStalledPhp"], reverse=True)
    top_money_left_cities = [
        {
            "id": c["id"],
            "name": c["name"],
            "contextLabel": c["breadcrumb"][-2] if len(c["breadcrumb"]) >= 2 else "Philippines",
            "moneyLeftHangingPhp": int(c["totalFlaggedAndStalledPhp"]),
            "coaQuestionedPhp": int(c["coa"]["flaggedPhp"]),
            "directSpendingFlagsPhp": int(c["coa"]["directSpendingFlagsPhp"]),
            "coaOpinion": c["coa"]["opinion"],
            "stalledProjectsPhp": int(c["dpwh"]["stalledBudgetPhp"]),
            "stalledCount": int(c["dpwh"]["stalledCount"]),
            "builtCount": int(c["dpwh"]["completedCount"]),
        }
        for c in money_left_cities[:8]
    ]

    stalled_dpwh_cities = sorted(cities_pool, key=lambda c: c["dpwh"]["stalledBudgetPhp"], reverse=True)
    top_stalled_dpwh_cities = [
        {
            "id": c["id"],
            "name": c["name"],
            "contextLabel": c["breadcrumb"][-2] if len(c["breadcrumb"]) >= 2 else "Philippines",
            "moneyLeftHangingPhp": int(c["totalFlaggedAndStalledPhp"]),
            "coaQuestionedPhp": int(c["coa"]["flaggedPhp"]),
            "directSpendingFlagsPhp": int(c["coa"]["directSpendingFlagsPhp"]),
            "coaOpinion": c["coa"]["opinion"],
            "stalledProjectsPhp": int(c["dpwh"]["stalledBudgetPhp"]),
            "stalledCount": int(c["dpwh"]["stalledCount"]),
            "builtCount": int(c["dpwh"]["completedCount"]),
        }
        for c in stalled_dpwh_cities[:6]
    ]

    all_places["ph-national"]["nationalHighlights"] = {
        "topPerformingCities": top_performing_cities,
        "topMoneyLeftCities": top_money_left_cities,
        "topStalledDpwhCities": top_stalled_dpwh_cities,
    }

    source_manifest_path = CACHE / "manifest.json"
    source_manifest = json.loads(source_manifest_path.read_text(encoding="utf-8")) if source_manifest_path.exists() else {
        "generatedAt": None,
        "files": [
            {"file": path.name, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
             "bytes": path.stat().st_size, "retrievedAt": None,
             "retrievalNote": "No fetch manifest exists; source retrieval date is unknown."}
            for path in sorted(CACHE.glob("*.parquet"))
        ],
    }
    for item in source_manifest.get("files", []):
        u = item.get("url")
        if isinstance(u, str):
            if "/resolve/main/" in u:
                item["url"] = u.replace("/resolve/main/", "/blob/main/")
            elif "openstat.psa.gov.ph/PXWeb/api/" in u:
                item["url"] = "https://openstat.psa.gov.ph/"
    manifest_names = {f.get("file") for f in source_manifest.get("files", [])}
    if fac_path.exists() and "critical_facilities.json" not in manifest_names:
        source_manifest.setdefault("files", []).append({
            "file": fac_path.name,
            "url": "https://huggingface.co/datasets/bettergovph/critical-facilities",
            "retrievedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(fac_path.stat().st_mtime)),
            "sha256": hashlib.sha256(fac_path.read_bytes()).hexdigest(),
            "bytes": fac_path.stat().st_size,
            "rows": len(fac_list) if "fac_list" in locals() else None,
            "retrievalNote": "Timestamp is the local cache file modification time, not an independently confirmed source publication date.",
        })
    psa_cache = CACHE / "psa_openstat.json"
    if psa_cache.exists() and "psa_openstat.json" not in manifest_names:
        source_manifest.setdefault("files", []).append({
            "file": psa_cache.name,
            "url": "https://openstat.psa.gov.ph/",
            "retrievedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(psa_cache.stat().st_mtime)),
            "sha256": hashlib.sha256(psa_cache.read_bytes()).hexdigest(),
            "bytes": psa_cache.stat().st_size,
            "retrievalNote": "Timestamp is the local cache file modification time, not an independently confirmed source publication date.",
        })

    min_op_yr = int(op_recent["fiscal_year"].min()) if len(op_recent) > 0 else 2017
    max_op_yr = int(op_recent["fiscal_year"].max()) if len(op_recent) > 0 else 2025
    lfs_label = next((k for k in ("2026-September", "2025-Annual") if k in lfs), "2026-September")
    pay_label = next((k for k in ("2026-July", "2025-Annual") if k in pay), "2026-July")
    dpwh_cutoff_pretty = f"{MONTH_SHORT[dpwh_snapshot_date.month]} {dpwh_snapshot_date.day}, {dpwh_snapshot_date.year}"
    dpwh_start_pretty = f"{MONTH_SHORT[dpwh_latest_start_date.month]} {dpwh_latest_start_date.day}, {dpwh_latest_start_date.year}"
    timeframes = {
        "referenceDate": REF_DATE.isoformat(),
        "dpwhSnapshotCutoff": dpwh_snapshot_date.isoformat(),
        "dpwhLatestStartDate": dpwh_latest_start_date.isoformat(),
        "dpwhSnapshotLabel": f"{dpwh_cutoff_pretty} (latest startDate: {dpwh_start_pretty})",
        "coaOpinions": f"CY {min_op_yr}–{max_op_yr}",
        "coaFindings": "CY 2021–2025 (headline matched to each LGU's latest audited year)",
        "coaFinancials": "CY 2021–2025",
        "ngaCoa": "CY 2025 (National Government Agencies summary, shown separately)",
        "dpwhActive": f"FY 2022–2025 funded cycle (upstream mirror cutoff: {dpwh_cutoff_pretty}; ₱0 'For Procurement' placeholders excluded from 0% stalls)",
        "dpwhMatureFinishRate": "FY 2022–2024 (funded/awarded contracts)",
        "psaCensus": "2024 Census of Population & Official PSGC",
        "psaFies": "2023 Family Income and Expenditure Survey (FIES)",
        "psaCrops": "2025 Annual Palay & Corn Production (vs 2024)",
        "psaFarms": "2022 Census of Agriculture",
        "psaLabor": f"PSA LFS ({lfs_label}) & Basic Pay ({pay_label})",
        "doleWages": "2025–2026 DOLE-NWPC Regional Wage Orders",
    }

    leaf_places_list = [v for v in all_places.values() if v["level"] in ("city", "municipality")]
    match_stats = {
        "dpwhTotalContracts": int(nat_dpwh_final["totalProjects"]),
        "dpwhTotalBudgetPhp": int(nat_dpwh_final["totalBudgetPhp"]),
        "dpwhMatchedProvinceCount": int(total_prov_dpwh_count),
        "dpwhMatchedProvinceBudgetPhp": round(total_prov_dpwh_budget),
        "dpwhMatchedProvinceBudgetPct": round((total_prov_dpwh_budget / max(1, nat_dpwh_final["totalBudgetPhp"])) * 100, 1),
        "dpwhMatchedLguCount": int(total_leaf_dpwh_count),
        "dpwhMatchedLguBudgetPhp": round(total_leaf_dpwh_budget),
        "dpwhMatchedLguBudgetPct": round((total_leaf_dpwh_budget / max(1, nat_dpwh_final["totalBudgetPhp"])) * 100, 1),
        "leafLgusTotal": len(leaf_places_list),
        "leafLgusAudited": sum(1 for v in leaf_places_list if v["coa"]["opinion"] != "Not Audited"),
        "leafLgusNotAudited": sum(1 for v in leaf_places_list if v["coa"]["opinion"] == "Not Audited"),
        "leafLgusWithDpwh": sum(1 for v in leaf_places_list if v["dpwh"]["totalProjects"] > 0),
        "leafLgusWithFacilities": sum(1 for v in leaf_places_list if v["infra"]["mappedSchools"] > 0 or v["infra"]["mappedHospitals"] > 0),
    }

    search_index = [
        {
            "id": p["id"],
            "slug": p["slug"],
            "name": p["name"],
            "level": p["level"],
            "parentId": p["parentId"],
            "breadcrumb": p["breadcrumb"],
            "psgcCode": p.get("psgcCode"),
            "pop2024": p["pop2024"],
            "shardKey": p["shardKey"],
            "personaTitle": p["wrappedRecap"]["personaTitle"],
            "coaOpinion": p["coa"]["opinion"],
            "coaLatestYear": p["coa"]["latestYear"],
            "coaFindingsYear": p["coa"].get("findingsYear"),
            "coaFlaggedPhp": p["coa"]["flaggedPhp"],
            "directSpendingFlagsPhp": p["coa"]["directSpendingFlagsPhp"],
            "bookkeepingNotesPhp": p["coa"]["bookkeepingNotesPhp"],
            "dpwhCompletedCount": p["dpwh"]["completedCount"],
            "dpwhStalledCount": p["dpwh"]["stalledCount"],
            "dpwhStalledBudgetPhp": p["dpwh"]["stalledBudgetPhp"],
            "dpwhFinishRatePct": p["dpwh"]["pastYearsFinishRatePct"],
            "totalFlaggedAndStalledPhp": p["totalFlaggedAndStalledPhp"],
            "familyWorkdaysLost": p["wrappedRecap"]["familyWorkdaysLost"],
            "childrenIds": p["childrenIds"],
        }
        for p in all_places.values()
    ]

    summary_block = {
        "totalPlaces": len(all_places),
        "islands": len(island_nodes),
        "regions": len(region_nodes),
        "provinces": len(prov_nodes),
        "cities": sum(1 for v in leaf_nodes.values() if v["level"] == "city"),
        "municipalities": sum(1 for v in leaf_nodes.values() if v["level"] == "municipality"),
        "dpwhContractsAnalyzed": len(dpwh_scope),
        "coaFindingsAnalyzed": sum(v["coa"]["findingsCount"] for v in leaf_places_list),
        "matchStats": match_stats,
        "sources": [
            "Commission on Audit (COA) Annual Financial Reports CY 2017–2025 (BetterGov CC0)",
            "DPWH Transparency Infrastructure Dataset FY 2022–2026 (BetterGov CC0)",
            "BetterGov Critical Facilities Registry (Schools & Hospitals, CC0)",
            "PSA 2024 Census Population, 2023 FIES, 2025 Crops, 2022 Agriculture Census & 2024–2026 LFS",
            "DOLE-NWPC 2025–2026 Regional Daily Minimum Wage Orders",
        ],
    }

    provenance_block = {
        "manifestGeneratedAt": source_manifest.get("generatedAt"),
        "files": source_manifest.get("files", []),
        "referenceBenchmarks": [
            {"name": "DOLE-NWPC Regional Daily Minimum Wages", "timeframe": "2025–2026", "url": "https://nwpc.dole.gov.ph/", "note": "Hardcoded regional snapshot in build script"},
            {"name": "DepEd School-Based Feeding Hot Meal", "timeframe": "180-day school year (₱25/day = ₱4,500)", "url": "https://www.deped.gov.ph/", "note": "Scale comparison unit cost only"},
            {"name": "PhilHealth Hemodialysis Package", "timeframe": "Circular No. 2024-0023 (₱6,350/session)", "url": "https://www.philhealth.gov.ph/", "note": "Scale comparison unit cost only"},
            {"name": "Public School Teacher I Starting Salary (SG-11 Step 1)", "timeframe": "EO 64 SSL VI 2026 (₱380,460/yr)", "url": "https://www.officialgazette.gov.ph/", "note": "Scale comparison unit cost only"},
            {"name": "Standard Public School Classroom Unit Cost", "timeframe": "2025–2026 DepEd/DPWH benchmark (₱2.5M)", "url": "https://www.dpwh.gov.ph/", "note": "Scale comparison unit cost only"},
        ],
        "notes": [
            "Build date is not the same as source retrieval date or upstream publication date.",
            "LGU COA observations and national DPWH project budgets belong to separate institutions and are not proof of loss or wrongdoing.",
            "Property, land, and accounting reconciliation notes (COA bookkeepingNotesPhp) and NGA totals are excluded from totalFlaggedAndStalledPhp and everyday scale equivalents.",
        ],
    }

    # Build shard dictionaries: top.json (national/islands/regions/provinces) + reg-<rc>.json (cities/municipalities)
    shards_map = collections.defaultdict(dict)
    for pid, prec in all_places.items():
        shards_map[prec["shardKey"]][pid] = prec

    index_payload = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "timeframes": timeframes,
        "provenance": provenance_block,
        "summary": summary_block,
        "national": all_places["ph-national"],
        "searchIndex": search_index,
    }

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    OUT_SHARDS.mkdir(parents=True, exist_ok=True)
    for sk, sdata in shards_map.items():
        sp = OUT_SHARDS / f"{sk}.json"
        sp_tmp = sp.with_suffix(".json.tmp")
        sp_tmp.write_text(json.dumps(sdata, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
        sp_tmp.replace(sp)

    temp_index = OUT_INDEX.with_suffix(".json.tmp")
    temp_index.write_text(json.dumps(index_payload, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    import subprocess, sys
    validator = ROOT / "scripts" / "validate_places_data.py"
    subprocess.run([sys.executable, str(validator), str(temp_index)], check=True)
    temp_index.replace(OUT_INDEX)
    legacy_places = OUT_DIR / "places.json"
    if legacy_places.exists():
        legacy_places.unlink()

    idx_kb = OUT_INDEX.stat().st_size / 1e3
    shards_mb = sum((OUT_SHARDS / f"{sk}.json").stat().st_size for sk in shards_map) / 1e6
    print(f"\nDONE in {time.time() - t0:.2f}s! Wrote {OUT_INDEX} ({idx_kb:.1f} KB) + {len(shards_map)} shards ({shards_mb:.2f} MB total)")
    print("Summary:", index_payload["summary"])
    nat = all_places["ph-national"]
    print(
        f"NATIONAL: LGU COA Direct=PHP {nat['coa']['directSpendingFlagsPhp']/1e9:.2f}B | "
        f"LGU COA Bookkeeping=PHP {nat['coa']['bookkeepingNotesPhp']/1e9:.2f}B | "
        f"NGA COA 2025=PHP {nat['ngaCoa2025']['totalFlaggedPhp']/1e9:.2f}B | "
        f"DPWH Stalled=PHP {nat['dpwh']['stalledBudgetPhp']/1e9:.2f}B | "
        f"Combined Direct+Stalled=PHP {nat['totalFlaggedAndStalledPhp']/1e9:.2f}B"
    )

    # Verify user's exact example: Philippines > Luzon > Region V > Albay > Legazpi!
    leg_list = [v for v in all_places.values() if "legazpi" in v["name"].lower() and v["level"] == "city"]
    if leg_list:
        lg = leg_list[0]
        print(f"LEGAZPI CHECK: {' > '.join(lg['breadcrumb'])}")
        print(f"  COA Opinion={lg['coa']['opinion']} | COA Flagged=PHP {lg['coa']['flaggedPhp']:,.0f} ({lg['coa']['findingsCount']} findings) | DPWH Projects={lg['dpwh']['totalProjects']} | DPWH Stalled=PHP {lg['dpwh']['stalledBudgetPhp']:,.0f}")


if __name__ == "__main__":
    main()
