from __future__ import annotations

import csv
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from urllib import request


class SourceError(RuntimeError):
    pass


@dataclass
class SourceConfig:
    name: str
    kind: str
    source_tier: str
    country: str
    region: str
    property_type_default: str = "apartment"
    currency_default: str = "USD"
    path: str | None = None
    url: str | None = None
    auth_header: str | None = None
    auth_token: str | None = None
    data_path: str | None = None


def _traverse_data_path(payload: Any, data_path: str | None) -> list[dict[str, Any]]:
    if data_path is None:
        if isinstance(payload, list):
            return payload
        raise SourceError("Expected top-level list when data_path is not set")

    node = payload
    for chunk in data_path.split("."):
        if not isinstance(node, dict) or chunk not in node:
            raise SourceError(f"data_path '{data_path}' not found in payload")
        node = node[chunk]

    if not isinstance(node, list):
        raise SourceError(f"data_path '{data_path}' did not resolve to a list")
    return node


def fetch_csv_source(cfg: SourceConfig) -> list[dict[str, Any]]:
    if not cfg.path:
        raise SourceError(f"CSV source '{cfg.name}' missing path")

    path = Path(cfg.path)
    if not path.exists():
        raise SourceError(f"CSV source file not found: {path}")

    with path.open("r", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))

    return rows


def fetch_licensed_api_source(cfg: SourceConfig) -> list[dict[str, Any]]:
    if not cfg.url:
        raise SourceError(f"Licensed API source '{cfg.name}' missing url")

    req = request.Request(cfg.url)
    if cfg.auth_header and cfg.auth_token:
        req.add_header(cfg.auth_header, cfg.auth_token)

    with request.urlopen(req, timeout=20) as resp:
        raw = resp.read().decode("utf-8")

    payload = json.loads(raw)
    return _traverse_data_path(payload, cfg.data_path)


def fetch_source_rows(cfg: SourceConfig) -> list[dict[str, Any]]:
    if cfg.kind == "open_csv":
        return fetch_csv_source(cfg)
    if cfg.kind == "licensed_api":
        return fetch_licensed_api_source(cfg)
    raise SourceError(f"Unsupported source kind: {cfg.kind}")
