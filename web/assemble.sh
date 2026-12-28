#!/bin/bash
# Joins web/parts into the single-file web/index.html that the wrappers bundle.
cd "$(dirname "$0")/parts" && cat 0-head.html 1-core.js 2-creatures.js 25-stars.js 3-scenes.js 4-swimmers.js 45-almanac.js 48-places.js 50-detail.js 5-main.js > ../index.html
