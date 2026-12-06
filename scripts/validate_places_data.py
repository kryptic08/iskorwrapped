#!/usr/bin/env python3
"""Validate the published sharded place dataset (index.json + shards/*.json) and write a QA report."""
import json
import math
import sys
from collections import Counter
from pathlib import Path

FORBIDDEN_PHRASES = (
    "AVOID STRICTER CHECKS",
    "Cash Taken Without Receipts",
    "Spending Ordered Refunded",
    "CASH IN THE BANK WHILE PROJECTS NEVER START",
)


def main() -> int:
    index_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "public/data/index.json"
    data_dir = index_path.parent
    shards_dir = data_dir / "shards"
    index_data = json.loads(index_path.read_text(encoding="utf-8"))

    errors, warnings = [], []
    search_index = index_data.get("searchIndex", [])
    if not isinstance(search_index, list) or not search_index:
        errors.append("searchIndex must be a non-empty array")

    shard_keys = sorted({item.get("shardKey") for item in search_index if item.get("shardKey")})
    places = {}
    total_shard_bytes = 0
    for sk in shard_keys:
        sp = shards_dir / f"{sk}.json"
        if not sp.exists():
            errors.append(f"missing shard file {sp.name}")
            continue
        total_shard_bytes += sp.stat().st_size
        shard_obj = json.loads(sp.read_text(encoding="utf-8"))
        if not isinstance(shard_obj, dict):
            errors.append(f"shard {sp.name} is not an object")
            continue
        places.update(shard_obj)

    if not places:
        errors.append("reconstructed places map is empty")

    summary = index_data.get("summary", {})
    if summary.get("totalPlaces") != len(places) or len(search_index) != len(places):
        errors.append(
            f"count mismatch: summary.totalPlaces={summary.get('totalPlaces')}, "
            f"places={len(places)}, searchIndex={len(search_index)}"
        )

    if not index_data.get("timeframes"):
        errors.append("timeframes object is missing")
    if not summary.get("matchStats"):
        errors.append("summary.matchStats is missing")
    if not index_data.get("generatedAt"):
        errors.append("generatedAt is missing")

    prov_files = index_data.get("provenance", {}).get("files", [])
    prov_names = {f.get("file") for f in prov_files}
    if not prov_files:
        errors.append("provenance.files is empty")
    if "psa_openstat.json" not in prov_names:
        warnings.append("psa_openstat.json missing from provenance.files")
    if "critical_facilities.json" not in prov_names:
        warnings.append("critical_facilities.json missing from provenance.files")

    opinion_counts = Counter()
    bad_numbers = []
    missing_parents = []
    year_mismatches = []
    bad_categories = []
    not_audited_clean = []
    forbidden_hits = []

    for place_id, place in places.items():
        if not all(k in place for k in ("id", "name", "level", "coa", "dpwh", "childrenIds")):
            errors.append(f"{place_id}: missing required place fields")
            continue

        coa = place.get("coa", {})
        dpwh = place.get("dpwh", {})
        opinion = coa.get("opinion", "")
        opinion_counts[opinion] += 1
        is_leaf = place["level"] in ("city", "municipality")

        if not is_leaf and opinion != "Aggregate":
            errors.append(f"{place_id}: non-leaf place has opinion={opinion!r}, expected 'Aggregate'")
        if place.get("parentId") and place["parentId"] not in places:
            missing_parents.append(place_id)
        if not isinstance(place.get("childrenIds"), list):
            errors.append(f"{place_id}: childrenIds is not an array")
        for child in place.get("childrenIds", []):
            if child not in places:
                errors.append(f"{place_id}: missing child reference {child}")

        for field in ("pop2024", "totalFlaggedAndStalledPhp"):
            value = place.get(field)
            if not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0:
                bad_numbers.append(f"{place_id}.{field}")
        for section in ("coa", "dpwh"):
            for field, value in place.get(section, {}).items():
                if isinstance(value, (int, float)) and not math.isfinite(value):
                    bad_numbers.append(f"{place_id}.{section}.{field}")

        # Strict year alignment check on leaf LGUs
        if is_leaf:
            op_yr = coa.get("latestYear")
            for fitem in coa.get("topFindings", []):
                if fitem.get("year") != op_yr:
                    year_mismatches.append((place_id, op_yr, fitem.get("year")))
                cat = str(fitem.get("category") or "").strip().lower()
                if not cat or cat in ("nan", "none", "null"):
                    bad_categories.append(f"{place_id}:coa:{cat}")

        if opinion == "Not Audited" and place.get("wrappedRecap", {}).get("personaTitle") in ("Clean Record", "Clean Audit Standing"):
            not_audited_clean.append(place_id)

        if place.get("ngaCoa2025"):
            for nf in place["ngaCoa2025"].get("topFindings", []):
                ncat = str(nf.get("category") or "").strip().lower()
                if not ncat or ncat in ("nan", "none", "null"):
                    bad_categories.append(f"{place_id}:nga:{ncat}")

        serialized = json.dumps(place, ensure_ascii=False)
        for phrase in FORBIDDEN_PHRASES:
            if phrase in serialized:
                forbidden_hits.append((place_id, phrase))

    if missing_parents:
        errors.append(f"{len(missing_parents)} places reference missing parents")
    if bad_numbers:
        errors.append(f"{len(bad_numbers)} invalid numeric values; examples: {bad_numbers[:10]}")
    if year_mismatches:
        errors.append(f"{len(year_mismatches)} leaf COA finding year mismatches; examples: {year_mismatches[:5]}")
    if bad_categories:
        errors.append(f"{len(bad_categories)} null/nan finding categories; examples: {bad_categories[:5]}")
    if not_audited_clean:
        errors.append(f"{len(not_audited_clean)} 'Not Audited' places given clean persona; examples: {not_audited_clean[:5]}")
    if forbidden_hits:
        errors.append(f"{len(forbidden_hits)} forbidden intent-imputing phrases found; examples: {forbidden_hits[:5]}")
    if any("% Audited w/ Exceptions" in str(x) for x in opinion_counts):
        errors.append("Aggregate audit summary is presented in the official opinion field")

    report = {
        "generatedAt": index_data.get("generatedAt"),
        "passed": not errors,
        "placeCount": len(places),
        "shardCount": len(shard_keys),
        "indexBytes": index_path.stat().st_size,
        "totalShardBytes": total_shard_bytes,
        "opinionLabels": dict(opinion_counts),
        "sourceFileCount": len(prov_files),
        "errors": errors,
        "warnings": warnings,
    }
    report_path = data_dir / "qa_report.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
