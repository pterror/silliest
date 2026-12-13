# TODO

## image-gen-tools: metadata reader misses data

- WebP: only alpha-LSB stealth is checked. Files from chub-mirrorer carry the source PNG's non-pixel chunks verbatim in a custom `PNGC` RIFF chunk (see chub-mirrorer `src/mediaFormats.ts`); read text chunks from it too. 351 NovelAI assets in the mirror have metadata only there.
- PNG: the fast-png decoder reads only `tEXt`, so `zTXt`/`iTXt` fields (e.g. NovelAI `Comment` in zTXt) are never seen, even on original PNGs.
