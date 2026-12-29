import { G } from './state.js';
import { look, kitFrame, kitClear, remember } from './fxkit.js';
import { setDown, removed, seatFrame, seatClear } from './fxseat.js';
import { wireHarvest, harvestFrame, harvestClear } from './fxharvest.js';
import { worksFrame, lit } from './fxworks.js';
import { wireSky, skyFrame, skyClear } from './fxsky.js';
import { wireJoy, joyFrame, joyClear } from './fxjoy.js';
import { stepFrame } from './fxstep.js';
// Everything that moves for a moment, one subject a file. All of it reads the lists the renderer is about to draw and what the
// factory announces, nudges a few of those instances and adds its own. Nothing is asked of the simulation and nothing is saved.
//   fxkit      dust, chips, sparks, glints, hops, falling pieces      fxseat     building by hand and taking apart
//   fxharvest  blows, falling trees, what hops into the pack          fxworks    smoke, steam, sparks and dust of machines
//   fxstep     boots, belts, wind over the sand                       fxsky      moonfall, gulls, moths
//   fxjoy      light running through the works, the launch
export function wireFx() { G.on('placed', setDown); G.on('removed', removed); G.on('lit', lit); wireHarvest(); wireSky(); wireJoy(); G.on('begin', () => { kitClear(); seatClear(); harvestClear(); skyClear(); joyClear(); }); }
// Every frame, from the lists the renderer is about to draw.
export function fxFrame(_, dt, f) { look(f, dt); joyFrame(dt); harvestFrame(dt); seatFrame(dt); worksFrame(); skyFrame(dt); if (G.playing) stepFrame(dt); kitFrame(dt); remember(); }
