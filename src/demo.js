// The hand-authored track for the bundled song. Uploaded songs get an
// object of the same shape from src/analysis/index.js.
import score from './score.js'
import {cuts} from './demo-cuts.js'
import {cues,fades} from './demo-cues.js'

const answers=[39.1,49.02,88.7,128.38,138.3].flatMap(a=>[[a+1.25,a+2.4,.055],[a+3.7,a+4.9,.055]])
export default {
 title:'Zoomba Lala',score,duration:score.duration,tempo:60/.62,
 beat:t=>8+(t-.06)/.62,
 sections:[
  [0,'Intro'],[9.68,'Verse 1'],[29.82,'Pre-chorus'],[39.1,'Chorus'],[59.54,'Verse 2'],
  [79.16,'Pre-chorus'],[88.69,'Chorus'],[99.2,'Beatbox'],[108.75,'Call & response'],
  [116.46,'Build'],[124.1,'Bass solo'],[128.29,'Final chorus'],[148.24,'Outro'],[158.6,'Voices'],[165.55,'Coda']
 ],
 // Windows are start, end and fade in seconds.
 moments:{
  chorus:[[39.4,57,.23],[88.9,99,.23],[128.55,148.12,.23]],
  solo:[[124.28,128.32,.28]],
  bare:[[99.53,108.85],[124.28,128.32,.28],[158.85,168.52,.24],[1.98,4.36],[37.17,38.79],[86.74,88.04]],
  build:[[118.75,123.34,.49]],
  drums:[[99.45,108.83]],
  answers,
  group:[[7.53,9.51],[115.8,123.44],[148.57,162.1]],
  bassVoice:[[99.23,108.78]],
  drumVoice:[[99.85,108.8]],
  pops:[168.11],drops:[]
 },
 highlights:[128.4,39.1,88.7],
 cuts,cues,fades,palettes:null,reactive:0
}
