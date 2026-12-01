import capture from '../public/capture/timeline.json';

export type Cut = 'promo' | 'launch' | 'walkthrough' | 'extended';
export type Scene = {
  id: string;
  kind: 'hook' | 'clip' | 'outro';
  seconds: number;
  title: string;
  support: string;
  label: string;
  start?: number;
  end?: number;
};
export const FPS = 30;
export const PROMPT = capture.prompt;
export const point = (name: string) => capture.markers.find(marker => marker.name === name)!.at;
export const secondsFor: Record<Cut, number> = { promo: 15, launch: 30, walkthrough: 60, extended: 90 };

const details: Record<string, Omit<Scene, 'seconds'>> = {
  hook: { id:'hook', kind:'hook', title:'A trip is more\nthan a chat.', support:'Turn the idea into a plan.', label:'MEET CADDIE' },
  typing: { id:'typing', kind:'clip', title:'Start with\nyour kind of trip.', support:'Dates. People. Budget. What matters to you.', label:'01 / YOUR BRIEF', start:point('typing'), end:point('submitted')-.08 },
  build: { id:'build', kind:'clip', title:'Watch the plan\ntake shape.', support:'Stops, stays and flights find their place.', label:'02 / VISIBLE PROGRESS', start:point('submitted')+.15, end:point('options-ready')+1.5 },
  compare: { id:'compare', kind:'clip', title:'Compare the\ntrade-offs.', support:'Choose the stay that fits your trip.', label:'03 / YOUR CHOICE', start:point('compare')+.2, end:point('follow-up')-.18 },
  assemble: { id:'assemble', kind:'clip', title:'Your choices.\nOne connected plan.', support:'Ask for the itinerary and what to pack.', label:'04 / BRING IT TOGETHER', start:point('follow-up')+.08, end:point('package-ready')+1.1 },
  budget: { id:'budget', kind:'clip', title:'See what\nyour choices cost.', support:'Package total. Per person. Budget left.', label:'05 / THE BUDGET', start:point('budget')+.25, end:point('itinerary')-.2 },
  itinerary: { id:'itinerary', kind:'clip', title:'Turn the plan\ninto days.', support:'A timeline you can keep editing.', label:'06 / DAY BY DAY', start:point('itinerary')+.25, end:point('prepare')-.15 },
  prepare: { id:'prepare', kind:'clip', title:'Ready is more\nthan an itinerary.', support:'Pack it. Arrange it. Tick it off.', label:'07 / GET READY', start:point('prepare')+.25, end:point('final-plan')-.15 },
  result: { id:'result', kind:'clip', title:'Make it\nyour trip.', support:'Keep every decision visible and editable.', label:'YOUR TRIP WORKBENCH', start:point('final-plan')+.2, end:point('end')-.1 },
  outro: { id:'outro', kind:'outro', title:'A little magic.\nA clearer plan.', support:'Open source. Optional AI.', label:'CADDIE / MAGIC COVE' }
};
export function scenesFor(cut: Cut): Scene[] {
  const lengths: Record<Cut, [string,number][]> = {
    promo: [['hook',1.5],['typing',3.5],['build',2],['compare',2],['budget',2],['outro',4]],
    launch: [['hook',2],['typing',4],['build',4],['compare',3],['assemble',3],['budget',3],['itinerary',3],['prepare',4],['outro',4]],
    walkthrough: [['hook',3],['typing',8],['build',9],['compare',5],['assemble',7],['budget',5],['itinerary',6],['prepare',7],['result',5],['outro',5]],
    extended: [['hook',4],['typing',11],['build',14],['compare',9],['assemble',11],['budget',8],['itinerary',9],['prepare',10],['result',8],['outro',6]]
  };
  const scenes = lengths[cut].map(([key,seconds])=>({...details[key],seconds}));
  if (scenes.reduce((total, scene) => total + scene.seconds, 0) !== secondsFor[cut]) {
    throw new Error(`Scene durations must match the ${secondsFor[cut]}s ${cut} composition.`);
  }
  return scenes;
}
