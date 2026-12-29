export default function ProfileWidth({value, change}:{value:number;change:(mm:number)=>void}) {
  return <label>Толщина профиля, мм
    <input key={value} type="number" min="0.1" step="any" defaultValue={value}
      onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}
      onBlur={e=>{
        const input=e.currentTarget, mm=input.valueAsNumber;
        if(!Number.isFinite(mm)||!input.validity.valid){input.value=String(value);return;}
        if(mm!==value)change(mm);
      }}/>
  </label>;
}
