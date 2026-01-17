#!/usr/bin/env python3
"""Download tweets for a handle into a CSV using snscrape."""

import argparse
import csv
import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Optional


def download_tweets(
    handle: str, output: Path, snscrape_path: Optional[str] = None
) -> None:
    snscrape_exec = snscrape_path or shutil.which("snscrape")
    if not snscrape_exec:
        raise FileNotFoundError(
            "Could not find the 'snscrape' executable on PATH. "
            "If you installed it with --user, add ~/Library/Python/3.9/bin to PATH "
            "or pass --snscrape-path explicitly."
        )

    cmd = [
        snscrape_exec,
        "--jsonl",
        "twitter-user",
        handle,
    ]

    output.parent.mkdir(parents=True, exist_ok=True)

    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1,
    )

    assert proc.stdout is not None
    assert proc.stderr is not None

    with output.open("w", newline="", encoding="utf-8") as csv_file:
        writer = csv.writer(csv_file)
        writer.writerow(["created_at", "text", "tweet_url"])

        for line in proc.stdout:
            if not line.strip():
                continue
            data = json.loads(line)
            writer.writerow(
                [
                    data.get("date", ""),
                    data.get("content", "").replace("\n", " "),
                    f"https://twitter.com/{handle}/status/{data['id']}",
                ]
            )

    stderr_output = proc.stderr.read()
    return_code = proc.wait()
    if return_code != 0:
        raise RuntimeError(
            f"snscrape exited with status {return_code}.\n{stderr_output.strip()}"
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Dump all tweets from a handle into a CSV file."
    )
    parser.add_argument("handle", help="Twitter handle, e.g. 0xWickNM")
    parser.add_argument(
        "-o",
        "--output",
        help="Output CSV path (defaults to <handle>_tweets.csv)",
    )
    parser.add_argument(
        "--snscrape-path",
        help="Path to the snscrape executable if it is not on PATH",
    )

    args = parser.parse_args()
    output_path = Path(args.output) if args.output else Path(f"{args.handle}_tweets.csv")

    try:
        download_tweets(args.handle, output_path, args.snscrape_path)
    except FileNotFoundError as exc:
        print(
            "Could not run snscrape. Make sure the package is installed and accessible.",
            file=sys.stderr,
        )
        raise exc
    print(f"Saved tweets to {output_path.resolve()}")
