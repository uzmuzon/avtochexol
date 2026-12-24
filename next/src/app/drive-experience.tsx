"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type PointerEvent, type KeyboardEvent, type MouseEvent } from "react";

const stops = [["drive","Start"],["narx","Narxlar"],["ish","Ishlarimiz"],["oldin-keyin","Natijalar"],["maqola","Maqolalar"],["video","Videolar"],["market","Market"],["aloqa","Aloqa"]] as const;
type Motor = {context: AudioContext; volume: GainNode; source: AudioBufferSourceNode | null; filter:BiquadFilterNode; cancelled:boolean};
function cancelMotor(value: Motor){value.cancelled=true;void value.context.close().catch(()=>undefined)}
function createMotor():Motor{
 const context=new AudioContext(), volume=context.createGain(), filter=context.createBiquadFilter();
 volume.gain.value=0;filter.type="lowpass";filter.frequency.value=430;
 const low=context.createBiquadFilter();low.type="lowshelf";low.frequency.value=130;low.gain.value=6;
 const high=context.createBiquadFilter();high.type="highpass";high.frequency.value=32;
 const compressor=context.createDynamicsCompressor();compressor.threshold.value=-16;compressor.ratio.value=4;
 filter.connect(high).connect(low).connect(compressor).connect(volume).connect(context.destination);
 return {context,volume,source:null,filter,cancelled:false};
}
/* Remove encoder padding and crossfade the loop seam; its end blends continuously into its beginning. */
function seamlessLoop(context:AudioContext,input:AudioBuffer){
 const rate=input.sampleRate,start=Math.floor(rate*.35),end=input.length-Math.floor(rate*.35);
 const fade=Math.min(Math.floor(rate*.12),Math.floor((end-start)/4)),length=end-start-fade;
 if(length<rate)return input;
 const output=context.createBuffer(input.numberOfChannels,length,rate);
 for(let c=0;c<input.numberOfChannels;c++){const raw=input.getChannelData(c), out=output.getChannelData(c);
  for(let i=0;i<length;i++){if(i<fade){const mix=.5-.5*Math.cos(Math.PI*i/fade);out[i]=raw[end-fade+i]*(1-mix)+raw[start+i]*mix}else out[i]=raw[start+i]}
 }
 return output;
}
async function loadMotor(motor:Motor){
 const response=await fetch("/drive/v8-source.mp3");
 if(!response.ok)throw new Error("Motor sound unavailable");
 const buffer=await motor.context.decodeAudioData(await response.arrayBuffer());
 if(motor.cancelled)return;
 const source=motor.context.createBufferSource();source.buffer=seamlessLoop(motor.context,buffer);source.loop=true;source.connect(motor.filter);source.start();motor.source=source;
}
function motorRamp(motor:Motor,rev:boolean,on:boolean){
 const t=motor.context.currentTime;
 motor.volume.gain.cancelScheduledValues(t);motor.volume.gain.setTargetAtTime(on?(rev?.28:.13):0,t,.11);
 motor.filter.frequency.setTargetAtTime(rev?1900:600,t,.22);
 motor.source?.playbackRate.setTargetAtTime(rev?2.65:1,t,rev?.27:.38);
}
function Accelerator({className,label,onEngage,onDisengage}:{className:string;label:string;onEngage:()=>void;onDisengage:(navigate:boolean)=>void}){
 return <button type="button" className={className} aria-label={label}
 onPointerDown={(event:PointerEvent<HTMLButtonElement>)=>{if(event.button!==0)return;event.currentTarget.setPointerCapture(event.pointerId);onEngage()}}
 onPointerUp={()=>onDisengage(true)}
 onPointerCancel={()=>onDisengage(false)}
 onLostPointerCapture={()=>onDisengage(false)}
 onKeyDown={(event:KeyboardEvent<HTMLButtonElement>)=>{if(event.key===" "||event.key==="Enter"){event.preventDefault();if(!event.repeat)onEngage()}}}
 onKeyUp={(event:KeyboardEvent<HTMLButtonElement>)=>{if(event.key===" "||event.key==="Enter"){event.preventDefault();onDisengage(true)}}}
 onBlur={()=>onDisengage(false)}
 onClick={(event:MouseEvent<HTMLButtonElement>)=>{if(event.detail===0){onEngage();onDisengage(true)}}}><i aria-hidden="true"/><span>GAZ</span></button>
}
export default function DriveExperience({photo,photoAlt,blocked}:{photo?:string; photoAlt:string; blocked:boolean}) {
 const [mode,setMode]=useState<"off"|"on"|"skipped">("off"),[muted,setMuted]=useState(false),[rev,setRev]=useState(false),[position,setPosition]=useState(0),[soundUnavailable,setSoundUnavailable]=useState(false),[timelineOpen,setTimelineOpen]=useState(false);
 const motor=useRef<Motor|null>(null), timer=useRef<ReturnType<typeof setTimeout>|null>(null), busy=useRef(false), sectionIndex=useRef(0),driveMode=useRef(mode), muteState=useRef(muted), held=useRef(false), heldTarget=useRef(0), blockedRef=useRef(blocked);
 const quiet=useCallback(()=>{if(motor.current)motorRamp(motor.current,false,false)},[]);
 const release=useCallback(()=>{held.current=false;setRev(false);if(motor.current)motorRamp(motor.current,false,driveMode.current==="on"&&!muteState.current&&!blockedRef.current&&!document.hidden)},[]);
 useEffect(()=>{driveMode.current=mode;muteState.current=muted;blockedRef.current=blocked;if(blocked){quiet();queueMicrotask(release)}else if(mode!=="on"||muted)quiet();else if(motor.current)motorRamp(motor.current,held.current,true)},[mode,muted,blocked,quiet,release]);
 useEffect(()=>{
  let frame=0; const scroll=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{let active=0;stops.forEach(([id],i)=>{const el=document.getElementById(id);if(el&&el.getBoundingClientRect().top<=180)active=i});if(innerHeight+scrollY>=document.documentElement.scrollHeight-4)active=stops.length-1;sectionIndex.current=active;setPosition(active)})};
  const visibility=()=>{if(document.hidden){release();quiet()}else if(motor.current&&driveMode.current==="on"&&!muteState.current&&!blockedRef.current)motorRamp(motor.current,false,true)};
  const blur=()=>{release();quiet()};
  window.addEventListener("scroll",scroll,{passive:true});window.addEventListener("resize",scroll);document.addEventListener("visibilitychange",visibility);window.addEventListener("blur",blur);window.addEventListener("focus",visibility);window.addEventListener("pagehide",quiet);scroll();
  return()=>{cancelAnimationFrame(frame);window.removeEventListener("scroll",scroll);window.removeEventListener("resize",scroll);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("blur",blur);window.removeEventListener("focus",visibility);window.removeEventListener("pagehide",quiet);if(timer.current)clearTimeout(timer.current);if(motor.current){motor.current.cancelled=true;void motor.current.context.close().catch(()=>undefined);motor.current=null}};
 },[quiet,release]);
 async function ignite(){
  if(driveMode.current==="on"){driveMode.current="off";setMode("off");quiet();release();const old=motor.current;if(old){old.cancelled=true;motor.current=null;setTimeout(()=>{void old.context.close().catch(()=>undefined)},320)}return}
  driveMode.current="on";setMode("on");setSoundUnavailable(false);
  let current=motor.current;
  try{
   if(!current){current=createMotor();motor.current=current;await current.context.resume();await loadMotor(current)}
   if(motor.current===current&&driveMode.current==="on"&&!muteState.current&&!document.hidden)motorRamp(current,held.current,true);
  }catch{if(current&&motor.current===current){setSoundUnavailable(true);cancelMotor(current);motor.current=null}}
 }
 function toggleMute(){const next=!muteState.current;muteState.current=next;setMuted(next);if(next)quiet();else if(motor.current&&driveMode.current==="on"&&!document.hidden)motorRamp(motor.current,held.current,true)}
 function go(index:number){
  if(busy.current||blocked)return;const el=document.getElementById(stops[index][0]);if(!el)return;setTimelineOpen(false);
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;busy.current=true;
  if(!reduced&&typeof el.animate==="function")el.animate([{transform:"translateY(16px)",opacity:.78},{transform:"translateY(0)",opacity:1}],{duration:700,easing:"cubic-bezier(.2,.75,.3,1)"});
  el.scrollIntoView({behavior:reduced?"instant":"smooth",block:"start"});sectionIndex.current=index;setPosition(index);if(timer.current)clearTimeout(timer.current);
  timer.current=setTimeout(()=>{busy.current=false},reduced?100:900)
 }
 function engage(index:number){
  if(held.current||busy.current||blocked)return;held.current=true;heldTarget.current=index;setRev(true);
  if(motor.current&&driveMode.current==="on"&&!muteState.current&&!document.hidden)motorRamp(motor.current,true,true)
 }
 function disengage(navigate:boolean){if(!held.current)return;const target=heldTarget.current;release();if(navigate)go(target)}
 function skip(){driveMode.current="skipped";setMode("skipped");quiet();release();const old=motor.current;if(old){old.cancelled=true;motor.current=null;setTimeout(()=>{void old.context.close().catch(()=>undefined)},320)}go(1)}
 const next=position===stops.length-1?0:position+1;
 return <>
 <section id="drive" className={`drive-bay ${mode==="on"?"drive-on":""} ${rev?"drive-rev":""}`} aria-label="Interaktiv avtomobil boshqaruvi">
 {photo&&<Image className="drive-photo" src={photo} alt={photoAlt} width={1400} height={900} unoptimized fetchPriority="high" loading="eager"/>}
 <div className="drive-shade"/>
 <div className="drive-intro"><span>AVTOCHEXOL.UZ / DRIVE MODE</span><h1>Saloningiz.<br/><em>Yangi hayot.</em></h1><p>Angorda avtomobil salonini tikish, chexol, shumoizolyatsiya va bezak ishlari.</p><a href="#narx">Narxlarni ko‘rish ↗</a> <a href="tel:+998958049669">Bog‘lanish ↗</a></div>
 <div className="drive-console"><div className="drive-topline"><span><i/> {mode==="on"?"MOTOR ISHLAMOQDA":"IGNITION OFF"}</span><span>ANGOR • UZ</span></div>
 <div className="drive-instruments"><div className="drive-gauge"><svg viewBox="0 0 200 145" aria-hidden="true"><path className="dial-base" d="M24 112 A78 78 0 1 1 176 112"/><path className="dial-power" d="M24 112 A78 78 0 1 1 176 112"/><path className="dial-needle" d="M100 100 L100 36"/><circle cx="100" cy="100" r="5"/></svg><strong>{rev?"4.8":mode==="on"?"0.8":"0.0"}</strong><span>×1000 RPM</span></div>
 <div className="drive-ignition"><button type="button" className="drive-key" onClick={ignite} aria-pressed={mode==="on"}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M13 3v9M6 6a9 9 0 1 0 12 0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/></svg><b>{mode==="on"?"STOP":"START"}</b><small>ENGINE</small></button><span>{mode==="on"?"Tayyor":"Kalitni bosing"}</span></div>
 <div className="drive-gauge drive-speed"><svg viewBox="0 0 200 145" aria-hidden="true"><path className="dial-base" d="M24 112 A78 78 0 1 1 176 112"/><path className="dial-power" d="M24 112 A78 78 0 1 1 176 112"/><path className="dial-needle" d="M100 100 L100 36"/><circle cx="100" cy="100" r="5"/></svg><strong>{rev?"60":"0"}</strong><span>KM/H · SIMULYATSIYA</span></div></div>
 <div className="drive-controls"><button type="button" onClick={toggleMute} aria-pressed={muted}>{muted?"Ovoz o‘chiq":"Ovoz yoqilgan"}</button><button type="button" onClick={skip}>O‘tkazib yuborish ↓</button><Accelerator className="drive-go accelerator" label="Gaz pedalini bosib turing, qo‘yib yuborib keyingi bo‘limga o‘ting" onEngage={()=>engage(next)} onDisengage={disengage}/></div>
 {soundUnavailable&&<p className="drive-hint">Bu brauzerda motor ovozi ishlamaydi. Boshqaruv faol.</p>}<p className="drive-hint">START bosing. Gaz pedalini bosib turing, qo‘yib yuborsangiz keyingi bo‘lim ochiladi. Oddiy aylantirish ham ishlaydi.</p></div>
 </section>
 <aside className={`drive-side ${position>0&&!blocked?"side-visible":""} ${timelineOpen?"side-expanded":""} ${rev?"side-rev":""}`} aria-label="Sayt yo‘l boshqaruvi" inert={position===0||blocked} onKeyDown={event=>{if(event.key==="Escape")setTimelineOpen(false)}}>
   <button type="button" className="side-toggle" aria-label={timelineOpen?"Yo‘l xaritasini yopish":"Yo‘l xaritasini ochish"} aria-expanded={timelineOpen} aria-controls="drive-route" onClick={()=>setTimelineOpen(open=>!open)}>{timelineOpen?"×":"‹"}<span className="side-count">{String(position+1).padStart(2,"0")}</span></button>
   <div className="side-map" aria-hidden="true">{stops.map(([id],index)=><i key={id} className={index===position?"side-now":index<position?"side-past":""}/>)}</div>
   <span className="side-label" aria-live="polite">{stops[position][1]}</span>
   <button type="button" className="side-mute" onClick={toggleMute} aria-label={muted?"Ovozni yoqish":"Ovozni o‘chirish"} aria-pressed={muted}>{muted?"♫×":"♫"}</button>
   <Accelerator className="pedal-gas accelerator side-gas" label={`Gaz: ${stops[next][1]} bo‘limiga o‘tish`} onEngage={()=>engage(next)} onDisengage={disengage}/>
   <div className="side-route" id="drive-route" hidden={!timelineOpen}>
     <div className="route-kicker">YO‘L XARITASI · {position+1}/{stops.length}</div>
     <ol>{stops.map(([id,name],index)=><li key={id}><button type="button" aria-current={index===position?"step":undefined} className={index===position?"route-current":index<position?"route-passed":""} onClick={()=>go(index)}><i aria-hidden="true"/><span>{name}</span></button></li>)}</ol>
     <p>Keyingi: <strong>{stops[next][1]}</strong></p>
   </div>
 </aside>
 </>;
}
