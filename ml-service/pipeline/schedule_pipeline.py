from __future__ import annotations

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path

from .run_pipeline import run


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def main() -> None:
    parser = argparse.ArgumentParser(description="Run listing pipeline on a schedule")
    parser.add_argument("--config", required=True, help="Path to JSON config file")
    parser.add_argument("--out", default="pipeline/output", help="Output directory")
    parser.add_argument("--interval-minutes", type=float, default=360.0, help="Run interval in minutes (default: 360 = 6h)")
    parser.add_argument("--load-db", action="store_true", help="Load deduped output into Postgres on each cycle")
    parser.add_argument("--database-url", help="Database URL override when --load-db is enabled")
    parser.add_argument("--run-once", action="store_true", help="Execute one cycle and exit")
    parser.add_argument("--max-runs", type=int, default=0, help="Stop after N runs (0 = no limit)")
    args = parser.parse_args()

    config_path = Path(args.config).resolve()
    out_dir = Path(args.out).resolve()
    interval_seconds = max(args.interval_minutes, 0.1) * 60.0

    run_count = 0
    while True:
        run_count += 1
        started_at = _utc_now()

        try:
            _, summary = run(
                config_path=config_path,
                out_dir=out_dir,
                load_db=args.load_db,
                database_url=args.database_url,
            )
            status = "ok"
            error = None
        except Exception as exc:  # noqa: BLE001
            summary = {}
            status = "error"
            error = str(exc)

        print(
            json.dumps(
                {
                    "status": status,
                    "run": run_count,
                    "started_at": started_at,
                    "finished_at": _utc_now(),
                    "summary": summary,
                    "error": error,
                },
                ensure_ascii=True,
            )
        )

        if args.run_once:
            break
        if args.max_runs > 0 and run_count >= args.max_runs:
            break

        time.sleep(interval_seconds)


if __name__ == "__main__":
    main()
