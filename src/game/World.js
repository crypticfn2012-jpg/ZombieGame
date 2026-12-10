import * as THREE from "three";

const ROOM_DATA = [
  { id:"start", name:"SECURITY CHECKPOINT", x:0, z:0, color:0x9a9b83, doors:["start-lab","start-storage","start-medical"] },
  { id:"lab", name:"DECONTAMINATION", x:0, z:-22, color:0x9b987e, doors:["start-lab","lab-arena"] },
  { id:"storage", name:"SUPPLY DEPOT", x:22, z:0, color:0xa68b63, doors:["start-storage","storage-research"] },
  { id:"medical", name:"INFIRMARY", x:-22, z:0, color:0x8caa9b, doors:["start-medical","medical-power"] },
  { id:"power", name:"GENERATOR HALL", x:-22, z:-22, color:0xb08c56, doors:["medical-power","power-testing"] },
  { id:"research", name:"BIOLOGY LAB", x:22, z:-22, color:0x829a8b, doors:["storage-research","research-pap"] },
  { id:"testing", name:"OBSERVATION WARD", x:-22, z:-44, color:0x9b8272, doors:["power-testing","testing-arena"] },
  { id:"pap", name:"REACTOR CHAMBER", x:22, z:-44, color:0x9a9a78, doors:["research-pap","pap-arena"] },
  { id:"arena", name:"CORE ACCESS", x:0, z:-44, color:0x938b7b, doors:["lab-arena","testing-arena","pap-arena"] }
];

const DOOR_DATA = [
  { id:"start-lab", a:"start", b:"lab", cost:650, axis:"z" },
  { id:"start-storage", a:"start", b:"storage", cost:850, axis:"x" },
  { id:"start-medical", a:"start", b:"medical", cost:850, axis:"x" },
  { id:"lab-arena", a:"lab", b:"arena", cost:1250, axis:"z" },
  { id:"storage-research", a:"storage", b:"research", cost:1000, axis:"z" },
  { id:"medical-power", a:"medical", b:"power", cost:1000, axis:"z" },
  { id:"power-testing", a:"power", b:"testing", cost:1350, axis:"z" },
  { id:"research-pap", a:"research", b:"pap", cost:1450, axis:"z" },
  { id:"testing-arena", a:"testing", b:"arena", cost:1600, axis:"x" },
  { id:"pap-arena", a:"pap", b:"arena", cost:1850, axis:"x" }
];

const toonRamp = new THREE.DataTexture(new Uint8Array([48,48,48,255,126,126,126,255,226,226,226,255]),3,1,THREE.RGBAFormat);
toonRamp.minFilter=THREE.NearestFilter; toonRamp.magFilter=THREE.NearestFilter; toonRamp.generateMipmaps=false; toonRamp.needsUpdate=true;

const surfacePixels=new Uint8Array(16*4);
for(let i=0;i<16;i++){const shade=(i%4===0||Math.floor(i/4)%2===0)?218:244;surfacePixels.set([shade,shade,shade,255],i*4);}
const surfaceTexture=new THREE.DataTexture(surfacePixels,4,4,THREE.RGBAFormat);
surfaceTexture.wrapS=THREE.RepeatWrapping;surfaceTexture.wrapT=THREE.RepeatWrapping;
surfaceTexture.magFilter=THREE.NearestFilter;surfaceTexture.minFilter=THREE.NearestFilter;
surfaceTexture.repeat.set(5,5);surfaceTexture.colorSpace=THREE.SRGBColorSpace;surfaceTexture.needsUpdate=true;

export class FacilityWorld {
  constructor(scene) {
    this.scene = scene;
    this.rooms = new Map(ROOM_DATA.map(r => [r.id, { ...r }]));
    this.doors = [];
    this.interactables = [];
    this.colliders = [];
    this.spawnPoints = [];
    this.windows = [];
    this.radiationZones=[];
    this.roomLights=[];
    this.propMaterials=new Map();
    this.powerOn = false;
    this.machineRefs = {};
    this.textures=this.makeTextures();
    this.materials = {
      wall: new THREE.MeshStandardMaterial({color:0xbab4a4,map:this.textures.concrete,roughness:0.94}),
      darkWall: this.mat(0x1b272e, 0.9, 0.1),
      floor: new THREE.MeshStandardMaterial({color:0x8c8980,map:this.textures.floor,roughness:0.96}),
      trim: this.mat(0x758286, 0.75, 0.08),
      metal: this.mat(0x6f7c7d, 0.62, 0.3),
      black: this.mat(0x11191e, 0.45, 0.45),
      cyan: this.mat(0x38d9dc, 0.35, 0.18, 0x0c6267),
      amber: this.mat(0xffb34f, 0.4, 0.18, 0x71421c),
      red: this.mat(0xd94c48, 0.5, 0.15, 0x5b100e),
      glass: new THREE.MeshStandardMaterial({ color:0x6ac6d0, roughness:0.15, metalness:0.25, transparent:true, opacity:0.22 }),
      wood: new THREE.MeshStandardMaterial({color:0x9b7854,map:this.textures.wood,roughness:0.88}),
      chalk: this.mat(0xe4dfc9,0.95,0),
      paint: this.mat(0x68786a,0.9,0.02),
      rust: this.mat(0x704b36,0.95,0.05),
      tile: new THREE.MeshStandardMaterial({color:0xaaa797,map:this.textures.tile,roughness:0.9})
    };
    this.build();
  }

