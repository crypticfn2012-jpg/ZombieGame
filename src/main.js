import { ForgeEditor } from "./forge/editor.js";
import { ForgePlayer } from "./forge/player.js";
import { ProjectStore, starterProjects } from "./forge/projects.js";

const $=id=>document.getElementById(id);
const store=new ProjectStore();
let editor=null, player=null, playerReturnToEditor=false, activeProject=null, toastTimer;
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2200)}
function showEditor(project){activeProject=project;$("home").classList.add("hidden");$("editor").classList.remove("hidden");$("project-name-label").textContent=project.name.toUpperCase();if(editor){editor.dispose();editor=null}editor=new ForgeEditor($("viewport"),project,{onChange:()=>{$("save-status").textContent="UNSAVED CHANGES";renderObjects()},onSelect:()=>{renderObjects();renderProperties()}});renderObjects();renderAssets();renderProperties();setPanel("hierarchy")}
function launchPlayer(project,fromEditor=false){playerReturnToEditor=fromEditor;activeProject=project;$("home").classList.add("hidden");$("editor").classList.add("hidden");$("player-view").classList.remove("hidden");$("player-world-name").textContent=project.name.toUpperCase();if(player){player.dispose();player=null}player=new ForgePlayer($("player-canvas"),project)}
function exitPlayer(){if(player){player.dispose();player=null}$("player-view").classList.add("hidden");if(playerReturnToEditor){$("editor").classList.remove("hidden")}else showHome()}
function showHome(){$("editor").classList.add("hidden");$("home").classList.remove("hidden");if(editor){editor.dispose();editor=null}renderWorlds()}
function renderWorlds(){const cards=[...starterProjects,...store.listPublished()].slice(0,9);$("world-cards").innerHTML=cards.map((p,i)=>'<article class="world-card"><div class="world-art" style="background:radial-gradient(ellipse at '+(25+i*17%65)+'% '+(20+i*11%65)+'%, '+(p.color||"#6b8065")+'55,transparent 65%)"></div><div><div class="eyebrow">'+(p.category||"STARTER WORLD")+'</div><h3>'+escapeHtml(p.name)+'</h3><p>'+escapeHtml(p.description||"A place to make your own rules.")+'</p></div><button data-play="'+p.id+'">OPEN WORLD ↗</button></article>').join("")}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderObjects(){if(!editor)return;$("object-list").innerHTML=editor.objects.map(o=>'<button class="object-row '+(o.id===editor.selectedId?"selected":"")+'" data-select="'+o.id+'"><span>◇</span>'+escapeHtml(o.name)+'</button>').join("")||'<p class="muted">No objects yet. Add something from the build tools.</p>'}
function renderAssets(){const assets=[["box","Cube","▧"],["sphere","Sphere","●"],["cylinder","Cylinder","⬭"],["ramp","Ramp","◢"],["tree","Tree","♠"],["lamp","Beacon","☼"],["vehicle","Buggy","▰"]];$("asset-list").innerHTML=assets.map(a=>'<button class="asset-tile" data-asset="'+a[0]+'"><b>'+a[2]+'</b>'+a[1]+'</button>').join("")}
function renderProperties(){if(!editor)return;const o=editor.selectedObject;$("properties-empty").classList.toggle("hidden",!!o);$("properties-form").classList.toggle("hidden",!o);if(!o)return;$("prop-name").value=o.name;$("prop-color").value=o.color;$("pos-x").value=o.position[0];$("pos-y").value=o.position[1];$("pos-z").value=o.position[2];$("scale-x").value=o.scale[0];$("scale-y").value=o.scale[1];$("scale-z").value=o.scale[2];$("prop-solid").checked=o.solid;$("prop-gravity").checked=o.gravity}
function setPanel(name){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.panel===name));["hierarchy","assets","properties"].forEach(n=>$("panel-"+n).classList.toggle("hidden",n!==name))}
function save(){if(!editor)return;activeProject=editor.serialize();store.save(activeProject);$("save-status").textContent="ALL CHANGES SAVED";toast("Project saved on this device")}
function bindProperty(id,fn){$(id).addEventListener("change",()=>{if(editor&&editor.selectedObject){fn(editor.selectedObject,$(id).value);editor.refreshSelected();renderObjects();editor.changed()}})}
$("start-creating").onclick=$("home-create").onclick=()=>showEditor(store.loadLast()||ProjectStore.blank());
$("open-library").onclick=()=>document.querySelector(".discover").scrollIntoView({behavior:"smooth"});
$("world-cards").addEventListener("click",e=>{const b=e.target.closest("[data-play]");if(!b)return;const p=store.get(b.dataset.play);if(p)launchPlayer(p)});
document.querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-tool]").forEach(x=>x.classList.toggle("active",x===b));editor?.setTool(b.dataset.tool)});
document.querySelectorAll("[data-spawn]").forEach(b=>b.onclick=()=>editor?.spawn(b.dataset.spawn));
$("asset-list").addEventListener("click",e=>{const b=e.target.closest("[data-asset]");if(b)editor?.spawn(b.dataset.asset)});
$("object-list").addEventListener("click",e=>{const b=e.target.closest("[data-select]");if(b){editor.select(b.dataset.select);renderObjects();renderProperties()}});
$("add-object").onclick=()=>editor?.spawn("box");
$("toggle-grid").onclick=()=>{const v=editor?.toggleSnap();$("toggle-grid").classList.toggle("active",v)};
$("toggle-physics").onclick=()=>{editor?.play();$("play-overlay").classList.remove("hidden")};
$("stop-physics").onclick=()=>{editor?.stop();$("play-overlay").classList.add("hidden")};
$("undo").onclick=()=>editor?.undo();$("redo").onclick=()=>editor?.redo();$("duplicate").onclick=()=>editor?.duplicate();$("delete").onclick=()=>editor?.deleteSelected();
$("save-project").onclick=save;$("home-button").onclick=()=>{save();showHome()};$("new-project").onclick=()=>{if(editor)save();showEditor(ProjectStore.blank())};
$("publish-project").onclick=()=>{if(!editor)return;const p=editor.serialize();$("publish-name").value=p.name;$("publish-description").value=p.description||"";$("publish-modal").classList.remove("hidden")};
$("close-modal").onclick=()=>$("publish-modal").classList.add("hidden");
$("confirm-publish").onclick=()=>{if(!editor)return;const p=editor.serialize();p.name=$("publish-name").value.trim()||"Untitled World";p.description=$("publish-description").value.trim();p.category=$("publish-category").value;p.published=true;store.save(p);store.publish(p);$("publish-modal").classList.add("hidden");toast("Published to your local worlds library");showHome()};
$("export-project").onclick=()=>{if(!editor)return;const blob=new Blob([JSON.stringify(editor.serialize(),null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=(activeProject.name||"forge-world").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".json";a.click();URL.revokeObjectURL(a.href)};
$("import-project").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const p=JSON.parse(await f.text());ProjectStore.validate(p);showEditor(p);toast("Project imported")}catch(err){toast("Import failed: "+err.message)}e.target.value=""};
$("prop-name").onchange=e=>{if(editor?.selectedObject){editor.selectedObject.name=e.target.value;renderObjects();editor.changed()}};
bindProperty("prop-color",(o,v)=>o.color=v);
["pos-x","pos-y","pos-z"].forEach((id,i)=>bindProperty(id,(o,v)=>o.position[i]=Number(v)||0));
["scale-x","scale-y","scale-z"].forEach((id,i)=>bindProperty(id,(o,v)=>o.scale[i]=Math.max(.1,Number(v)||1)));
$("prop-solid").onchange=e=>{if(editor?.selectedObject){editor.selectedObject.solid=e.target.checked;editor.changed()}};
$("prop-gravity").onchange=e=>{if(editor?.selectedObject){editor.selectedObject.gravity=e.target.checked;editor.changed()}};
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>setPanel(b.dataset.panel));
window.addEventListener("beforeunload",()=>{if(editor)store.save(editor.serialize())});
$("player-exit").onclick=exitPlayer;
$("play-test").onclick=()=>{if(editor)launchPlayer(editor.serialize(),true)};
const params=new URLSearchParams(location.search);if(params.has("play")){const p=store.get(params.get("play"));launchPlayer(p||ProjectStore.blank())}else renderWorlds();
