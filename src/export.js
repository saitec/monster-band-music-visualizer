import {Output,Mp4OutputFormat,BufferTarget,CanvasSource,AudioBufferSource,
 getFirstEncodableVideoCodec,canEncodeAudio} from 'mediabunny'

export const formats={
 reel:{label:'Reel',note:'9:16',size:[1080,1920]},
 post:{label:'Post',note:'4:5',size:[1080,1350]},
 square:{label:'Square',note:'1:1',size:[1080,1080]},
 wide:{label:'Wide',note:'16:9',size:[1920,1080]}
}
export const supported=()=>'VideoEncoder' in window&&'AudioBuffer' in window
// Let progress paint without a timer, which background tabs slow down.
const channel=new MessageChannel(),waiting=[]
channel.port1.onmessage=()=>waiting.shift()?.()
const breathe=()=>new Promise(r=>{waiting.push(r);channel.port2.postMessage(0)})

// Cut the clip from the decoded recording, with short fades at a raw edge.
function clip(pcm,start,seconds){
 const rate=pcm.sampleRate,from=Math.round(start*rate),n=Math.max(1,Math.min(pcm.length-from,Math.round(seconds*rate)))
 const out=new AudioBuffer({length:n,numberOfChannels:2,sampleRate:rate})
 const fadeIn=from>0?Math.round(.02*rate):0,fadeOut=from+n<pcm.length-rate*.05?Math.min(n>>1,Math.round(.45*rate)):0
 for(let c=0;c<2;c++){
  const data=pcm.getChannelData(Math.min(c,pcm.numberOfChannels-1)).slice(from,from+n)
  for(let i=0;i<fadeIn&&i<n;i++)data[i]*=i/fadeIn
  for(let i=0;i<fadeOut;i++)data[n-1-i]*=i/fadeOut
  out.copyToChannel(data,c)
 }
 return out
}
// Render every frame at its exact song time. The speed of the computer
// changes how long this takes, never how the video looks.
export async function exportVideo({capture,pcm,start,seconds,size,fps,progress,signal}){
 const [width,height]=size
 const frames=Math.max(1,Math.round(seconds*fps))
 const bitrate=Math.round(width*height*fps*(fps>40?.28:.4))
 const codec=await getFirstEncodableVideoCodec(['avc','hevc','vp9','av1'],{width,height,bitrate})
 if(!codec)throw Error('This browser cannot encode video. Try Chrome on a computer.')
 if(!await canEncodeAudio('aac',{numberOfChannels:2,sampleRate:pcm.sampleRate,bitrate:256000})){
  const {registerAacEncoder}=await import('@mediabunny/aac-encoder')
  registerAacEncoder()
 }
 const output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target:new BufferTarget()})
 const video=new CanvasSource(capture.canvas,{codec,bitrate,keyFrameInterval:2,latencyMode:'quality'})
 const audio=new AudioBufferSource({codec:'aac',bitrate:256000})
 output.addVideoTrack(video,{frameRate:fps});output.addAudioTrack(audio)
 const lost=()=>{throw new DOMException('Stopped','AbortError')}
 capture.hold(true)
 try{
  capture.begin(width,height)
  await output.start()
  const sound=audio.add(clip(pcm,start,seconds))
  // The first passes at a new size build pipelines and settle the shadows.
  for(let i=0;i<3;i++){capture.frame(start,fps);await breathe()}
  const began=performance.now()
  let shot=null
  for(let i=0;i<frames;i++){
   if(signal.aborted)lost()
   const cut=capture.frame(start+i/fps,fps)
   // A fresh keyframe on each camera cut avoids blocks from the last shot.
   await video.add(i/fps,1/fps,{keyFrame:cut!==shot})
   shot=cut
   if(i%2===0){
    const spent=(performance.now()-began)/1000
    progress((i+1)/frames,i>8?spent/(i+1)*(frames-i-1):null)
    await breathe()
   }
  }
  await sound
  progress(1,0)
  await output.finalize()
  return {blob:new Blob([output.target.buffer],{type:'video/mp4'}),codec}
 }catch(error){
  if(output.state!=='finalized'&&output.state!=='canceled')await output.cancel().catch(()=>{})
  throw error
 }finally{
  capture.end();capture.hold(false)
 }
}
