import {features} from './dsp.js'
import {trackBeats} from './beats.js'
import {writeScore} from './score.js'
import {direct} from './stage.js'

// Listen to a decoded recording and return a track for loadSong. Call
// recut(seed) for a new edit and colours without listening again.
export async function analyse(left,right,rate,title,progress=()=>{}){
 const duration=left.length/rate
 const tick=async u=>{progress(u);await new Promise(r=>setTimeout(r,0))}
 const f=await features(left,right,rate,u=>tick(.85*u))
 const {bpm,grid}=trackBeats(f.onset,duration,f.flux)
 await tick(.9)
 const heard={features:f,score:writeScore(f,duration),grid,bpm,duration,title}
 await tick(1)
 return {track:direct(heard),recut:seed=>direct(heard,seed)}
}
