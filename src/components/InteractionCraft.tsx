'use client';
import {useEffect} from 'react';
/** Delegated, bounded pointer effects. Coarse pointers and reduced motion get the same instant controls. */
export function InteractionCraft(){useEffect(()=>{
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');if(reduce.matches)return;
 let target:HTMLElement|null=null,frame=0,lastX=0,lastT=0; const resets=new Map<HTMLElement,ReturnType<typeof setTimeout>>();
 const move=(e:PointerEvent)=>{if(e.pointerType!=='mouse')return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const el=(e.target as Element)?.closest<HTMLElement>('.ux-button,.btn-accent,.btn-primary');if(target&&target!==el)target.style.translate='';target=el;if(!el||el.closest('[data-timed-play]'))return;const r=el.getBoundingClientRect();el.style.translate=`${(e.clientX-r.left-r.width/2)*.035}px ${(e.clientY-r.top-r.height/2)*.05}px`;});};
 const reset=()=>{if(target)target.style.translate='';target=null;};
 const tilt=(e:Event)=>{const scroller=e.target as HTMLElement;if(!scroller.matches?.('.ux-carousel,.snap-carousel,[data-craft-carousel]'))return;const now=performance.now(),velocity=(scroller.scrollLeft-lastX)/Math.max(1,now-lastT);scroller.style.setProperty('--scroll-tilt',Math.max(-1.8,Math.min(1.8,velocity))+'deg');lastX=scroller.scrollLeft;lastT=now;clearTimeout(resets.get(scroller));resets.set(scroller,setTimeout(()=>{scroller.style.setProperty("--scroll-tilt","0deg");resets.delete(scroller)},120));};
 document.addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerleave',reset);document.addEventListener('scroll',tilt,true);return()=>{cancelAnimationFrame(frame);for(const [el,t] of resets){clearTimeout(t);el.style.setProperty("--scroll-tilt","0deg")}reset();document.removeEventListener('pointermove',move);document.removeEventListener('pointerleave',reset);document.removeEventListener('scroll',tilt,true);};
 },[]);return null;}
