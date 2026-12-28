---
'specemit': patch
---

`--verify` now type-checks very large outputs (12 MB of generated files or more) a batch of files at a time, so memory stays bounded. The Cloudflare SDK (2,116 files), which needed more than 4 GB in one compiler process, now checks within a 2 GB heap. Smaller outputs are checked exactly as before, and errors are reported in the same form.
