'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

// One accessible dismissible surface for dialogs, drawers and anchored menus.
export default function Overlay({onClose,busy=false,kind='center',children,label='Dialog'}){
 const [closing,setClosing]=useState(false);
 const panel=useRef(null),timer=useRef(null),closeRef=useRef(onClose);
 closeRef.current=onClose;
 const close=()=>{if(busy||closing)return;setClosing(true);timer.current=setTimeout(()=>closeRef.current(),180);};
 useEffect(()=>{
  const previous=document.activeElement,oldOverflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  panel.current?.focus();
  return()=>{clearTimeout(timer.current);document.body.style.overflow=oldOverflow;previous?.focus?.();};
 },[]);
 useEffect(()=>{
  const key=e=>{
   if(e.key==='Escape'){e.preventDefault();close();}
   if(e.key==='Tab'){
    const list=[...panel.current?.querySelectorAll('button:not(:disabled),[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')||[]].filter(el=>el.getClientRects().length);
    if(!list.length){e.preventDefault();return;}
    if(e.shiftKey&&(document.activeElement===list[0]||document.activeElement===panel.current)){e.preventDefault();list.at(-1).focus();}
    else if(!e.shiftKey&&(document.activeElement===list.at(-1)||document.activeElement===panel.current)){e.preventDefault();list[0].focus();}
   }
  };
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[busy,closing]);
 return createPortal(<div className={'overlay focus-overlay overlay-'+kind+(closing?' overlay-closing':'')} onClick={e=>{if(e.target===e.currentTarget)close()}}><section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className={'focus-panel focus-'+kind}>{typeof children==='function'?children(close):children}</section></div>,document.body);
}
