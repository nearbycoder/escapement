# Checks

`blood test sim` proves the rules. These drive the finished page in Chrome:

    npm install --no-save playwright-core
    node tools/checks/play.mjs     # walk, build, undo, copy, paste, save, reload
    node tools/checks/tour.mjs     # open every panel and one of every building
    node tools/checks/trap.mjs     # recover when the simulation stops itself
    node tools/checks/cinema.mjs   # the camera keeps to the diver; looking up; the opening shot
    node tools/checks/planner.mjs  # the planner's arithmetic, no browser needed
    node tools/checks/saves.mjs    # closed tabs, damage, a full disk, two tabs, files
    node tools/checks/fx.mjs       # dust, falling trees, moonfall: they start, they end, they stay within their means
    python3 tools/checks/imports.py  # every name a file uses is imported

`OUT=folder/` keeps the pictures they take.
