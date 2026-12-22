# Look recipes for three.js

Written for three r170+ (`HDRLoader`; older versions call it `RGBELoader`). Numbers are starting points that worked
in finished games; adjust by looking at screenshots.

## Why it looks cheap

| What you see | Usual cause | Fix |
|---|---|---|
| Washed out, grey, or colours burnt to white | no tone mapping, or textures in the wrong colour space | renderer baseline below; colour maps sRGB, data maps linear |
| Flat, plastic, "default material" | lit only by direct lights; no environment | `scene.environment` from a sky photo (PMREM) |
| Everything the same shininess | one roughness for all | photo roughness maps, or roughness 0.35-0.95 varying per material |
| Toy-like | flat colours, perfect sharp edges, uniform scale | photo textures, bevels, random rotation/scale/tint on repeated props |
| Textures look blurry or smeared at an angle | no anisotropic filtering | `tex.anisotropy = 8` |
| Textures look giant or tiled like wallpaper | wrong repeat scale; one texture across a whole floor | repeat so one tile covers its real size (planks ~2 m); break repeats with a second texture or decals |
| Objects float | no contact shadow; shadow bias wrong | shadow map on the key light with small negative bias and `normalBias`; a soft dark blob under small objects |
| Pure black shadows | no fill light or environment | environment light; hemisphere fill |
| Night is too dark to play | realism over readability | raise exposure, lamp and moon light; keep targets lit and rimmed |
| Scene ends in a hard line | no fog; sky does not match the ground | fog in the sky's colour; dim background (`backgroundIntensity`) |
| Glow on everything | bloom threshold too low | threshold ~0.9-1.0 so only lamps and sparks bloom |
| Jagged edges on PC | antialias off everywhere | antialias on desktop (off on phones where it costs most) |

## Renderer baseline

```ts
import { WebGLRenderer, SRGBColorSpace, ACESFilmicToneMapping, PCFShadowMap, PMREMGenerator, EquirectangularReflectionMapping, FogExp2 } from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const gl = new WebGLRenderer({ antialias: !phone, powerPreference: 'high-performance' });
gl.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75));
gl.setSize(innerWidth, innerHeight);
gl.outputColorSpace = SRGBColorSpace;
gl.toneMapping = ACESFilmicToneMapping;
gl.toneMappingExposure = 0.9;                       // 0.85 bright day, 1.0 night stall
gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap;

const sky = await new HDRLoader().loadAsync('assets/sky.hdr');
sky.mapping = EquirectangularReflectionMapping;
const pm = new PMREMGenerator(gl);
scene.environment = pm.fromEquirectangular(sky).texture; pm.dispose();
scene.environmentIntensity = 0.35;                   // night: 0.3-0.4; day: 0.8-1.0
scene.background = sky; scene.backgroundIntensity = 0.22;   // or a plain colour that matches the fog
scene.fog = new FogExp2(0x0c0a1c, 0.018);            // the sky's colour near the horizon; ~0.007 for long views
```

Textures:

```ts
const tl = new TextureLoader();
const tex = async (url: string, colour: boolean, repeat = 1) => {
  const t = await tl.loadAsync(url);
  t.colorSpace = colour ? SRGBColorSpace : LinearSRGBColorSpace;   // colour maps sRGB; normal/rough/AO linear
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8;
  return t;
};
// a 6 m floor with planks that cover 2 m each: repeat 3
const floor = new MeshStandardMaterial({ map: await tex('tex/wood_diff.jpg', true, 3), normalMap: await tex('tex/wood_nor.jpg', false, 3), roughnessMap: await tex('tex/wood_rough.jpg', false, 3) });
```

## Light setups

