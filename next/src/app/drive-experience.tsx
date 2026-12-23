"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

const stops = [["drive","Start"],["narx","Narxlar"],["ish","Ishlarimiz"],["oldin-keyin","Natijalar"],["maqola","Maqolalar"],["video","Videolar"],["market","Market"],["aloqa","Aloqa"]] as const;
type Motor = {context:AudioContext; volume:GainNode; tones:OscillatorNode[]; filter:BiquadFilterNode};
function createMotor():Motor {
 const context=new AudioContext(), volume=context.createGain(), filter=context.createBiquadFilter();
 volume.gain.value=0; filter.type="lowpass"; filter.frequency.value=190; filter.connect(volume).connect(context.destination);
 const tones=["triangle","sawtooth","sine"].map((type,i)=>{const sound=context.createOscillator(), level=context.createGain(); sound.type=type as OscillatorType; sound.frequency.value=[27,54,84][i];level.gain.value=[.65,.15,.18][i];sound.connect(level).connect(filter);sound.start();return sound});
 return {context,volume,tones,filter};
}
function motorRamp(motor:Motor,rev:boolean,on:boolean) {
 const t=motor.context.currentTime;
 motor.volume.gain.cancelScheduledValues(t);motor.volume.gain.setTargetAtTime(on?(rev?.085:.025):0,t,.08);
 motor.filter.frequency.setTargetAtTime(rev?550:180,t,.12);
 motor.tones.forEach((tone,i)=>tone.frequency.setTargetAtTime((rev?83:27)*[1,2,3.04][i],t,.16));
}
export default function DriveExperience({photo,photoAlt,blocked}:{photo?:string; photoAlt:string; blocked:boolean}) {
 const [mode,setMode]=useState<"off"|"on"|"skipped">("off"),[muted,setMuted]=useState(false),[rev,setRev]=useState(false),[position,setPosition]=useState(0),[soundUnavailable,setSoundUnavailable]=useState(false);
 const motor=useRef<Motor|null>(null), timer=useRef<ReturnType<typeof setTimeout>|null>(null), busy=useRef(false), sectionIndex=useRef(0),driveMode=useRef(mode), muteState=useRef(muted);
 const quiet=useCallback(()=>{if(motor.current)motorRamp(motor.current,false,false)},[]);
 useEffect(()=>{driveMode.current=mode;muteState.current=muted;if(mode!=="on"||muted||blocked)quiet()},[mode,muted,blocked,quiet]);
 useEffect(()=>{
  let frame=0; const scroll=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const line=180;let active=0;stops.forEach(([id],i)=>{const element=document.getElementById(id);if(element&&element.getBoundingClientRect().top<=line)active=i});if(innerHeight+scrollY>=document.documentElement.scrollHeight-4)active=stops.length-1;sectionIndex.current=active;setPosition(active)})};
  const visibility=()=>{if(document.hidden)quiet()};window.addEventListener("scroll",scroll,{passive:true});window.addEventListener("resize",scroll);document.addEventListener("visibilitychange",visibility);window.addEventListener("pagehide",quiet);scroll();
  return()=>{cancelAnimationFrame(frame);window.removeEventListener("scroll",scroll);window.removeEventListener("resize",scroll);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",quiet);if(timer.current)clearTimeout(timer.current);if(motor.current){void motor.current.context.close();motor.current=null}};
 },[quiet]);
 function play(revving:boolean) {
  if(muteState.current||document.hidden||blocked)return;
  try{motor.current??=createMotor();const current=motor.current;void current.context.resume().then(()=>{if(motor.current===current&&!muteState.current&&!document.hidden&&driveMode.current==="on")motorRamp(current,revving,true)}).catch(()=>setSoundUnavailable(true))}catch{setSoundUnavailable(true)}
 }
 function ignite() {
  if(driveMode.current==="on"){driveMode.current="off";setMode("off");quiet();return}
  if(busy.current)return;
  driveMode.current="on";setMode("on");play(true);setRev(true);if(timer.current)clearTimeout(timer.current);
  timer.current=setTimeout(()=>{setRev(false);if(motor.current){motorRamp(motor.current,false,driveMode.current==="on"&&!muteState.current&&!document.hidden);timer.current=setTimeout(quiet,950)}},900)
 }
 function toggleMute(){const next=!muteState.current;muteState.current=next;setMuted(next);if(next)quiet()}
 function go(index:number){
  if(busy.current||blocked)return;const el=document.getElementById(stops[index][0]);if(!el)return;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;busy.current=true;setRev(true);if(driveMode.current==="on")play(true);if(timer.current)clearTimeout(timer.current);
  if(!reduced&&typeof el.animate==="function")el.animate([{transform:"translateY(16px)",opacity:.78},{transform:"translateY(0)",opacity:1}],{duration:700,easing:"cubic-bezier(.2,.75,.3,1)"});
  el.scrollIntoView({behavior:reduced?"instant":"smooth",block:"start"});sectionIndex.current=index;setPosition(index);
  timer.current=setTimeout(()=>{busy.current=false;setRev(false);quiet()},reduced?100:900)
 }
 function skip(){driveMode.current="skipped";setMode("skipped");quiet();go(1)}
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
 <div className="drive-controls"><button type="button" onClick={toggleMute} aria-pressed={muted}>{muted?"Ovoz o‘chiq":"Ovoz yoqilgan"}</button><button type="button" onClick={skip}>O‘tkazib yuborish ↓</button><button type="button" className="drive-go" onClick={()=>go(next)}>GAZ ↓</button></div>
 {soundUnavailable&&<p className="drive-hint">Bu brauzerda motor ovozi ishlamaydi. Boshqaruv faol.</p>}<p className="drive-hint">START bosing, GAZ bilan keyingi bo‘limga o‘ting. Oddiy aylantirish ham ishlaydi.</p></div>
 </section>
 <aside className={`drive-pedal ${position>0&&!blocked?"pedal-visible":""} ${rev?"pedal-rev":""}`} aria-label="Sayt yo‘l boshqaruvi" inert={position===0||blocked}>
 <div><span className="pedal-location" aria-live="polite">{String(position+1).padStart(2,"0")} / {stops.length} · {stops[position][1]}</span><span className="pedal-target">Keyingi: {stops[next][1]}</span><div className="pedal-progress" aria-hidden="true"><i style={{width:`${(position+1)/stops.length*100}%`}}/></div></div>
 <button type="button" className="pedal-mute" onClick={toggleMute} aria-label={muted?"Ovozni yoqish":"Ovozni o‘chirish"} aria-pressed={muted}>{muted?"♫×":"♫"}</button><button type="button" className="pedal-gas" onClick={()=>go(next)} aria-label={`Gaz: ${stops[next][1]} bo‘limiga o‘tish`}>GAZ ↓</button></aside>
 </>;
}
