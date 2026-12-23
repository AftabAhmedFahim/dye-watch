"""STUB. Makes data/river_colour.json from Sentinel-2 images.

The steps are in ARCHITECTURE.md section 7. This stub writes nothing, so it
can't replace the first-run file with bad data.
"""

import argparse
import sys


def main() -> int:
    parser = argparse.ArgumentParser(description="Measure the river's colour.")
    parser.add_argument("--out", required=True, help="path of the JSON file to write")
    args = parser.parse_args()
    print(f"Not built yet. {args.out} was not changed.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
