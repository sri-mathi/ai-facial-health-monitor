"""
Download accessible open research datasets via official APIs and document
manual download steps where authentication/EULA is required.
"""

from __future__ import annotations

import hashlib
import json
import shutil
import tarfile
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATASETS_DIR = ROOT / "datasets"
LEGACY_GLUCOSE_DIR = ROOT.parent / "ml-research" / "datasets" / "glucose" / "aqueous_nir"

DATAVERSE_FILES_API = (
    "https://dataverse.no/api/datasets/:persistentId/versions/:latest/files"
    "?persistentId=doi:10.18710/NSHFAK"
)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def extract_archive_if_needed(path: Path, dest_dir: Path) -> None:
    if path.suffix.lower() == ".zip":
        with zipfile.ZipFile(path, "r") as zf:
            zf.extractall(dest_dir)
    elif path.suffix.lower() in {".tar", ".gz", ".tgz"} or ".tar." in path.name.lower():
        with tarfile.open(path, "r:*") as tf:
            tf.extractall(dest_dir)


def download_aqueous_nir_glucose() -> dict[str, object]:
    target_dir = DATASETS_DIR / "glucose" / "aqueous_nir"
    target_dir.mkdir(parents=True, exist_ok=True)
    downloaded: list[dict[str, object]] = []

    try:
        raw = urllib.request.urlopen(DATAVERSE_FILES_API, timeout=20).read().decode()
        meta = json.loads(raw)
        files = meta.get("data", [])
    except Exception as exc:
        files = []
        api_error = str(exc)
    else:
        api_error = None

    for item in files:
        df = item.get("dataFile", {})
        fid = df.get("id")
        fname = df.get("filename")
        if not fid or not fname:
            continue
        dest = target_dir / fname
        legacy_src = LEGACY_GLUCOSE_DIR / fname
        if not dest.exists():
            if legacy_src.exists() and legacy_src.stat().st_size > 0:
                shutil.copy2(legacy_src, dest)
            else:
                url = f"https://dataverse.no/api/access/datafile/{fid}"
                urllib.request.urlretrieve(url, dest)
        downloaded.append(
            {
                "filename": fname,
                "size_bytes": dest.stat().st_size,
                "sha256": sha256_file(dest),
            }
        )

    return {
        "dataset": "Aqueous Glucose NIR Spectroscopy",
        "doi": "https://doi.org/10.18710/NSHFAK",
        "license": "DataverseNO CC0 / Terms",
        "status": "downloaded" if downloaded else "unavailable",
        "api_error": api_error,
        "files": downloaded,
    }


def prepare_hr_manual_instructions() -> list[dict[str, object]]:
    ubfc_dir = DATASETS_DIR / "hr" / "UBFC-rPPG"
    pure_dir = DATASETS_DIR / "hr" / "PURE"
    ubfc_dir.mkdir(parents=True, exist_ok=True)
    pure_dir.mkdir(parents=True, exist_ok=True)

    ubfc_readme = ubfc_dir / "README_DOWNLOAD.md"
    if not ubfc_readme.exists():
        ubfc_readme.write_text(
            "# UBFC-rPPG Dataset\n\n"
            "- Official page: https://sites.google.com/view/ybenezeth/ubfcrppg\n"
            "- Official Google Drive folder: https://drive.google.com/drive/folders/1o0XU4gTIo46YfwaWjIgbtCncc-oF44Xk\n"
            "- Download Dataset_2 (`subject1/`..`subject49/` with `vid.avi` and `ground_truth.txt`) into this directory.\n"
        )

    pure_readme = pure_dir / "README_DOWNLOAD.md"
    if not pure_readme.exists():
        pure_readme.write_text(
            "# PURE (Pulse Rate Detection Dataset)\n\n"
            "- Official page: https://www.tu-ilmenau.de/en/university/departments/department-of-computer-science-and-automation/profile/institutes-and-groups/institute-of-computer-and-systems-engineering/group-for-neuroinformatics-and-cognitive-robotics/data-sets-code/pulse-rate-detection-dataset-pure\n"
            "- Requires following TU Ilmenau academic access/request instructions.\n"
            "- Place extracted subject folders (`01-01/`..`10-06/` with PNG frames and JSON ground truth) into this directory.\n"
        )

    ubfc_videos = list(ubfc_dir.glob("**/vid.avi"))
    pure_jsons = list(pure_dir.glob("**/*.json"))

    return [
        {
            "dataset": "UBFC-rPPG",
            "source": "https://sites.google.com/view/ybenezeth/ubfcrppg",
            "license": "Academic research use",
            "local_recordings": len(ubfc_videos),
            "status": "ready" if ubfc_videos else "manual_download_required",
        },
        {
            "dataset": "PURE",
            "source": "https://www.tu-ilmenau.de/.../pulse-rate-detection-dataset-pure",
            "license": "TU Ilmenau academic request",
            "local_recordings": len(pure_jsons),
            "status": "ready" if pure_jsons else "manual_access_required",
        },
    ]


def main() -> None:
    glucose_meta = download_aqueous_nir_glucose()
    hr_meta = prepare_hr_manual_instructions()

    manifest = {
        "datasets": [*hr_meta, glucose_meta],
    }
    out = DATASETS_DIR / "dataset_metadata.json"
    out.write_text(json.dumps(manifest, indent=2))
    print(f"Saved dataset manifest to {out}")


if __name__ == "__main__":
    main()

