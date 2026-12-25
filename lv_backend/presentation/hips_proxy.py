import hashlib
import re
import threading
import time
from collections import OrderedDict
from urllib.parse import urljoin, urlsplit

import httpx
from fastapi import APIRouter, HTTPException, Response

from lv_backend.presentation.hips_roots import HIPS_ROOTS

router = APIRouter(prefix="/api/v1")
MAX_BODY = 16 * 1024 * 1024
MAX_CACHE = 512 * 1024 * 1024
TTL = 86400
MAX_ENTRIES = 16384
MEDIA_TYPES = {
    "text/plain",
    "application/octet-stream",
    "application/fits",
    "image/fits",
    "image/jpeg",
    "image/png",
    "image/webp",
}

SAFE = re.compile(
    r"(?:properties|Moc\.fits|Norder[0-9]+/(?:Allsky\.(?:jpg|png|fits|webp)"
    r"|Dir[0-9]+/Npix[0-9]+\.(?:jpg|jpeg|png|fits|webp)))"
)
HOSTS = {urlsplit(url).hostname for url in HIPS_ROOTS.values()}
cache = OrderedDict()
cache_bytes = 0
lock = threading.Lock()
stripes = [threading.Lock() for _ in range(64)]


client = httpx.Client(
    timeout=httpx.Timeout(30.0),
    limits=httpx.Limits(max_connections=32, max_keepalive_connections=16, keepalive_expiry=30.0),
    headers={"User-Agent": "LV-LEDA-HiPS/1.0"},
    follow_redirects=False,
)


def download(url):
    for _ in range(6):
        target = urlsplit(url)
        if (
            target.scheme != "https"
            or target.hostname not in HOSTS
            or target.username
            or target.password
            or target.port not in (None, 443)
        ):
            raise HTTPException(502, "Blocked HiPS redirect")
        with client.stream("GET", url) as upstream:
            if upstream.status_code in (301, 302, 303, 307, 308):
                location = upstream.headers.get("location")
                if not location:
                    raise HTTPException(502, "Invalid HiPS redirect")
                url = urljoin(url, location)
                continue
            if upstream.status_code != 200:
                raise HTTPException(404 if upstream.status_code == 404 else 502, "HiPS upstream error")
            media = upstream.headers.get("content-type", "application/octet-stream").split(";", 1)[0].strip().lower()
            if media not in MEDIA_TYPES:
                raise HTTPException(502, "Invalid HiPS response")
            body = bytearray()
            for chunk in upstream.iter_bytes(chunk_size=65536):
                if len(body) + len(chunk) > MAX_BODY:
                    raise HTTPException(502, "HiPS response too large")
                body.extend(chunk)
            return bytes(body), media
    raise HTTPException(502, "Too many HiPS redirects")


def fetch(url):
    global cache_bytes
    stripe = stripes[int(hashlib.sha256(url.encode()).hexdigest(), 16) % len(stripes)]
    with stripe:
        with lock:
            entry = cache.pop(url, None)
            if entry:
                if time.monotonic() - entry[0] < TTL:
                    cache[url] = entry
                    return entry[1], entry[2], "HIT"
                cache_bytes -= len(entry[1])
        try:
            body, media = download(url)
        except (httpx.HTTPError, OSError, ValueError) as exc:
            raise HTTPException(502, "HiPS upstream unavailable") from exc
        if len(body) > MAX_BODY or media not in MEDIA_TYPES:
            raise HTTPException(502, "Invalid HiPS response")
        with lock:
            cache[url] = (time.monotonic(), body, media)
            cache_bytes += len(body)
            while cache_bytes > MAX_CACHE or len(cache) > MAX_ENTRIES:
                _, old = cache.popitem(last=False)
                cache_bytes -= len(old[1])
        return body, media, "MISS"


@router.get("/hips/{survey}/{suffix:path}")
def hips(survey: str, suffix: str):
    root = HIPS_ROOTS.get(survey)
    if root is None or SAFE.fullmatch(suffix) is None:
        raise HTTPException(404, "Unknown HiPS resource")
    body, media, state = fetch(root + "/" + suffix)
    return Response(
        body,
        media_type=media,
        headers={
            "Cache-Control": "public, max-age=3600",
            "X-HiPS-Cache": state,
            "X-Content-Type-Options": "nosniff",
        },
    )
