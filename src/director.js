import {Vector3,Euler,Quaternion} from 'three/webgpu'
import {duration,onSong} from './song.js'
// Camera marks are in each player's rest space. Each cue is an absolute
// source time followed by the subject and two lens positions.
// A mark = zoom, world yaw, elevation, horizontal and vertical trim.
const aims={
 W:[null,0,175,199], V:['Vox',0,297,62], F:['Vox',0,383,83],
 K:['Keys',-10,194,76], P:['Keys',-32,166,147],
 B:['Bass',10,175,48], G:['Bass',18,143,92],
 D:['Drums',0,235,77], T:['Drums',0,176,128],
 L:['Vox',-160,255,-113], R:['Vox',151,256,-24]
}
export let cuts=[]
onSong(track=>{cuts=track.cuts})
const pinned=[
 ['W',[1,0,41.299]],['V',[1.66,0,34,0,-35]],['K',[2,32,34,0,-10]],
 ['B',[2.14,-27,34,0,0]],['D',[2,-6,34,0,-32]]
]
const deg=Math.PI/180
const aim=new Vector3(),offset=new Vector3(),euler=new Euler(),orient=new Quaternion()
export function compose(cam,get,time,mode=-1,panX=0,panY=0,captureFps=0,close=1){
 // For fixed-rate exports pick the frame nearest the attack. The live
 // player samples the audio clock directly, including during scrubbing.
 const edgeTime=time+(captureFps>0?.5/captureFps:0)
 const i=mode<0?Math.max(0,cuts.findLastIndex(r=>r[0]<=edgeTime)):0
 const [start,key,a,b]=mode<0?cuts[i]:[0,...pinned[mode],pinned[mode][1]]
 const span=mode<0?(cuts[i+1]?.[0]??duration)-start:1
 const f=mode<0?Math.max(0,Math.min(1,(time-start)/span)):0
 // Ease through a short acceleration and deceleration, with steady speed
 // between them. The velocity and acceleration vanish at both ends.
 const ramp=.24, edge=Math.min(f,1-f)
 const t=edge/ramp
 const distance=edge<ramp?ramp*t*t*t*(1-.5*t):edge-ramp*.5
 const progress=distance/(1-ramp)
 const u=f<.5?progress:1-progress
 const blend=k=>(a[k]??0)*(1-u)+(b[k]??0)*u
 const [name,x,y,z]=aims[key]
 aim.set(x,y,z)
 let yaw=blend(1)
 // Clear the foreground vocalist on the keyboard inserts.
 if(mode<0&&(key==='K'||key==='P'))yaw-=10
 if(name){
  const root=get(name)
  aim.applyQuaternion(root.quaternion).add(root.position)
  yaw+=root.rotation.y/deg-({Vox:0,Keys:32,Bass:-27,Drums:-6})[name]
 }
 const wide=key==='W',amount=wide?.55:1
 const pitch=blend(2)+panY*3.5*amount
 yaw+=panX*4.3*amount
 const magnification=k=>wide&&k>1?1+(k-1)*.44:k
 const zoom=(wide?.895*(1+(close-1)*.4):close)*magnification(a[0])*(magnification(b[0])/magnification(a[0]))**u
 orient.setFromEuler(euler.set(-pitch*deg,yaw*deg,0,'YXZ'))
 offset.set(blend(3)+panX*amount*35/zoom,blend(4)+(wide?28:0)+panY*amount*31/zoom,3000)
 cam.position.copy(aim).add(offset.applyQuaternion(orient))
 cam.quaternion.copy(orient)
 cam.zoom=zoom
 cam.updateProjectionMatrix()
 cam.updateMatrixWorld(true)
 return mode<0?i:-1-mode
}
