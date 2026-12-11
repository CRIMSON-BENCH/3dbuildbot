# 3DBuildBot slicer plugin

A post-processing script for **PrusaSlicer / SuperSlicer / OrcaSlicer** (and Cura via its script
plugin) that turns the sliced model into an instant 3DBuildBot quote — "can't print it yourself? get
it made" — without leaving your slicer.

## How it works
After slicing, the script reads the estimated filament/volume + bounding box from the G-code header
and calls the 3DBuildBot REST API (`POST /api/v1/quotes`), then prints the quote and a one-click
order URL to the slicer console.

## Install (PrusaSlicer / SuperSlicer / OrcaSlicer)
1. Print Settings → **Output options** → **Post-processing scripts**.
2. Add: `python3 /path/to/postprocess_quote.py;` (set `BUILDBOT_API_KEY` in your environment).
3. Slice — the quote prints to the G-code preview / console.

## Files
- `postprocess_quote.py` — the post-processing script. Reads G-code metadata, calls the API, appends
  the quote as G-code comments and prints an order link.

Create an API key in your [dashboard](https://www.3dbuildbot.com/dashboard/api-keys).
