import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {meshopt,prune,dedup} from '@gltf-transform/functions';import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await MeshoptEncoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const [inp,out]=process.argv.slice(2);const d=await io.read(inp);await d.transform(dedup(),prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'high'}));await io.write(out,d);
