"use client";
import { useEffect,useRef,useState } from "react";
import "leaflet/dist/leaflet.css";

export type Bounds=[number,number,number,number];
// Approximate estate centres, used when a listing has no coordinates of its own
const AREAS:Record<string,[number,number]>={kilimani:[-1.29,36.785],karen:[-1.32,36.71],westlands:[-1.265,36.805],kileleshwa:[-1.28,36.785],lavington:[-1.28,36.77],parklands:[-1.263,36.818],"south b":[-1.31,36.835],"south c":[-1.32,36.825],"lang'ata":[-1.36,36.75],langata:[-1.36,36.75],kasarani:[-1.22,36.9],roysambu:[-1.218,36.887],embakasi:[-1.32,36.9],runda:[-1.215,36.815],ruaka:[-1.205,36.78]};
export function position(p:any):[number,number]|null{
 if(p.latitude&&p.longitude)return [+p.latitude,+p.longitude];
 return AREAS[(p.locations?.estate||p.locations?.town||"").toLowerCase()]||null;
}

export default function ResultsMap({items,follow,setFollow,onMove}:{items:any[];follow:boolean;setFollow:(v:boolean)=>void;onMove:(b:Bounds)=>void}){
 const box=useRef<HTMLDivElement>(null); const map=useRef<any>(null); const layer=useRef<any>(null); const L=useRef<any>(null);
 const [ready,setReady]=useState(false);
 useEffect(()=>{let gone=false;
  import("leaflet").then(m=>{if(gone||!box.current)return;const l:any=m.default||m;L.current=l;
   map.current=l.map(box.current,{zoomControl:false}).setView([-1.286,36.8],12);
   l.control.zoom({position:"topright"}).addTo(map.current);
   l.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap contributors"}).addTo(map.current);
   layer.current=l.layerGroup().addTo(map.current);
   map.current.on("moveend",()=>{const b=map.current.getBounds();onMove([b.getSouth(),b.getWest(),b.getNorth(),b.getEast()])});
   setReady(true)});
  return()=>{gone=true;map.current?.remove();map.current=null}},[onMove]);
 useEffect(()=>{if(!ready)return;layer.current.clearLayers();
  const groups=new Map<string,{at:[number,number];n:number}>();
  items.forEach(p=>{const at=position(p);if(!at)return;const k=at.map(x=>x.toFixed(2)).join();const g=groups.get(k)||{at,n:0};g.n++;groups.set(k,g)});
  [...groups.values()].forEach((g,i)=>L.current.marker(g.at,{icon:L.current.divIcon({className:`pin c${i%3}`,html:String(g.n),iconSize:[36,36]})}).on("click",()=>map.current.setView(g.at,15)).addTo(layer.current));
 },[items,ready]);
 return <div className="map"><div ref={box} className="canvas"/><label className="follow"><input type="checkbox" checked={follow} onChange={e=>setFollow(e.target.checked)}/> Search as I move the map</label></div>;
}
