import httpx
import pytest
from fastapi import HTTPException

from lv_backend.presentation import hips_proxy as proxy


@pytest.fixture(autouse=True)
def clean_cache():
    proxy.cache.clear()
    proxy.cache_bytes = 0
    yield
    proxy.cache.clear()
    proxy.cache_bytes = 0


def mock_upstream(monkeypatch, handler):
    client = httpx.Client(transport=httpx.MockTransport(handler))
    monkeypatch.setattr(proxy, "client", client)
    return client


def test_cache_and_headers(monkeypatch):
    calls = []

    def handler(request):
        calls.append(request.url)
        return httpx.Response(200, content=b"tile", headers={"content-type": "image/png"})

    with mock_upstream(monkeypatch, handler):
        first = proxy.hips("desi", "Norder3/Dir0/Npix1.png")
        second = proxy.hips("desi", "Norder3/Dir0/Npix1.png")
        assert first.headers["x-hips-cache"] == "MISS"
        assert second.headers["x-hips-cache"] == "HIT"
        assert second.headers["x-content-type-options"] == "nosniff"
        assert len(calls) == 1


@pytest.mark.parametrize("media", ["text/html", "application/xhtml+xml", "image/svg+xml", "text/javascript"])
def test_reject_active_media(monkeypatch, media):
    with mock_upstream(monkeypatch, lambda request: httpx.Response(200, headers={"content-type": media})):
        with pytest.raises(HTTPException) as error:
            proxy.hips("desi", "properties")
        assert error.value.status_code == 502
        assert not proxy.cache


def test_block_redirect(monkeypatch):
    with mock_upstream(monkeypatch, lambda request: httpx.Response(302, headers={"location": "http://127.0.0.1/"})):
        with pytest.raises(HTTPException) as error:
            proxy.hips("desi", "properties")
        assert error.value.status_code == 502


@pytest.mark.parametrize("survey,suffix", [("unknown", "properties"), ("desi", "../properties")])
def test_invalid_resource(survey, suffix):
    with pytest.raises(HTTPException) as error:
        proxy.hips(survey, suffix)
    assert error.value.status_code == 404


def test_size_limit(monkeypatch):
    monkeypatch.setattr(proxy, "MAX_BODY", 2)
    with mock_upstream(monkeypatch, lambda request: httpx.Response(200, content=b"123")):
        with pytest.raises(HTTPException) as error:
            proxy.hips("desi", "properties")
        assert error.value.status_code == 502


def test_entry_limit(monkeypatch):
    monkeypatch.setattr(proxy, "MAX_ENTRIES", 1)
    with mock_upstream(monkeypatch, lambda request: httpx.Response(200, content=b"123")):
        proxy.hips("desi", "properties")
        proxy.hips("dss2", "properties")
        assert len(proxy.cache) == 1
        assert proxy.cache_bytes == 3
