// Take every picture in docs/ from the built site: npm run screenshots
import fs from 'node:fs'
import {openSite} from './site.mjs'
const site=await openSite(),shot=(p,name)=>p.screenshot({path:'docs/'+name+'.jpg',type:'jpeg',quality:88})
// The controls
const desk=await site.page({viewport:{width:1440,height:900}},'quality=low')
await desk.click('#makeVideo');await desk.waitForTimeout(700);await shot(desk,'make-video');await desk.click('#makeClose')
await desk.click('#toggle');await desk.click('#tab-lights');await desk.selectOption('#colours','2');await desk.waitForTimeout(900);await shot(desk,'lights');await desk.close()
const phone=await site.page({viewport:{width:390,height:844},deviceScaleFactor:2},'quality=low')
await phone.waitForTimeout(500);await shot(phone,'phone');await phone.click('#makeVideo');await phone.waitForTimeout(700);await shot(phone,'phone-make-video');await phone.close()
// The show, at full quality
const show=await site.page({viewport:{width:1280,height:720}},'quality=full')
await show.evaluate(()=>{stage.capture.hold(true);for(const id of ['maker','desk','deck'])document.getElementById(id).style.display='none'})
for(const [name,time,palette,w,h] of [['show-chorus',40.6,0,1600,900],['show-lava',131,4,1600,900],['show-candy',55.4,5,1600,900],['show-deep-sea',138,3,1600,900],['og',130.2,1,1200,630]]){
 const data=await show.evaluate(([time,palette,w,h])=>{
  const c=stage.capture;c.shape([w,h]);c.begin(w,h);stage.stageFX.palette=palette
  for(let i=0;i<3;i++)c.frame(time,30)
  return c.canvas.toDataURL('image/jpeg',.88)
 },[time,palette,w,h])
 fs.writeFileSync(name==='og'?'public/og.jpg':'docs/'+name+'.jpg',Buffer.from(data.split(',')[1],'base64'))
 console.log(name)
}
await site.close()
