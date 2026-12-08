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
	in2csv --no-inference --sheet "$(SHEET)" "$(XLSX)" | node scripts/clean-data.js > $(SOURCE_CSV).tmp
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

# What the workflow does with an upload of the partners (issue #77), here
# without the position service: read the sheet of the workbook
# docs/data/upload/dataset.xlsx, clean, correct (a rule that does not apply is
# skipped), check. It prints what happened.
process-upload:
	node scripts/process-upload.js --no-positions

# Incremental, 1 request/s against Nominatim; cached addresses are skipped
geocode:
	node scripts/geocode.js

geocode-retry:
	node scripts/geocode.js --retry-failed

# Cross-check every address against the swisstopo address register (slow: 20 requests/min)
geocode-audit:
	node scripts/geocode-audit.js

# Detect the years in which the swisstopo Siegfried map (the basemap before 1956) changed around Geneva
siegfried-editions:
	node scripts/siegfried-editions.js

# Make the images of the site in public/meta/ (browser tab icon, home screen icons, image of a shared link)
# from the colour of the Graduate Institute, the title of the site and the font
site-images:
	node scripts/site-images.js

# Refresh the timestamps of the national map 1:25,000 that have Geneva coverage (the basemap from 1956)
swisstopo-layers:
	node scripts/swisstopo-layers.js

# Print images (issue #14): 1927, 1975 and 2025 in three frames, as SVG files in
# the folder print-export/. All SVG files are side by side, and a name starts
# with the type of the file. linked-….svg is a small file; the basemap
# pictures that these files link are in print-export/basemap/. composite-….svg
# is the same image as one file with its basemap inside: for a program that
# does not load the linked picture. The folder is large (about 500 MB, and
# 1.5 GB more for the composite files), so it is not in git (.gitignore): this
# target makes it again.
# It needs the dev server of the site: `npm run dev` in another terminal.
# The city frame is at tile level 17, the most detail that the map scans have.
# The two larger frames are at level 16: level 17 gives files that are too large.
PRINT_OUT ?= print-export
PRINT_BASE ?= http://localhost:4321/io-map/
PRINT_YEARS ?= 1927,1975,2025
# more files: --original --previews; no composite files: --no-composite
# (scripts/export-print.js)
PRINT_FLAGS ?=

print-export:
	@curl -sf -o /dev/null "$(PRINT_BASE)print/" || { echo "The dev server does not answer on $(PRINT_BASE). Start it with: npm run dev"; exit 1; }
	node scripts/export-print.js --years $(PRINT_YEARS) --frames city --level 17 --out "$(PRINT_OUT)" --base "$(PRINT_BASE)" $(PRINT_FLAGS)
	node scripts/export-print.js --years $(PRINT_YEARS) --frames wide --level 16 --out "$(PRINT_OUT)" --base "$(PRINT_BASE)" $(PRINT_FLAGS)
	node scripts/export-print.js --years $(PRINT_YEARS) --frames centred --level 16 --out "$(PRINT_OUT)" --base "$(PRINT_BASE)" $(PRINT_FLAGS)

# Only the composite files, from the linked SVG files and the basemaps that
# are in the folder: no dev server and no new download of the basemap.
print-composite:
	node scripts/export-print.js --composite-only --out "$(PRINT_OUT)"

.PHONY: dl-maps data clean-data correct-data process-upload data-diff geocode geocode-retry geocode-audit siegfried-editions swisstopo-layers site-images print-export print-composite