  makeTextures() {
    const make=(kind,base,repeatX=2,repeatY=2)=>{
      const size=32,data=new Uint8Array(size*size*4);
      let seed=kind==="wood"?9173:kind==="floor"?1729:kind==="tile"?4817:7727;
      const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
      const rgb=[(base>>16)&255,(base>>8)&255,base&255];
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        let n=(rand()-0.5)*(kind==="concrete"?38:kind==="wood"?28:18);
        if(kind==="concrete"&&y%8===0)n-=18;
        if(kind==="concrete"&&x%16===0&&y%8<2)n-=12;
        if(kind==="wood"){
          if(x%8===0)n-=34;
          if(y%11===0)n-=10;
          if((x+y*3)%29===0)n+=20;
        }
        if(kind==="floor"&&(x%8===0||y%8===0))n-=30;
        if(kind==="tile"&&(x%16===0||y%16===0))n-=35;
        const i=(y*size+x)*4;
        for(let c=0;c<3;c++)data[i+c]=Math.max(0,Math.min(255,Math.round(rgb[c]+n)));
        data[i+3]=255;
      }
      const tex=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
      tex.wrapS=THREE.RepeatWrapping;tex.wrapT=THREE.RepeatWrapping;
      tex.repeat.set(repeatX,repeatY);tex.magFilter=THREE.NearestFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps=true;tex.colorSpace=THREE.SRGBColorSpace;tex.needsUpdate=true;
      return tex;
    };
    return {
      concrete:make("concrete",0x999589,2,1),
      wood:make("wood",0x9a7048,1,2),
      floor:make("floor",0x77766d,4,4),
      tile:make("tile",0x99988c,4,4)
    };
  }

  makeRoomSignTexture(title) {
    if(typeof document==="undefined") return this.textures.concrete;
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=96;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#171d18";ctx.fillRect(0,0,512,96);
    ctx.fillStyle="#b58e51";ctx.fillRect(0,0,7,96);
    ctx.fillStyle="#d8d1bb";ctx.font="bold 38px 'Barlow Condensed',Arial,sans-serif";
    ctx.textBaseline="middle";ctx.fillText(title,24,42,460);
    ctx.fillStyle="#b18c55";ctx.font="14px monospace";ctx.fillText("NORTHSTAR   /   SUBLEVEL 07",25,78);
    ctx.fillStyle="#b15f46";ctx.fillRect(476,15,18,18);
    return new THREE.CanvasTexture(canvas);
  }

  makeChalkTexture(item,weaponId) {
    if(typeof document==="undefined") return this.textures.concrete;
    const canvas=document.createElement("canvas");
    canvas.width=512;canvas.height=256;
    const ctx=canvas.getContext("2d");
    ctx.clearRect(0,0,512,256);
    ctx.strokeStyle="rgba(226,222,205,.94)";
    ctx.fillStyle="rgba(226,222,205,.94)";
    ctx.lineWidth=4.2;ctx.lineCap="round";ctx.lineJoin="round";
    ctx.setLineDash([]);
    ctx.font="bold 24px 'DM Mono',monospace";
    ctx.fillText(item.name.toUpperCase(),18,32,470);
    const line=(points,close=false)=>{
      ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      if(close)ctx.closePath();
      ctx.stroke();
    };
    const rect=(x,y,w,h)=>ctx.strokeRect(x,y,w,h);
    const circle=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();};
    const gun=weaponId;
    // Each purchase has its own recognisable profile, drawn as imperfect chalk rather than a shared icon.
    if(gun==="pistol") {
      line([[66,105],[118,105],[145,94],[270,94],[292,103],[333,103],[333,119],[284,119],[270,128],[164,128],[145,118],[111,118],[111,150],[88,158],[72,149],[78,120],[66,120]]);
      line([[164,128],[169,174],[207,174],[213,128]]);
      line([[184,94],[184,84],[244,84],[244,94]]);
      line([[289,103],[350,103],[350,117],[289,117]]);
      line([[114,119],[114,137],[99,142]]);
    } else if(gun==="revolver") {
      line([[48,108],[142,108],[166,96],[285,96],[319,106],[378,106],[378,119],[316,119],[285,128],[169,128],[142,118],[101,118],[104,158],[83,166],[61,154],[70,119]]);
      circle(210,112,24);circle(210,112,15);
      for(let i=0;i<6;i++){const t=i*Math.PI/3;circle(210+Math.cos(t)*16,112+Math.sin(t)*16,3.5);}
      line([[183,91],[183,80],[253,80],[253,91]]);
      line([[288,105],[389,105]]);
    } else if(gun==="rifle"||gun==="burst"||gun==="tactical"||gun==="experimental") {
      line([[35,113],[100,113],[126,98],[310,98],[337,105],[415,105],[468,111],[468,121],[414,121],[337,117],[310,128],[134,128],[100,120],[35,120],[35,113]]);
      line([[76,114],[60,91],[91,91],[111,113]]);
      line([[128,128],[137,178],[177,178],[184,128]]);
      line([[231,128],[238,163],[270,163],[279,128]]);
      line([[185,98],[185,81],[285,81],[285,98]]);
      line([[204,81],[204,69],[265,69],[265,81]]);
      line([[313,98],[313,88],[340,88],[340,98]]);
      line([[418,105],[418,94],[468,94]]);
      if(gun==="burst") {line([[218,69],[235,61],[252,69]]);line([[292,102],[292,124]]);}
      if(gun==="tactical") {line([[157,128],[164,174],[190,174],[194,128]]);line([[290,98],[290,87],[321,87]]);}
      if(gun==="experimental") {rect(235,92,62,39);line([[246,102],[286,121]]);line([[286,102],[246,121]]);}
    } else if(gun==="smg"||gun==="heavySmg") {
      line([[58,110],[116,110],[139,99],[296,99],[320,108],[410,108],[410,120],[319,120],[296,130],[141,130],[116,121],[58,121],[58,110]]);
      line([[78,110],[70,91],[102,91],[118,110]]);
      line([[150,130],[157,174],[194,174],[200,130]]);
      line([[219,99],[219,83],[273,83],[273,99]]);
      if(gun==="heavySmg") {
        circle(248,148,33);circle(248,148,25);line([[215,148],[281,148]]);
      } else {
        line([[234,130],[241,161],[273,161],[279,130]]);
      }
      line([[300,99],[300,89],[329,89]]);
    } else if(gun==="shotgun"||gun==="autoShotgun") {
      line([[38,111],[120,111],[147,99],[340,99],[369,106],[463,106],[463,121],[368,121],[340,130],[149,130],[120,120],[38,120],[38,111]]);
      line([[61,111],[52,91],[98,91],[118,111]]);
      line([[157,130],[164,175],[207,175],[214,130]]);
      line([[231,130],[239,159],[273,159],[281,130]]);
      line([[172,139],[172,153],[309,153],[309,139]]);
      if(gun==="autoShotgun") {rect(188,84,72,13);line([[201,84],[201,72],[246,72],[246,84]]);}
      else {line([[180,99],[180,87],[321,87],[321,99]]);}
      line([[346,99],[346,88],[369,88]]);
    } else if(gun==="sniper") {
      line([[25,115],[107,115],[139,101],[342,101],[365,108],[480,108],[480,119],[365,119],[342,130],[142,130],[107,121],[25,121],[25,115]]);
      line([[52,115],[39,92],[92,92],[112,115]]);
      line([[147,130],[155,176],[194,176],[202,130]]);
      line([[221,130],[231,158],[261,158],[270,130]]);
      rect(188,75,116,18);rect(202,67,87,8);
      line([[245,67],[245,58],[258,58]]);
      line([[303,84],[328,84],[328,101]]);
      line([[426,108],[480,108]]);
    } else if(gun==="launcher") {
      line([[35,103],[100,103],[120,92],[414,92],[445,101],[475,101],[475,137],[445,137],[414,146],[120,146],[100,135],[35,135],[35,103]]);
      line([[60,103],[54,85],[103,85],[122,103]]);
      line([[144,146],[151,183],[190,183],[197,146]]);
      line([[252,146],[261,176],[292,176],[300,146]]);
      rect(174,82,195,74);
      line([[197,82],[197,68],[345,68],[345,82]]);
      line([[414,92],[414,146]]);
      line([[445,101],[445,137]]);
    } else {
      // Fallback for future weapon additions: a simple rifle profile, not a blank generic board.
      line([[40,112],[125,112],[150,99],[340,99],[390,108],[468,108],[468,122],[390,122],[340,131],[150,131],[125,121],[40,121],[40,112]]);
      line([[160,131],[168,174],[204,174],[211,131]]);
      line([[230,99],[230,81],[290,81],[290,99]]);
    }
    ctx.font="bold 27px 'DM Mono',monospace";
    ctx.fillText(item.price.toLocaleString("en-GB")+" CR",365,231);
    ctx.font="13px 'DM Mono',monospace";
    ctx.fillText("WALL PURCHASE",18,231);
    ctx.font="11px 'DM Mono',monospace";
    ctx.fillText("NORTHSTAR ARMOURY",18,249);
    // A few broken strokes and dust flecks make the outlines read as hand-marked chalk.
    ctx.globalAlpha=0.42;ctx.lineWidth=1.4;
    for(let i=0;i<24;i++){
      const x=18+(i*83)%475,y=45+(i*47)%168;
      ctx.fillRect(x,y,1.5,1.5);
    }
    ctx.globalAlpha=1;
    return new THREE.CanvasTexture(canvas);
  }

  mat(color, roughness=0.8, metalness=0.1, emissive=0x000000) {
    return new THREE.MeshToonMaterial({ color, gradientMap:toonRamp, emissive, emissiveIntensity: emissive ? 0.3 : 0 });
  }

  box(parent, x, y, z, sx, sy, sz, material, extra={}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
    mesh.position.set(x,y,z);
    mesh.castShadow = extra.castShadow ?? true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  addCollider(x,z,sx,sz,kind="solid") {
    this.colliders.push({ x,z,sx,sz,kind });
  }

  build() {
    this.scene.background = new THREE.Color(0x101311);
    this.scene.fog = new THREE.FogExp2(0x101311, 0.008);
    const hemi = new THREE.HemisphereLight(0xc7c0ad, 0x24201a, 0.72);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xd9c8a8, 1.05);
    key.position.set(-24, 34, 18);
    key.castShadow = false;
    key.shadow.mapSize.set(512,512);
    key.shadow.camera.left = -70; key.shadow.camera.right = 70;
    key.shadow.camera.top = 30; key.shadow.camera.bottom = -75;
    key.shadow.bias = -0.00035;
    this.scene.add(key);
    const fill = new THREE.PointLight(0xd2a86d, 1.8, 34, 2);
    fill.position.set(0, 4, -22);
    this.scene.add(fill);
    this.buildExterior();
    for (const room of ROOM_DATA) this.buildRoom(room);
    for (const link of DOOR_DATA) this.buildDoor(link);
    this.buildProps();
    this.buildHazards();
    this.buildMachines();
    this.buildAmbientDetails();
    this.spawnPoints = this.windows.map(win=>({room:win.roomId,x:win.outside.x,z:win.outside.z,window:win}));
    this.baseColliders = this.colliders.filter(c=>!c.door).map(c=>({...c}));
  }

  buildExterior() {
    const ground=this.mat(0x222c30,0.96,0.02);
    const fence=this.mat(0x3d4a4e,0.75,0.18);
    const concrete=this.mat(0x566166,0.9,0.02);
    const hazard=this.mat(0xb38b4e,0.72,0.08);
    this.box(this.scene,0,-0.94,-22,108,0.22,112,ground,{castShadow:false});
    // A fenced service yard surrounds the nine-room research facility.
    for(const x of [-46,46]) {
      this.box(this.scene,x,2.2,-22,0.35,4.4,104,fence,{castShadow:false});
      for(let z=-70;z<=26;z+=8)this.box(this.scene,x,2.2,z,0.65,4.6,0.65,concrete,{castShadow:false});
    }
    for(const z of [-74,30]) {
      this.box(this.scene,0,2.2,z,92,4.4,0.35,fence,{castShadow:false});
      for(let x=-44;x<=44;x+=8)this.box(this.scene,x,2.2,z,0.65,4.6,0.65,concrete,{castShadow:false});
    }
    // A few low voxel cargo stacks make the perimeter feel like a real compound.
    for(const [x,z,w,d,c] of [[-38,-60,8,4,0x435158],[37,-56,7,4,0x4b5557],[-38,15,7,5,0x46545a],[37,17,8,4,0x3d4e55]]) {
      this.box(this.scene,x,1.2,z,w,2.4,d,this.mat(c),{castShadow:false});
      this.box(this.scene,x,2.45,z,w+0.08,0.12,d+0.08,hazard,{castShadow:false});
    }
    // Simple square floodlight pylons at the outer corners.
    for(const [x,z] of [[-43,-70],[43,-70],[-43,26],[43,26]]) {
      this.box(this.scene,x,3,z,0.65,6,0.65,concrete,{castShadow:false});
      this.box(this.scene,x,6.15,z,1.7,0.22,0.8,this.materials.amber,{castShadow:false});
      const light=new THREE.PointLight(0xffc777,2.2,22,2);
      light.position.set(x,5.8,z);this.scene.add(light);
    }
  }

  hasDoorAt(room, side) {
    return room.doors.some(id => {
      const link = DOOR_DATA.find(d => d.id === id);
      if (!link) return false;
      const otherId = link.a === room.id ? link.b : link.a;
      const other = this.rooms.get(otherId);
      if (side === "north") return other.z < room.z;
      if (side === "south") return other.z > room.z;
      if (side === "east") return other.x > room.x;
      return other.x < room.x;
    });
  }

  buildRoom(room) {
    const group = new THREE.Group();
    group.position.set(room.x,0,room.z);
    group.userData.roomId = room.id;
    this.scene.add(group);
    const floorMat=room.id==="medical"||room.id==="lab"?this.materials.tile:this.materials.floor;
    this.box(group,0,-0.42,0,18,0.8,18,floorMat);
    this.box(group,0,4.9,0,18,0.35,18,this.materials.darkWall,{castShadow:false});
    this.box(group,0,0.11,-8.56,17.8,0.16,0.08,this.materials.paint,{castShadow:false});
    this.box(group,0,0.11,8.56,17.8,0.16,0.08,this.materials.paint,{castShadow:false});
    this.box(group,0,0.04,-8.8,18,0.3,0.35,this.materials.trim);
    this.box(group,0,0.04,8.8,18,0.3,0.35,this.materials.trim);
    const windowSide=["south","east","west","north"].find(side=>!this.hasDoorAt(room,side));
    room.windowSide=windowSide;
    this.buildWallEdge(group,room,"north",this.hasDoorAt(room,"north"),windowSide==="north");
    this.buildWallEdge(group,room,"south",this.hasDoorAt(room,"south"),windowSide==="south");
    this.buildWallEdge(group,room,"east",this.hasDoorAt(room,"east"),windowSide==="east");
    this.buildWallEdge(group,room,"west",this.hasDoorAt(room,"west"),windowSide==="west");

    // Heavy concrete corner piers and overhead service beams give rooms real architectural structure.
    for(const x of [-8.35,8.35]) for(const z of [-8.35,8.35]) {
      this.box(group,x,2.45,z,0.62,4.9,0.62,this.materials.darkWall,{castShadow:false});
      this.box(group,x,2.35,z,0.72,0.16,0.72,this.materials.metal,{castShadow:false});
      this.box(group,x,4.45,z,0.7,0.12,0.7,this.materials.trim,{castShadow:false});
    }
    for(const z of [-6.2,6.2]) {
      this.box(group,0,4.62,z,16.7,0.22,0.32,this.materials.darkWall,{castShadow:false});
      this.box(group,0,4.48,z,16.7,0.08,0.36,this.materials.metal,{castShadow:false});
    }
    for(const x of [-6.2,6.2]) this.box(group,x,4.62,0,0.32,0.22,16.7,this.materials.darkWall,{castShadow:false});

    const stripe=room.id==="power"||room.id==="pap"?this.materials.amber:this.materials.paint;
    this.box(group,0,0.012,-7.7,12.5,0.025,0.11,stripe,{castShadow:false});
    this.box(group,0,0.012,7.7,12.5,0.025,0.11,stripe,{castShadow:false});
    for(const x of [-7.5,7.5]) this.box(group,x,0.014,0,0.11,0.028,12.5,stripe,{castShadow:false});

    const lightColor=room.id==="medical"?0xd8dfcf:room.id==="power"?0xffc477:room.id==="pap"?0xb4c9c6:0xd5cbb2;
    if(room.id==="start"||room.id==="power"||room.id==="pap") {
      const light=new THREE.PointLight(lightColor,room.id==="start"?2.2:0.72,room.id==="start"?19:13,2);
      light.position.set(0,3.7,0);group.add(light);this.roomLights.push({light,roomId:room.id});
    }
    this.box(group,0,4.68,0,3.8,0.18,1.25,this.materials.darkWall,{castShadow:false});
    const diffuser=new THREE.MeshStandardMaterial({color:0xd8d5c4,emissive:0x9d9278,emissiveIntensity:0.22,roughness:0.55});
    this.box(group,-0.82,4.79,0,1.18,0.035,0.78,diffuser,{castShadow:false});
    this.box(group,0.82,4.79,0,1.18,0.035,0.78,diffuser,{castShadow:false});

    this.box(group,0,3.65,-8.55,5.8,0.92,0.22,this.materials.darkWall,{castShadow:false});
    const signTexture=this.makeRoomSignTexture(room.name);
    const signFace=new THREE.Mesh(new THREE.PlaneGeometry(5.45,0.78),new THREE.MeshBasicMaterial({map:signTexture,toneMapped:false}));
    signFace.position.set(0,3.65,-8.42);signFace.renderOrder=3;group.add(signFace);
    if(room.id==="start") {
      this.box(group,0,0.6,0,2.7,1.2,2.7,this.materials.darkWall);
      this.box(group,0,1.28,0,2.2,0.16,2.2,this.materials.trim);
    }
  }
  buildWallEdge(group, room, side, hasDoor, hasWindow=false) {
    const material=this.materials.wall;
    const half=9,height=5,thickness=0.7;
    const opening=hasDoor?4.2:0;
    const windowWidth=3.4;
    const windowBottom=0.82;
    const windowTop=3.15;
    const makeWindow=()=>{
      const normal=side==="north"?{x:0,z:-1}:side==="south"?{x:0,z:1}:side==="east"?{x:1,z:0}:{x:-1,z:0};
      const x=room.x+(side==="east"?9:side==="west"?-9:0);
      const z=room.z+(side==="south"?9:side==="north"?-9:0);
      const win={id:room.id+"-window",roomId:room.id,side,x,z,normal,
        outside:{x:x+normal.x*7.5,z:z+normal.z*7.5},
        approach:{x:x+normal.x*0.85,z:z+normal.z*0.85},
        inside:{x:x-normal.x*1.8,z:z-normal.z*1.8}};
      this.windows.push(win);
      const sill=this.mat(0x66747a,0.75,0.2), board=this.mat(0x76563e,0.92,0.02), frame=this.materials.darkWall;
      if(side==="north"||side==="south") {
        this.addCollider(x,z,windowWidth,0.8,"window");
        this.box(group,0,windowBottom/2,side==="north"?-half:half,windowWidth,windowBottom,thickness,sill);
        this.box(group,0,(height+windowTop)/2,side==="north"?-half:half,windowWidth,height-windowTop,thickness,material);
        this.box(group,-(windowWidth/2+ (18-windowWidth)/4),height/2,side==="north"?-half:half,(18-windowWidth)/2,height,thickness,material);
        this.box(group,(windowWidth/2+ (18-windowWidth)/4),height/2,side==="north"?-half:half,(18-windowWidth)/2,height,thickness,material);
        this.box(group,0,windowBottom+0.04,side==="north"?-half:half,windowWidth+0.25,0.12,0.95,frame);
        for(let i=0;i<3;i++) this.box(group,-1.05+i*1.05,1.65,side==="north"?-half+0.12:half-0.12,0.12,0.12,0.42,board,{castShadow:false});
        this.addCollider(room.x-(windowWidth/2+(18-windowWidth)/4),z,(18-windowWidth)/2,0.8);
        this.addCollider(room.x+(windowWidth/2+(18-windowWidth)/4),z,(18-windowWidth)/2,0.8);
      } else {
        this.addCollider(x,z,0.8,windowWidth,"window");
        this.box(group,side==="west"?-half:half,windowBottom/2,0,thickness,windowBottom,windowWidth,sill);
        this.box(group,side==="west"?-half:half,(height+windowTop)/2,0,thickness,height-windowTop,windowWidth,material);
        this.box(group,side==="west"?-half:half,height/2,-(windowWidth/2+(18-windowWidth)/4),thickness,height,(18-windowWidth)/2,material);
        this.box(group,side==="west"?-half:half,height/2,(windowWidth/2+(18-windowWidth)/4),thickness,height,(18-windowWidth)/2,material);
        this.box(group,side==="west"?-half:half,windowBottom+0.04,0,0.95,0.12,windowWidth+0.25,frame);
        for(let i=0;i<3;i++) this.box(group,side==="west"?-half+0.12:half-0.12,1.65,-1.05+i*1.05,0.42,0.12,0.12,board,{castShadow:false});
        this.addCollider(x,room.z-(windowWidth/2+(18-windowWidth)/4),0.8,(18-windowWidth)/2);
        this.addCollider(x,room.z+(windowWidth/2+(18-windowWidth)/4),0.8,(18-windowWidth)/2);
      }
    };
    if(hasWindow&&!hasDoor) { makeWindow(); return; }
    if(side==="north"||side==="south") {
      const z=side==="north"?-half:half;
      if(hasDoor) {
        const segment=(18-opening)/2;
        this.box(group,-(opening/2+segment/2),height/2,z,segment,height,thickness,material);
        this.box(group,(opening/2+segment/2),height/2,z,segment,height,thickness,material);
        this.addCollider(room.x-(opening/2+segment/2),room.z+(side==="north"?-9:9),segment,0.8);
        this.addCollider(room.x+(opening/2+segment/2),room.z+(side==="north"?-9:9),segment,0.8);
      } else {
        this.box(group,0,height/2,z,18,height,thickness,material);
        this.addCollider(room.x,room.z+(side==="north"?-9:9),18,0.8);
      }
    } else {
      const x=side==="west"?-half:half;
      if(hasDoor) {
        const segment=(18-opening)/2;
        this.box(group,x,height/2,-(opening/2+segment/2),thickness,height,segment,material);
        this.box(group,x,height/2,(opening/2+segment/2),thickness,height,segment,material);
        this.addCollider(room.x+(side==="west"?-9:9),room.z-(opening/2+segment/2),0.8,segment);
        this.addCollider(room.x+(side==="west"?-9:9),room.z+(opening/2+segment/2),0.8,segment);
      } else {
        this.box(group,x,height/2,0,thickness,height,18,material);
        this.addCollider(room.x+(side==="west"?-9:9),room.z,0.8,18);
      }
    }
  }
  buildDoor(link) {
    const a=this.rooms.get(link.a),b=this.rooms.get(link.b);
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
    const mesh=new THREE.Group();mesh.position.set(x,0,z);
    const alongZ=link.axis==="x";
    const wood=this.materials.wood, dark=this.materials.darkWall, metal=this.materials.metal;
    const post=(px,pz,sx,sz)=>this.box(mesh,px,1.95,pz,sx,3.9,sz,dark);
    if(alongZ){
      post(0,-2.18,0.46,0.42);post(0,2.18,0.46,0.42);
      this.box(mesh,0,3.95,0,0.48,0.28,4.65,metal);
      for(let i=0;i<8;i++){
        const zz=-1.75+i*0.5;
        this.box(mesh,0,1.88,zz,0.28,3.72,0.48,wood);
        this.box(mesh,0.16,1.88,zz,0.035,3.62,0.035,this.materials.rust,{castShadow:false});
      }
      for(const y of [0.65,2.95]){
        this.box(mesh,0.2,y,0,3.75,0.18,0.12,metal,{castShadow:false});
        this.box(mesh,-0.2,y,0,3.75,0.18,0.12,metal,{castShadow:false});
      }
      this.box(mesh,0,1.95,0,0.16,0.18,0.18,this.materials.amber,{castShadow:false});
    }else{
      post(-2.18,0,0.42,0.46);post(2.18,0,0.42,0.46);
      this.box(mesh,0,3.95,0,4.65,0.28,0.48,metal);
      for(let i=0;i<8;i++){
        const xx=-1.75+i*0.5;
        this.box(mesh,xx,1.88,0,0.48,3.72,0.28,wood);
        this.box(mesh,xx,1.88,0.16,0.035,3.62,0.035,this.materials.rust,{castShadow:false});
      }
      for(const y of [0.65,2.95]){
        this.box(mesh,0.0,y,0.2,0.12,0.18,3.75,metal,{castShadow:false});
        this.box(mesh,0.0,y,-0.2,0.12,0.18,3.75,metal,{castShadow:false});
      }
      this.box(mesh,0,1.95,0.2,0.18,0.18,0.16,this.materials.amber,{castShadow:false});
    }
    const lintel=this.box(mesh,0,4.28,0,alongZ?0.6:4.8,0.12,alongZ?4.8:0.6,this.materials.amber,{castShadow:false});
    lintel.userData.doorId=link.id;
    this.scene.add(mesh);
    const door={...link,x,z,mesh,panel:mesh,indicator:lintel,open:false,collider:true};
    this.doors.push(door);
    this.interactables.push({id:link.id,type:"door",name:"BOARDED SECURITY DOOR",description:"CLEAR THE BARRICADE",price:link.cost,position:new THREE.Vector3(x,1.5,z),mesh,ref:door});
    this.addDoorCollider(door);
    this.box(this.scene,x,-0.48,z,4.25,0.12,4.25,this.materials.floor,{castShadow:false});
  }
  addDoorCollider(door) {
    door.collider = true;
    if (door.axis === "x") this.colliders.push({ x:door.x,z:door.z,sx:0.7,sz:4.1,door:door.id,kind:"door" });
    else this.colliders.push({ x:door.x,z:door.z,sx:4.1,sz:0.7,door:door.id,kind:"door" });
  }

  openDoor(id) {
    const door = this.doors.find(d => d.id===id);
    if (!door || door.open) return false;
    door.open = true;
    door.mesh.visible = false;
    this.colliders = this.colliders.filter(c => c.door !== id);
    return true;
  }

  roomAt(position) {
    let best = "start", distance = Infinity;
    for (const room of this.rooms.values()) {
      const dx = position.x-room.x, dz = position.z-room.z;
      const d = dx*dx+dz*dz;
      if (d < distance) { distance=d; best=room.id; }
    }
    return best;
  }

  spawnWindows(openRooms=["start"]) { return this.windows.filter(win=>openRooms.includes(win.roomId)); }

  openRoomIds() {
    const seen = new Set(["start"]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const door of this.doors) {
        if (!door.open) continue;
        if (seen.has(door.a) && !seen.has(door.b)) { seen.add(door.b); changed=true; }
        if (seen.has(door.b) && !seen.has(door.a)) { seen.add(door.a); changed=true; }
      }
    }
    return [...seen];
  }

  route(from, to) {
    if (from===to) return [];
    const queue=[[from,[]]], seen=new Set([from]);
    while(queue.length) {
      const [room,path]=queue.shift();
      for (const door of this.doors) {
        if (!door.open) continue;
        const next=door.a===room ? door.b : door.b===room ? door.a : null;
        if (!next || seen.has(next)) continue;
        const nextPath=[...path,door];
        if(next===to) return nextPath;
        seen.add(next); queue.push([next,nextPath]);
      }
    }
    return null;
  }

  portalFor(door, fromRoom) {
    const toRoom = door.a===fromRoom ? door.b : door.a;
    return { x:door.x,z:door.z,toRoom };
  }

  addProp(roomId, x,z, sx,sy,sz,color, options={}) {
    const room=this.rooms.get(roomId);
    let material=color;
    if(typeof color==="number") {
      if(!this.propMaterials.has(color)) this.propMaterials.set(color,new THREE.MeshToonMaterial({color,gradientMap:toonRamp}));
      material=this.propMaterials.get(color);
    }
    const mesh=this.box(this.scene,room.x+x,sy/2,room.z+z,sx,sy,sz,material);
    if(options.collider!==false) this.addCollider(room.x+x,room.z+z,sx+0.25,sz+0.25);
    return mesh;
  }

  buildProps() {
    // SECURITY CHECKPOINT — reception desk, inspection barriers and a staffed control position.
    this.addProp("start",-5,-4,4.2,1.05,1.25,0x454b45);
    this.addProp("start",-5,-4.05,3.7,0.12,1.3,0x8c7958,{collider:false});
    this.addProp("start",5,5,0.42,1.5,5.8,0x4b514c,{collider:false});
    this.addProp("start",5,5,0.5,1.65,0.12,0x9b8156,{collider:false});
    this.addProp("start",-7,3,0.8,2.4,0.8,0x555a50,{collider:false});

    // DECONTAMINATION — paired wash-down frames and a drain channel.
    for(const x of [-5,5]) {
      this.addProp("lab",x,-1,0.18,3.35,0.18,0x6f7770,{collider:false});
      this.addProp("lab",x,0.68,0.18,0.18,0.18,0x6f7770,{collider:false});
      this.addProp("lab",x,0.5,0.18,0.12,0.12,0x9b8156,{collider:false});
    }
    this.addProp("lab",0,0,0.6,0.06,11,0x59635c,{collider:false});
    this.addProp("lab",0,-5,4.2,1.1,1.4,0x33413d);
    this.addProp("lab",0,-5,4.25,0.8,0.12,0.9,0x9a9b89,{collider:false});

    // SUPPLY DEPOT — two steel pallet racks with deliberately uneven stock.
    for(const x of [-7,7]) {
      this.addProp("storage",x,-1,0.42,3.4,5.8,0x515b57,{collider:false});
      for(const y of [0.55,1.65,2.75]) {
        this.addProp("storage",x,y,4.8,0.12,0.72,0x758078,{collider:false});
      }
      for(const [z,h,w] of [[-2.5,0.62,1.2],[0.1,0.82,1.45],[2.25,0.52,0.9]]) {
        this.addProp("storage",x,z,w,h,0.72,0x786044,{collider:false});
      }
    }
    this.addProp("storage",-2,5,2.1,1.5,2.2,0x6c553d);
    this.addProp("storage",-2,5,2.15,0.1,2.25,0xa17b4e,{collider:false});

    // INFIRMARY — two beds with frames, pillows and bedside equipment.
    for(const x of [-5,5]) {
      this.addProp("medical",x,0,2.5,0.48,4.4,0xaaa99a,{collider:false});
      this.addProp("medical",x,-1.8,2.5,0.58,0.22,0x586b64,{collider:false});
      this.addProp("medical",x,1.75,2.5,0.82,0.2,0x586b64,{collider:false});
      this.addProp("medical",x,1.05,2.5,0.18,0.26,0xb6b5a5,{collider:false});
      this.addProp("medical",x+1.65,-2.7,0.7,1.2,0.7,0x46534e,{collider:false});
    }

    // GENERATOR HALL — separate transformer cabinets and overhead cable trays.
    for(const z of [-5,5]) {
      this.addProp("power",-6,z,1.8,3.5,2.1,0x343e3b,{collider:false});
      this.addProp("power",-6,z,1.9,0.16,2.2,0x9a794d,{collider:false});
      this.addProp("power",-6,z,0.3,2.2,0.35,0x9b9b86,{collider:false});
      this.addProp("power",6,z,1.1,2.8,1.2,0x4c5550,{collider:false});
    }
    this.addProp("power",0,-7,0.35,0.35,3.8,0x68716a,{collider:false});
    this.addProp("power",0,-7,0.38,0.08,3.9,0xa37c4d,{collider:false});

    // BIOLOGY LAB — work islands and a sealed specimen tank.
    for(const x of [-5,5]) {
      this.addProp("research",x,0,2.5,1.05,3.7,0x4d5a54,{collider:false});
      this.addProp("research",x,0,2.55,0.08,3.8,0xa28a62,{collider:false});
      for(let i=0;i<3;i++) this.addProp("research",x-0.7+i*0.7,-0.45,0.2,0.18,0.24,0xb6b29c,{collider:false});
    }
    this.addProp("research",0,5,2.4,3.2,2.4,0x3a4945,{collider:false});
    this.addProp("research",0,5,2.42,2.8,2.1,0x55736b,{collider:false});
    this.addProp("research",0,5,2.44,0.12,2.15,0xa18c62,{collider:false});

    // OBSERVATION WARD — reinforced glass viewing bays with solid lower plinths.
    for(const x of [-6,6]) {
      this.addProp("testing",x,-1,0.48,1.25,5.2,0x485650,{collider:false});
      this.addProp("testing",x,0.68,0.52,2.2,5.25,0x61756e,{collider:false});
      this.addProp("testing",x,0.7,0.55,0.12,5.3,0xa28a62,{collider:false});
    }
    this.addProp("testing",0,-5,4.5,1.2,1.1,0x454e49,{collider:false});

    // REACTOR CHAMBER — four containment pylons around a low central reactor housing.
    this.addProp("pap",0,0,4.6,1.05,4.6,0x263a38,{collider:false});
    this.addProp("pap",0,0,4.1,0.12,4.1,0x9b8052,{collider:false});
    for(let i=0;i<4;i++) {
      const angle=i*Math.PI/2,x=Math.cos(angle)*5.7,z=Math.sin(angle)*5.7;
      this.addProp("pap",x,z,0.9,3.5,0.9,0x4d5b53,{collider:false});
      this.addProp("pap",x,z,1.02,0.14,1.02,0xa18b5e,{collider:false});
    }

    // CORE ACCESS — sparse cover and heavy structural supports; keep the combat floor open.
    for(const [x,z] of [[-6,-6],[6,-6],[-6,6],[6,6]]) {
      this.addProp("arena",x,z,1.15,3.9,1.15,0x424b46,{collider:false});
      this.addProp("arena",x,z,1.3,0.16,1.3,0x8b754f,{collider:false});
    }
    this.addProp("arena",0,0,3.2,0.5,3.2,0x353f3b,{collider:false});
  }
  buildHazards() {
    const glow=this.mat(0x9acb55,0.3,0,0x5d8c25);
    const stripe=this.mat(0xc49b53,0.7,0.05);
    const barrel=this.mat(0x65704a,0.85,0.1);
    for(const [roomId,x,z,radius] of [["research",-6,5,3.2],["pap",6,-5,3.4],["testing",0,5,2.8]]) {
      const room=this.rooms.get(roomId),wx=room.x+x,wz=room.z+z;
      this.radiationZones.push({roomId,x:wx,z:wz,radius});
      const pool=this.box(this.scene,wx,0.025,wz,3.2,0.045,2.4,glow,{castShadow:false});
      pool.material.transparent=true;pool.material.opacity=0.42;
      for(let i=0;i<3;i++){
        const bx=wx-1.4+i*1.4;
        this.box(this.scene,bx,0.9,wz+2.0,0.68,1.8,0.68,barrel,{castShadow:false});
        this.box(this.scene,bx,1.84,wz+2.0,0.72,0.08,0.72,stripe,{castShadow:false});
        this.box(this.scene,bx,0.95,wz+1.64,0.72,0.16,0.08,glow,{castShadow:false});
      }
      const lamp=new THREE.PointLight(0x9acb55,1.7,8,2);
      lamp.position.set(wx,1.8,wz);this.scene.add(lamp);
    }
  }

  restorePower() {
    this.powerOn=true;
    for(const entry of this.roomLights) entry.light.intensity=entry.roomId==="start"?5.2:4.1;
  }

  isInRadiation(position) {
    return this.radiationZones.some(zone=>Math.hypot(position.x-zone.x,position.z-zone.z)<zone.radius);
  }

  addMachine(id,type,name,roomId,x,z,color,cost,description) {
    const room=this.rooms.get(roomId);
    const group=new THREE.Group();
    group.position.set(room.x+x,0,room.z+z);
    this.scene.add(group);
    const base=new THREE.MeshToonMaterial({color:0x17252b,gradientMap:toonRamp});
    const shell=new THREE.MeshToonMaterial({color,gradientMap:toonRamp,emissive:color,emissiveIntensity:0.12});
    const metal=this.mat(0x56615d,0.72,0.42), dark=this.mat(0x172126,0.45,0.62);
    const glow=this.mat(color,0.3,0.35,color);
    const addBox=(x,y,z,sx,sy,sz,material)=>this.box(group,x,y,z,sx,sy,sz,material);
    const addCylinder=(x,y,z,radius,height,material,segments=12)=>{
      const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,segments),material);
      mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
    };
    if(type==="wallbuy") {
      addBox(0,1.7,0,2.9,2.35,0.22,this.materials.wood);
      addBox(0,1.7,0.13,2.65,2.12,0.06,this.materials.darkWall);
    } else if(type==="perk") {
      addBox(0,0.16,0,1.18,0.28,0.92,dark);
      addCylinder(0,1.02,0,0.52,1.62,shell,12);
      addCylinder(0,1.86,0,0.57,0.16,metal,12);
      addCylinder(0,1.94,0,0.48,0.12,glow,12);
      addBox(0,1.1,0.49,0.66,0.56,0.09,dark);
      addBox(0,1.1,0.55,0.52,0.39,0.035,glow);
      addBox(0,0.52,0.53,0.32,0.14,0.22,metal);
      addBox(0,0.4,0.62,0.18,0.12,0.16,glow);
      addBox(-0.42,0.82,0.25,0.08,0.5,0.08,metal);
      addBox(0.42,0.82,0.25,0.08,0.5,0.08,metal);
      addBox(0,0.22,0.48,0.72,0.07,0.06,glow);
    } else if(type==="pap") {
      addBox(0,0.48,0,1.95,0.78,1.5,dark);
      addBox(0,0.91,0,1.72,0.12,1.3,metal);
      addBox(0,1.16,-0.12,1.42,0.48,0.95,base);
      addBox(0,1.17,0.39,1.12,0.3,0.08,glow);
      addBox(0,1.48,-0.12,1.12,0.1,0.78,metal);
      for(const x of [-0.72,0.72]){
        addBox(x,1.2,-0.12,0.12,0.82,0.92,shell);
        addBox(x,1.68,-0.12,0.2,0.12,1.02,glow);
      }
      addCylinder(0,1.48,-0.12,0.31,0.12,glow,10);
      addBox(0,0.99,0.72,0.8,0.09,0.1,glow);
      for(const x of [-0.65,0.65]) addBox(x,0.12,0.48,0.18,0.22,0.18,metal);
    } else if(type==="mystery") {
      addBox(0,0.65,0,1.65,0.92,1.15,this.materials.wood);
      addBox(0,1.15,-0.02,1.72,0.2,1.22,metal);
      addBox(0,1.27,-0.02,1.56,0.08,1.08,shell);
      addBox(0,0.68,0.59,0.42,0.4,0.08,glow);
      for(const x of [-0.78,0.78]) for(const z of [-0.5,0.5]) addBox(x,0.67,z,0.12,1.0,0.12,metal);
      addBox(0,0.19,0,1.8,0.16,1.28,dark);
    } else if(type==="power") {
      addBox(0,1.0,0,1.5,1.9,0.72,base);
      addBox(0,1.0,0.39,1.25,1.55,0.08,metal);
      addBox(0,1.42,0.46,0.78,0.42,0.06,dark);
      addBox(0,1.42,0.51,0.58,0.22,0.035,glow);
      addBox(0.48,0.75,0.49,0.12,0.54,0.12,shell);
      addCylinder(0.48,0.49,0.55,0.09,0.18,metal,8);
      addBox(0.48,0.29,0.62,0.13,0.34,0.13,glow);
      for(const x of [-0.48,-0.24,0,0.24]) addBox(x,1.84,0.4,0.1,0.12,0.08,shell);
    } else if(type==="terminal" || type==="document") {
      addBox(0,0.68,0,1.12,1.3,0.72,base);
      addBox(0,1.48,0.15,1.0,0.56,0.12,metal);
      addBox(0,1.49,0.225,0.84,0.4,0.035,glow);
      addBox(0,0.98,0.42,0.88,0.12,0.08,shell);
      addBox(0,0.82,0.42,0.62,0.06,0.08,metal);
      addBox(0,0.12,0,1.35,0.18,0.92,dark);
    } else {
      addBox(0,0.8,0,1.35,1.6,1.0,base);
      addBox(0,1.72,0,1.15,0.3,0.9,shell);
      addBox(0,1.1,0.51,0.72,0.64,0.08,glow);
    }
    let light=null,rotor=null;
    if(type!=="wallbuy") {
      light=new THREE.PointLight(color,1.2,4.5);
      light.position.set(0,2,0);group.add(light);
      if(type==="perk" || type==="pap" || type==="mystery"){
        rotor=new THREE.Mesh(new THREE.TorusGeometry(type==="pap"?0.43:0.3,0.045,6,16),glow);
        rotor.rotation.x=Math.PI/2;rotor.position.set(0,type==="pap"?1.55:1.96,0);group.add(rotor);
      }
    }
    const obj={id,type,name,price:cost,description,position:new THREE.Vector3(room.x+x,1.3,room.z+z),mesh:group,rotor,roomId,active:false,light};
    this.interactables.push(obj);
    this.machineRefs[id]=obj;
    return obj;
  }

  addWallBuySilhouette(item,weaponId,color) {
    this.box(item.mesh,0,1.72,0,2.8,2.25,0.22,this.materials.wood,{castShadow:false});
    this.box(item.mesh,0,1.72,0.14,2.55,2.02,0.06,this.materials.darkWall,{castShadow:false});
    const chalkTexture=this.makeChalkTexture(item,weaponId);
    const chalkMaterial=new THREE.MeshBasicMaterial({map:chalkTexture,transparent:true,depthWrite:false,toneMapped:false});
    const preview=new THREE.Mesh(new THREE.PlaneGeometry(2.35,1.16),chalkMaterial);
    preview.position.set(0,1.77,0.205);preview.renderOrder=4;item.mesh.add(preview);
    this.box(item.mesh,0,0.48,0.2,2.15,0.055,0.04,this.mat(color),{castShadow:false});
  }
  buildMachines() {
    this.addMachine("jugger","perk","JUGGERNAUT", "medical", -5,-3,0xb4473e,2500,"INCREASE MAXIMUM HEALTH");
    this.addMachine("speed","perk","SPEED COLA", "storage",5,-4,0x31b76b,2000,"FASTER RELOADS");
    this.addMachine("quick","perk","QUICK REVIVE", "testing",5,-3,0x3e9fd1,1500,"FASTER RECOVERY");
    this.addMachine("double","perk","DOUBLE DAMAGE", "lab",-5,-3,0xd6a23b,3000,"INCREASE WEAPON DAMAGE");
    this.addMachine("stamina","perk","STAMIN-UP", "start",-6,5,0x8e6bd1,2000,"MOVE AND SPRINT FASTER");
    this.addMachine("deadshot","perk","DEADSHOT", "research",5,-3,0x4ab2aa,2500,"MORE CRITICAL DAMAGE");
    this.addMachine("mule","perk","MULE KICK", "power",5,-3,0xc18b48,3000,"CARRY THREE WEAPONS");
    const pap=this.addMachine("pack","pap","PACK-A-PUNCH","pap",0,0,0x28c9d2,5000,"UPGRADE YOUR HELD WEAPON");
    pap.mesh.scale.set(1.55,1.5,1.55);
    this.addMachine("power-switch","power","GENERATOR SWITCH","power",-5,3,0xffc35e,0,"RESTORE FACILITY POWER");
    const box=this.addMachine("mystery","mystery","MYSTERY CRATE","lab",5,3,0x8f5ce3,950,"RANDOM WEAPON / 950 CREDITS");
    box.mesh.scale.set(1.15,1.1,1.15);
    this.addMachine("terminal","terminal","ARCHIVE TERMINAL","research",-5,3,0x3ec9d2,0,"ACCESS CLASSIFIED FILE");
    this.addMachine("document-a","document","INCIDENT REPORT 07","start",-6,-5,0xd7ca9a,0,"COLLECT RESEARCH DOCUMENT");
    this.addMachine("document-b","document","SUBJECT R-09","testing",5,3,0xd7ca9a,0,"COLLECT RESEARCH DOCUMENT");
    this.addMachine("document-c","document","FINAL TRANSMISSION","arena",0,5,0xd7ca9a,0,"COLLECT RESEARCH DOCUMENT");
    const buys = [
      ["buy-rifle","rifle","SERVICE RIFLE","start",-5.5,"east",0x9b9a80,1200],
      ["buy-smg","smg","COMPACT SMG","storage",-4,"east",0xb7a05d,1400],
      ["buy-shotgun","shotgun","PUMP SHOTGUN","lab",4,"west",0xc18b48,1700],
      ["buy-burst","burst","BURST RIFLE","research",-4,"west",0x8e9d8c,1900],
      ["buy-sniper","sniper","TACTICAL DMR","testing",0,"west",0x9a9c90,2400],
      ["buy-launcher","launcher","GRENADE LAUNCHER","pap",-4,"east",0x8eab77,3200],
      ["buy-revolver","revolver","HEAVY REVOLVER","medical",0,"east",0x9c8167,1800],
      ["buy-tactical","tactical","TACTICAL CARBINE","storage",4,"east",0x758b7c,2300],
      ["buy-heavy-smg","heavySmg","DRUM SMG","power",4,"west",0xb09156,2000],
      ["buy-auto-shotgun","autoShotgun","BREACH AUTO SHOTGUN","arena",6,"north",0x9d644b,2600]
    ];
    for(const [id,weapon,name,roomId,offset,side,color,cost] of buys) {
      const room=this.rooms.get(roomId);
      const item=this.addMachine(id,"wallbuy",name,roomId,0,0,color,cost,"PURCHASE "+name);
      item.weapon=weapon;
      const mount={
        north:{x:room.x+offset,z:room.z-8.35,rotation:0},
        south:{x:room.x+offset,z:room.z+8.35,rotation:Math.PI},
        east:{x:room.x+8.35,z:room.z+offset,rotation:-Math.PI/2},
        west:{x:room.x-8.35,z:room.z+offset,rotation:Math.PI/2}
      }[side];
      item.mesh.position.set(mount.x,0,mount.z);
      item.mesh.rotation.y=mount.rotation;
      item.position.set(mount.x,1.3,mount.z);
      this.addWallBuySilhouette(item,weapon,color);
      item.mesh.scale.set(0.9,0.9,0.9);
    }
  }

  buildAmbientDetails() {
    const pipeMat=this.mat(0x53636a,0.4,0.7);
    for(const room of ROOM_DATA) {
      for(let i=0;i<4;i++) {
        this.box(this.scene,room.x-6+i*4,4.45,room.z-8,0.18,0.18,3.8,pipeMat,{castShadow:false});
      }
      const stripe=this.box(this.scene,room.x,0.015,room.z-8.35,17,0.025,0.12,this.materials.amber,{castShadow:false});
      stripe.material=this.mat(0x7a8a8c,0.65,0.15);
      for(let i=0;i<7;i++) {
        this.box(this.scene,room.x-7+i*2,0.012,room.z-7,0.035,0.02,0.035,this.materials.trim,{castShadow:false});
      }
    }
    // A marked service lane replaces the editor-like world grid.
    const road=this.mat(0x343633,0.98,0.01);
    this.box(this.scene,0,-0.79,-22,30,0.035,92,road,{castShadow:false});
    const lane=this.mat(0x9a8157,0.9,0.01);
    for(const x of [-12,12]) this.box(this.scene,x,-0.765,-22,0.12,0.025,84,lane,{castShadow:false});
  }

  reset() {
    this.powerOn=false;
    for(const entry of this.roomLights)entry.light.intensity=entry.roomId==="start"?3.2:0.85;
    this.colliders=this.baseColliders.map(c=>({...c}));
    for(const door of this.doors) {
      door.open=false;
      door.mesh.visible=true;
      this.addDoorCollider(door);
    }
    for(const item of this.interactables) {
      item.active=false;
      if(item.rotor) item.rotor.rotation.y=0;
      item.mesh?.traverse?.(child=>{ if(child.isPointLight) child.intensity=1.6; });
    }
  }

  update(time) {
    for (const item of this.interactables) {
      if(item.rotor) {
        item.rotor.rotation.y=time*1.2;
        if(item.active) item.mesh.traverse(o=>{ if(o.isPointLight) o.intensity=2.6+Math.sin(time*5)*0.8; });
      }
    }
    for(const door of this.doors) {
      if(!door.open) door.indicator.material=this.materials.amber;
    }
  }
}

export { ROOM_DATA, DOOR_DATA };