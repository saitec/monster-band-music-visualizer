// Use the built site like a visitor: load it, upload a song, save a video.
import fs from 'node:fs'
import {openSite,testSong} from './site.mjs'
const must=(ok,why)=>{if(!ok)throw Error(why)}
const size=fs.readdirSync('dist',{recursive:true}).reduce((s,f)=>s+(fs.statSync('dist/'+f).isFile()?fs.statSync('dist/'+f).size:0),0)/1e6
const site=await openSite();let failed=0
const check=async(name,fn)=>{try{await fn();console.log('ok    '+name)}catch(e){failed++;console.log('FAIL  '+name+'  '+e.message.split('\n')[0])}}
await check('site weighs under 20 MB ('+size.toFixed(1)+')',()=>must(size<20,'The site grew to '+size.toFixed(1)+' MB'))
await check('phone, 360 wide',async()=>{
 const p=await site.page({viewport:{width:360,height:740}},'quality=low')
 const wide=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);must(wide<=0,'Scrolls sideways by '+wide+' px')
 await p.click('#makeVideo')
 for(const id of ['useSong','makeVideo','render','toggle']){const b=await p.locator('#'+id).boundingBox();must(b&&b.x>=0&&b.x+b.width<=360&&b.y>=0&&b.y+b.height<=740,id+' is off the screen')}
 must(!p.problems.length,p.problems.join('; '));await p.close()
})
await check('upload a song and save a video',async()=>{
 const p=await site.page({viewport:{width:900,height:600}},'quality=low')
 await p.setInputFiles('#songFile',{name:'notes.txt',mimeType:'text/plain',buffer:Buffer.from('not music')})
 await p.waitForSelector('#makerStatus.problem',{timeout:20000})
 await p.setInputFiles('#songFile',testSong(120))
 await p.waitForFunction(()=>/BPM/.test(document.getElementById('makerStatus').textContent),null,{timeout:60000})
 const said=await p.textContent('#makerStatus');must(/ 120 BPM/.test(said),'Expected 120 BPM, it said: '+said)
 await p.click('#makeVideo');await p.click('#formatRow button[value=square]')
 await p.evaluate(()=>{stage.studio.choice.length='0.5'})
 const saved=p.waitForEvent('download',{timeout:150000});await p.click('#render')
 const file=fs.readFileSync(await (await saved).path());must(file.length>50000&&file.toString('latin1',4,8)==='ftyp','The MP4 is broken')
 await p.waitForFunction(()=>document.getElementById('resultVideo').readyState>0,null,{timeout:20000})
 const v=await p.evaluate(()=>{const v=document.getElementById('resultVideo');return [v.videoWidth,v.videoHeight,v.duration]})
 must(v[0]===1080&&v[1]===1080&&Math.abs(v[2]-.5)<.1,'Unexpected video '+v)
 must(!p.problems.length,p.problems.join('; '));await p.close()
})
await site.close();console.log(failed?failed+' failed':'all good');process.exit(failed?1:0)
