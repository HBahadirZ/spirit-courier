1. Write your art in code. Use a small Drawing helper with face(points, color) and line(points, width), plus a few shape helpers built on them: box, cylinder, ellipsoid, and whatever your world needs (rocks, trees, rooftops).
2. Pull fills slightly back in depth so the ink always draws on top of them. In three.js that's material.polygonOffset = true.
3. Outline round objects with an inverted hull. Make a copy of the mesh, push its vertices out along their normals, and draw only its back faces in ink color. It shows as an outline around the shape.
4. Use unlit flat colors with hand-picked shades (light top, mid side, dark side) instead of real lighting.
5. use a perspective camera looking along the depth axis. Then parallax happens on its own: anything placed further back moves less on screen when the camera moves. You don't have to manage scroll speeds per layer.
6. Use plain world units, with x as the scroll direction, y as up and z as depth.

7. Depth layers (bands of z). For example:

Layer z Contents
Foreground +3 Occasional grass or posts in front of the player, which pass by quickly
Play plane 0 Ground the player walks on
Near −10 Detailed trees, houses, fences
Mid −40 Simpler hills and buildings
Far −150 Mountain or skyline silhouettes

2. Fade distant layers into the sky ("atmospheric perspective"). This matters most for making it look good. For each layer:

mix its fill colors toward the sky color;
make its lines thinner and more transparent;
give it less detail.

3. Generate the world in chunks along x. Split the world into chunks about one screen wide. When the camera approaches a new chunk, build it. When a chunk falls far behind, remove it.

Give each chunk a seeded random generator, seeded with layerIndex and chunkIndex. The same chunk then looks identical if the player walks back to it.
Far layers need wider chunks, because they stay on screen longer.

4. Merge each chunk into a few meshes. As in Inkline's ink-mesh.ts, combine all fills of the same color, and all ink, into one mesh each. That gives a handful of draw calls per chunk, so it runs smoothly.

// Camera: perspective, follows the player along x
camera.position.set(player.x, 2, 12);
camera.lookAt(player.x, 1.5, 0);

// One layer: depth, how far it's faded, how detailed, how wide its chunks are
const layers = [
{ z: -10, fade: 0.0, detail: 1.0, chunk: 20 },
{ z: -40, fade: 0.4, detail: 0.5, chunk: 60 },
{ z: -150, fade: 0.8, detail: 0.2, chunk: 200 },
];

function buildChunk(layer, index) {
const rng = seeded(hash(layer.z, index));
const d = new Drawing(); // your faces + lines recorder
const tint = c => mix(c, SKY, layer.fade); // atmospheric fade
for (let i = 0; i < 4 + rng() _ 6 _ layer.detail; i++) {
const x = index _ layer.chunk + rng() _ layer.chunk;
if (rng() < 0.5) tree(d, x, layer.z, tint, layer.detail);
else house(d, x, layer.z, tint, layer.detail);
}
return d.toMeshes({ lineWidth: 0.04 _ (1 - layer.fade), lineOpacity: 1 - layer.fade _ 0.6 });
}

// Every frame: keep the chunks around the camera alive
for (const layer of layers) {
// The far layer is at a different depth, so its visible x-range is wider;
// work it out from the camera's field of view at that depth.
const span = visibleWidthAt(layer.z);
ensureChunks(layer, camera.position.x - span, camera.position.x + span);
}

A slight camera tilt when jumping, or a slow pan during a cutscene, will show the scenery as real 3D. You could even sway trees in a vertex shader, the way Inkline animates its mill sails and walkers.
