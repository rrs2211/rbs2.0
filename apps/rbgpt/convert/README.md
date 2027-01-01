# Changing the character

`assets/rbgpt/` holds one woman from the Microsoft Rocketbox library. To use another one:

1. From microsoft/Microsoft-Rocketbox take `<name>/Export/<name>_facial.fbx` and its `Textures`.
2. Bundle `trim.js` with esbuild, load it in a page, and call `convert(url)`. It drops everything below the chest and the unused
   expressions, and returns a GLB as base64.
3. `node pack.mjs in.glb ../../../assets/rbgpt/advisor.glb` (needs @gltf-transform/core, /extensions, /functions and meshoptimizer).
4. Save the head, body and opacity pictures as 1024 px webp (`head`, `body`, `hair`) and the two normal maps as 512 px webp
   (`head-n`, `body-n`), then run `npm run character` and redo the two stills in `assets/brand/rbgpt-person*.webp`.
