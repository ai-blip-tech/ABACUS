import {useEffect, useState, type ComponentPropsWithoutRef} from 'react';
import {createPortal} from 'react-dom';

import './model-preview-button.css';

// The planner is served from Next's static path. Bump the version when replacing thumbnails.
export function modelPreview(factory:'calia'|'norr'|'saloni'|'vankov'|'giovannetti', id:string) {
 if (factory === 'vankov' || factory === 'giovannetti') return `/${factory}-configurator/previews/${id}.webp`;
 return `${import.meta.env.BASE_URL}model-previews/v1/${factory}/${id}.webp`;
}

type Props = ComponentPropsWithoutRef<'button'> & {preview?: string};

export function ModelPreviewButton({preview, onClick, ...props}: Props) {
 const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
 const [position, setPosition] = useState<{left:number; top:number} | null>(null);
 const hide = () => {setAnchor(null); setPosition(null);};

 useEffect(() => {
  if (!anchor || !preview) return;
  const timer = window.setTimeout(() => {
   const rect = anchor.getBoundingClientRect();
   const width = 184, height = 130, gap = 12;
   const beside = rect.left >= width + gap * 2;
   const left = beside ? rect.left - width - gap : rect.left + (rect.width - width) / 2;
   const top = beside ? rect.top + (rect.height - height) / 2
    : rect.top >= height + gap * 2 ? rect.top - height - gap : rect.bottom + gap;
   setPosition({
    left: Math.max(8, Math.min(left, window.innerWidth - width - 8)),
    top: Math.max(8, Math.min(top, window.innerHeight - height - 8)),
   });
  }, 100);
  const escape = (event:KeyboardEvent) => {if (event.key === 'Escape') hide();};
  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  window.addEventListener('blur', hide);
  window.addEventListener('keydown', escape);
  return () => {
   window.clearTimeout(timer);
   window.removeEventListener('scroll', hide, true);
   window.removeEventListener('resize', hide);
   window.removeEventListener('blur', hide);
   window.removeEventListener('keydown', escape);
  };
 }, [anchor, preview]);

 return <>
  <button {...props} onPointerEnter={event => {
   if (preview && event.pointerType === 'mouse') setAnchor(event.currentTarget);
  }} onPointerLeave={hide} onPointerCancel={hide}
   onFocus={event => {if (preview && event.currentTarget.matches(':focus-visible')) setAnchor(event.currentTarget);}}
   onBlur={hide} onClick={event => {hide(); onClick?.(event);}}/>
  {position && preview && createPortal(
   <img className="rd-model-preview" alt="" src={preview} decoding="async"
    style={position} onLoad={event => {event.currentTarget.style.visibility = 'visible';}}
    onError={hide}/>, anchor?.closest('dialog') ?? document.body)}
 </>;
}
