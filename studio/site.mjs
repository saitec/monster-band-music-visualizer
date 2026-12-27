// Serve the built site under a sub-path, as GitHub Pages does, and open it.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {chromium} from 'playwright'
const dist=path.resolve(import.meta.dirname,'../dist'),base='/monster-band-music-visualizer/'
const types={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',jpg:'image/jpeg',mp3:'audio/mpeg',glb:'model/gltf-binary',webp:'image/webp'}
export async function openSite(){
 if(!fs.existsSync(dist+'/index.html'))throw Error('Run npm run build first')
 const server=http.createServer((q,r)=>{
  const name=decodeURIComponent(q.url.split('?')[0])
  const file=path.join(dist,name.slice(base.length)||'index.html')
  if(!name.startsWith(base)||!file.startsWith(dist)||!fs.existsSync(file)){r.statusCode=404;return r.end()}
  r.setHeader('content-type',types[path.extname(file).slice(1)]||'application/octet-stream');r.end(fs.readFileSync(file))
 })
 await new Promise(ok=>server.listen(0,ok))
 const url='http://localhost:'+server.address().port+base
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 async function page(options,query){
  const p=await browser.newPage(options);p.problems=[];p.loaded=0
  p.on('pageerror',e=>p.problems.push(e.message))
  p.on('response',r=>{if(r.status()>399)p.problems.push('missing '+r.url())})
  await p.goto(url+'?gl&intro=0&'+query)
  await p.waitForFunction(()=>window.stage?.studio&&!document.getElementById('load'),null,{timeout:150000})
  return p
 }
 return {url,browser,page,close:async()=>{await browser.close();server.close()}}
}
// A short four on the floor loop, so that no one's music is needed.
export function testSong(bpm=120,seconds=20){
 const rate=22050,n=rate*seconds,wav=Buffer.alloc(44+n*2),beat=60/bpm
 wav.write('RIFF',0);wav.writeUInt32LE(36+n*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
 wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*2,40)
 for(let i=0;i<n;i++){
  const t=i/rate,s=t%beat,h=(t+beat/2)%beat,late=t>seconds/2
  let v=.55*Math.sin(2*Math.PI*(50*s+4*(1-Math.exp(-s*40))))*Math.exp(-s*14)
  if(late)v+=.12*(Math.random()*2-1)*Math.exp(-h*60)+.16*Math.sin(2*Math.PI*[55,65.4,49,58.3][Math.floor(t/beat/4)%4]*t)
  wav.writeInt16LE(Math.round(32000*Math.max(-1,Math.min(1,v))),44+i*2)
 }
 return {name:'Test_song.wav',mimeType:'audio/wav',buffer:wav}
}
