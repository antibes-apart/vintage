"""Authenticated local catalogue page targets only; OCR is never proof or auto-approved."""
from io import BytesIO
from pathlib import Path
import re,subprocess
from bridge import sha,HEX

def intake(root, manifest, allow_ocr=False, run=subprocess.run):
    root=root.resolve(strict=True)
    records=[]
    seen=set()
    if not isinstance(manifest,list) or len(manifest)>30:raise ValueError("invalid bounded catalogue manifest")
    for x in manifest:
        if not isinstance(x,dict) or set(x)!={"id","relativePath","sha256","pageNumber","scope","ocrAuthorized","locator","kind"}:raise ValueError("malformed catalogue entry")
        id=x["id"]
        if not re.fullmatch(r"[a-z0-9-]+",id) or id in seen:raise ValueError("invalid catalogue ID")
        seen.add(id)
        r=x["relativePath"]; relative=Path(r)
        if relative.is_absolute() or "\\" in r or ".." in relative.parts or not HEX.fullmatch(x["sha256"]):
            raise ValueError("invalid catalogue path")
        if x["kind"] not in {"catalogue","price-sheet","period-advertisement"} or not isinstance(x["locator"],str) or not x["locator"].strip() or not isinstance(x["ocrAuthorized"],bool) or not isinstance(x["pageNumber"],int) or isinstance(x["pageNumber"],bool) or not 1<=x["pageNumber"]<=500:
            raise ValueError("invalid catalogue provenance")
        if x["scope"]!="private-only":raise ValueError("invalid scope")
        target=root/relative
        try:path=target.resolve(strict=True)
        except FileNotFoundError:
            records.append({"id":id,"status":"missing-source","kind":x["kind"],"pageNumber":x["pageNumber"]});continue
        if not path.is_relative_to(root) or path!=target or not path.is_file() or path.suffix.lower() not in {".pdf",".png",".jpg",".webp"} or path.stat().st_size>30_000_000:raise ValueError("unsafe catalogue artifact")
        data=path.read_bytes()
        if sha(data)!=x["sha256"]:raise ValueError("catalogue digest mismatch")
        rec={k:x[k] for k in ("id","kind","pageNumber","locator","sha256")}
        if not allow_ocr or x["ocrAuthorized"] is not True:
            records.append({**rec,"status":"verified-local-bytes-only"});continue
        if path.suffix.lower()==".pdf":
            n=str(x["pageNumber"]); cmd=["pdftotext","-f",n,"-l",n,"-","-"]; payload=data
        else:
            if x["pageNumber"]!=1:raise ValueError("image artifact has only one page")
            from PIL import Image
            with Image.open(BytesIO(data)) as im:
                if im.width*im.height>16_000_000:raise ValueError("catalogue image too large")
                out=BytesIO();im.convert("L").save(out,format="PNG");payload=out.getvalue()
            cmd=["tesseract","stdin","stdout","-l","eng","--psm","11"]
        result=run(cmd,input=payload,capture_output=True,check=True,timeout=12)
        # Persist only nonsemantic extraction health. Source bytes and OCR text do not leave this process.
        records.append({**rec,"status":"ocr-lead-not-reviewed","textPresent":bool(result.stdout.strip())})
    return records
