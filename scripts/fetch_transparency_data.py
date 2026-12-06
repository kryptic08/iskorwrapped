#!/usr/bin/env python3
"""Download CC0 public-domain BetterGov COA Audits + DPWH Transparency parquet datasets and inspect schemas."""
import os
import hashlib
import json
import sys
import time
import urllib.request
from pathlib import Path
import pandas as pd

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(errors="replace")

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "transparency"
CACHE.mkdir(parents=True, exist_ok=True)
HEADERS = {"User-Agent": "CoWrapped/1.0 (civic-transparency)"}

FILES = [
    ("lgus_enriched.parquet", "https://huggingface.co/datasets/bettergovph/coa-audits/resolve/main/data/lgus_enriched.parquet"),
    ("lgu_audit_opinions.parquet", "https://huggingface.co/datasets/bettergovph/coa-audits/resolve/main/data/lgu_audit_opinions.parquet"),
    ("lgu_audit_findings.parquet", "https://huggingface.co/datasets/bettergovph/coa-audits/resolve/main/data/lgu_audit_findings.parquet"),
    ("lgu_financial_profiles.parquet", "https://huggingface.co/datasets/bettergovph/coa-audits/resolve/main/data/lgu_financial_profiles.parquet"),
    ("nga_audit_findings.parquet", "https://huggingface.co/datasets/bettergovph/coa-audits/resolve/main/data/nga_audit_findings.parquet"),
    ("nga_audit_opinions.parquet", "https://huggingface.co/datasets/bettergovph/coa-audits/resolve/main/data/nga_audit_opinions.parquet"),
    ("dpwh_transparency_data.parquet", "https://huggingface.co/datasets/bettergovph/dpwh-transparency-data/resolve/main/dpwh_transparency_data.parquet"),
]

for fname, url in FILES:
    dest = CACHE / fname
    if not dest.exists():
        t0 = time.time()
        print(f"Downloading {fname}...")
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=90) as r, dest.open("wb") as f:
            while True:
                chunk = r.read(1024 * 256)
                if not chunk:
                    break
                f.write(chunk)
        print(f"  Saved {fname} ({dest.stat().st_size / 1e6:.2f} MB) in {time.time() - t0:.1f}s")
    else:
        print(f"Cached {fname} ({dest.stat().st_size / 1e6:.2f} MB)")

# Keep a source manifest beside the cached files so each published snapshot can
# identify the exact input bytes used to build it.
manifest = {"generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "files": []}
for fname, url in FILES:
    path = CACHE / fname
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    try:
        rows = int(len(pd.read_parquet(path)))
    except Exception:
        rows = None
    view_url = url.replace("/resolve/main/", "/blob/main/")
    manifest["files"].append({
        "file": fname,
        "url": view_url,
        "retrievedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(path.stat().st_mtime)),
        "sha256": digest,
        "bytes": path.stat().st_size,
        "rows": rows,
        "retrievalNote": "File modification time is used for cached files; rerun fetch to record a fresh retrieval.",
    })
fac_path = CACHE / "critical_facilities.json"
if fac_path.exists():
    try:
        fac_rows = int(len(json.loads(fac_path.read_text(encoding="utf-8"))))
    except Exception:
        fac_rows = None
    manifest["files"].append({
        "file": "critical_facilities.json",
        "url": "https://huggingface.co/datasets/bettergovph/critical-facilities",
        "retrievedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(fac_path.stat().st_mtime)),
        "sha256": hashlib.sha256(fac_path.read_bytes()).hexdigest(),
        "bytes": fac_path.stat().st_size,
        "rows": fac_rows,
        "retrievalNote": "File modification time is used for cached files; rerun fetch to record a fresh retrieval.",
    })
(CACHE / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

print("\n=== SCHEMA & SAMPLE AUDIT ===")
for fname, _ in FILES:
    df = pd.read_parquet(CACHE / fname)
    print(f"\n--- {fname}: {len(df):,} rows x {len(df.columns)} cols ---")
    print("Cols:", list(df.columns))
    print(df.head(2).to_dict(orient="records"))
