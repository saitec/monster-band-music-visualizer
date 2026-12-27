// Laser, lamp and fog colours for the left and right fog machines.
const ramp=(a,b,c)=>[a,b,c,a,c,b]
export const palettes=[
 {name:'Dayglow',rays:[[0x22dfff,0x52ffec,0x4cbaff,0x2deaff,0x47ffcc,0x2bddff],[0xff267f,0xff6396,0xff316c,0xff52c6,0xff3989,0xff6383]],
  gain:[2,2.68],lamp:[0x58faff,0xff63aa],mist:[0xc9e8ff,0xffd4eb],carpet:[0xaacdfb,0xffcce2]},
 {name:'Sunset',rays:[ramp(0xff8a1f,0xffb347,0xff6a2b),ramp(0xff2fa0,0xff5cc0,0xe03cff)],
  gain:[2.3,2.5],lamp:[0xffa14a,0xff5cc0],mist:[0xffdfc4,0xffd0ee],carpet:[0xffd3b0,0xf3c4ff]},
 {name:'Slime',rays:[ramp(0x5dff3a,0xa8ff4a,0x2bff83),ramp(0x9a3cff,0xb06bff,0x6f4bff)],
  gain:[1.9,2.9],lamp:[0x9bff6a,0xb084ff],mist:[0xd8ffd0,0xe0d2ff],carpet:[0xbdf7c2,0xd4c3ff]},
 {name:'Deep sea',rays:[ramp(0x2f6bff,0x4f92ff,0x3a4dff),ramp(0x1fffc8,0x5bffe0,0x2bf0ff)],
  gain:[3,1.95],lamp:[0x6f9bff,0x6bffe0],mist:[0xcad8ff,0xcffff4],carpet:[0xaec4ff,0xb8f4ec]},
 {name:'Lava',rays:[ramp(0xff2b2b,0xff5a36,0xff1f55),ramp(0xffa51f,0xffcf4a,0xff8420)],
  gain:[2.8,2.1],lamp:[0xff6a55,0xffc260],mist:[0xffd2c9,0xffe6c2],carpet:[0xffbfb8,0xffdcb0]},
 {name:'Candy',rays:[ramp(0xff4fd0,0xff86e4,0xff3aa6),ramp(0xffe14a,0xfff08a,0xffc93a)],
  gain:[2.4,1.9],lamp:[0xff8ae0,0xffe97a],mist:[0xffd6f3,0xfff6cf],carpet:[0xffc4ea,0xfff0bd]}
]
// Cross-fade over the last half second before each change.
export function paletteAt(marks,t){
 if(!marks?.length)return [0,0,0]
 let i=0;while(i<marks.length-1&&marks[i+1][0]<=t)i++
 const next=marks[i+1],u=next?Math.max(0,1-(next[0]-t)/.4):0
 return [marks[i][1],next?next[1]:marks[i][1],u]
}
