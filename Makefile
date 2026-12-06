SHELL := /bin/bash -o pipefail
.DELETE_ON_ERROR:

MAPS_CSV := maps.csv
# The partners' xlsx is not in the repo: pass it with XLSX=path/to/dataset.xlsx
XLSX ?=
SHEET ?= ALL
# The sheet as the partners sent it (cleaned), and the file that the site runs on
SOURCE_CSV := docs/data/io-map-v3.source.csv
DATA_CSV := docs/data/io-map-v3.csv

dl-maps:
	@echo "Downloading maps from $(MAPS_CSV)..."
	@mkdir -p assets
	@csvcut -c filename,imageLink $(MAPS_CSV) | csvformat -TE | awk -F'\t' '{print "wget -O assets/"$$1" "$$2}' | bash

# Data pipeline: xlsx -> clean source CSV -> our corrections -> geocode cache -> audit.
# io-map-v2.csv and geocode-v2.json are frozen snapshots for the notebooks.
data: clean-data geocode

# The xlsx is not a prerequisite: its file name can contain parentheses, which make
# reads as archive members.
clean-data:
	@test -f "$(XLSX)" || { echo "XLSX not found: '$(XLSX)' (pass XLSX=path/to/dataset.xlsx)"; exit 1; }
	in2csv --sheet "$(SHEET)" "$(XLSX)" | node scripts/clean-data.js > $(SOURCE_CSV).tmp
	mv $(SOURCE_CSV).tmp $(SOURCE_CSV)
	node scripts/correct-data.js

# Our corrections on top of the sheet of the partners: source CSV + corrections.csv ->
# the file that the site runs on, and each changed row with its reason
# (corrections-report.csv). Never edit the source CSV or the result by hand.
correct-data:
	node scripts/correct-data.js

# What the corrections change, as a plain diff (git diff exits 1 when the files differ)
data-diff:
	-git --no-pager diff --no-index --word-diff $(SOURCE_CSV) $(DATA_CSV)

# Incremental, 1 request/s against Nominatim; cached addresses are skipped
geocode:
	node scripts/geocode.js

geocode-retry:
	node scripts/geocode.js --retry-failed

# Cross-check every address against the swisstopo address register (slow: 20 requests/min)
geocode-audit:
	node scripts/geocode-audit.js

# Detect the years in which the swisstopo Zeitreise basemap actually changed around Geneva
zeitreise-editions:
	node scripts/zeitreise-editions.js

# Refresh per-layer timestamps (with Geneva coverage) for the historical-basemap demo
swisstopo-layers:
	node scripts/swisstopo-layers.js

.PHONY: dl-maps data clean-data correct-data data-diff geocode geocode-retry geocode-audit zeitreise-editions swisstopo-layers