| Scene | Environment | Key light | Extra |
|---|---|---|---|
| Sunny day outdoors | daylight sky photo, intensity 0.8-1.0 | `DirectionalLight` warm white, intensity 2-3, shadow box only around the player (±30 m), 2048 desktop / 1024 phone | exposure 0.85; fog ~0.007 in the horizon colour |
| Night, lamp-lit (stall, street) | night sky photo, intensity 0.3-0.4, background 0.2 | `SpotLight` warm (0xffd8a8) over the action, intensity ~20, angle ~0.66, penumbra 0.6, 1024 shadow | string lights / bulbs as emissive spheres + a few `PointLight`s without shadows; bloom on the bulbs |
| Indoors | interior or studio sky photo, 0.5-0.7 | one `SpotLight` or `RectAreaLight` from the window or lamp | darker corners; warm key, cool fill |
| Dusk / golden hour | sunset sky photo | low sun, orange, long shadows | exposure 0.9; fog warm and a little thicker |

Shadows: set the shadow camera to just cover the play area (tighter = sharper), `bias` about -0.0005,
`normalBias` 0.02-0.05 to stop stripes ("shadow acne"). Only the hero and big objects cast; small clutter receives.

## Materials

| Surface | Recipe |
|---|---|
| Wood | photo diffuse + normal + roughness; roughness 0.6-0.85; clearcoat 0.3 if varnished |
| Painted metal, tin cans | `MeshStandardMaterial` metalness 0.6-1.0, roughness 0.3-0.5; a colour map with print/labels; slight dents via normal map |
| Bare steel, brass | metalness 1, roughness 0.2-0.4; needs an environment to look like metal at all |
| Clay, terracotta, plaster | roughness 0.85-0.95, no metalness; a photo normal map for grain |
| Cloth, velvet | `MeshPhysicalMaterial` with `sheen` 0.5-1 and `sheenColor` lighter than the base; roughness 0.8 |
| Lacquer, car paint, glossy toys | `MeshPhysicalMaterial` clearcoat 1, clearcoatRoughness 0.05-0.15 over the base colour |
| Glass bottles | `MeshPhysicalMaterial` with low roughness and `transmission` on desktop only; on phones a transparent standard material, opacity 0.35-0.5, envMapIntensity high (transmission re-renders the scene) |
| Water | low roughness (0.03), its own darker environment so it reflects the banks, flowing normal map; see endless-runner's realism notes for the full recipe |
| Skin | roughness 0.6, a warm subsurface feel by a slightly orange emissive at 0.03 |
| Plastic | roughness 0.35-0.5; avoid pure saturated colours |
| Lamps, screens, bulbs | `emissive` + `emissiveIntensity` 2-4 so bloom picks them up |

Variety: when one mesh repeats (pots, cans, rocks, trees), use `InstancedMesh` with per-instance colour tints of
±5-10%, random rotation, and scale ±10%.

## Post effects

```ts
const fx = new EffectComposer(gl); fx.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new Vector2(innerWidth / 2, innerHeight / 2), 0.8, 0.45, 0.96); // half res; strength, radius, threshold
fx.addPass(bloom); fx.addPass(new OutputPass());   // OutputPass applies tone mapping and sRGB at the end
// on resize: gl.setSize(w, h); fx.setSize(w, h); bloom.resolution.set(w / 2, h / 2)
```

Vignette and grain can go in one small shader pass after `OutputPass`. Depth of field makes small things read as
small (a macro look) but costs a lot: use it on desktop, or only when the look needs it.

## Mistakes that each cost a screenshot round

- Colour map loaded as linear (or a normal map as sRGB): colours wrong, bumps flipped or flat.
- Environment from a bright day sky in a night scene: everything glows grey. Use a night sky photo or lower the
  intensity.
- Fog plus haze too thick: the horizon becomes a white wall.
- A new prop checked only up close: from the game camera it reads as something else. Check every change from the
  player's view.
- Shadows missing: the shadow camera box changed but `shadow.camera.updateProjectionMatrix()` was not called.
- A surface ignores every shader or material change: it is not being drawn (culled, wrong side, hidden behind
  something). Paint it red to check.
- Bloom on the whole scene: threshold too low, or emissive on everything.
