import { visitorSliders, type VisitorAppearance } from "@/lib/planning-plan/visitor-appearance";

type Props = {
  phoneActive: boolean;
  cameraDisabled: boolean;
  toggleCamera: () => void;
  openGallery: () => void;
  openSettings: () => void;
  settingsDisabled: boolean;
};

export function WalkSidebarTools(props: Props) {
  return <div className="pc-walk-apps" role="group" aria-label="Инструменты раскладки стен">
      <button type="button" aria-label="Фотоаппарат" aria-pressed={props.phoneActive} disabled={props.cameraDisabled} onClick={props.toggleCamera}>
        <span className="pc-app-icon pc-app-camera" aria-hidden="true">
          <svg viewBox="0 0 48 48"><path fill="#30443e" d="M6 17a4 4 0 0 1 4-4h6l3-4h10l3 4h6a4 4 0 0 1 4 4v17a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4Z"/><circle cx="24" cy="25" r="10" fill="#c1d3ca"/><circle cx="24" cy="25" r="7" fill="#1d3640"/><circle cx="22" cy="22" r="2.6" fill="#79a8b8"/><circle cx="36" cy="18" r="1.6" fill="#ffde8a"/></svg>
        </span>Камера
      </button>
      <button type="button" aria-label="Мои фото" onClick={props.openGallery}>
        <span className="pc-app-icon pc-app-photos" aria-hidden="true">
          <svg viewBox="0 0 48 48">{["#ee8662","#f6b33e","#e0c746","#7fae67","#4ca79b","#658dc1","#a27bb2"].map((color,i)=><ellipse key={color} cx="24" cy="15" rx="6.2" ry="10" fill={color} opacity=".9" transform={`rotate(${i*360/7} 24 24)`}/>)}<circle cx="24" cy="24" r="3" fill="#fff8e9"/></svg>
        </span>Мои фото
      </button>
      <button type="button" disabled={props.settingsDisabled} onClick={props.openSettings}>
        <span className="pc-app-icon pc-app-settings" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
            <path d="M10.5 2.5h3l.6 2.2 1.4.6 2-1.1 2.2 2.1-1.2 2 .6 1.5 2.4.7v3l-2.4.7-.6 1.5 1.2 2-2.2 2.1-2-1.1-1.4.6-.6 2.2h-3l-.6-2.2-1.4-.6-2 1.1-2.2-2.1 1.2-2-.6-1.5-2.4-.7v-3l2.4-.7.6-1.5-1.2-2 2.2-2.1 2 1.1 1.4-.6Z"/>
            <circle cx="12" cy="12" r="3.5"/>
          </svg>
        </span>Настройки
      </button>
      <button type="button" disabled title="Telegram пока недоступен">
        <span className="pc-app-icon pc-app-telegram" aria-hidden="true"><svg viewBox="0 0 48 48"><path fill="white" d="m7 23 32-13-6 28-10-8-5 5 1-10 13-11-16 10Z"/></svg></span>Telegram
      </button>
    </div>;
}

export function VisitorSettings({appearance, update}: {
  appearance: VisitorAppearance;
  update: (value: VisitorAppearance) => void;
}) {
  return <section className="pc-visitor-settings" aria-label="Настройки персонажа">
      <div className="pc-visitor-colors">
        {([["shirt","Рубашка"],["jeans","Джинсы"],["hair","Волосы"]] as const).map(([key,label])=>
          <label key={key}><input aria-label={label} type="color" value={appearance[key]} onChange={event=>update({...appearance,[key]:event.target.value})}/>{label}</label>
        )}
      </div>
      {visitorSliders.map(({field,label,unit,min,max,step}) => {
        const display = appearance[field].toLocaleString("ru-RU") + " " + unit;
        return <label className="pc-visitor-slider" key={field}>
          <span>{label}</span><output>{display}</output>
          <input type="range" aria-label={label} aria-valuetext={display} min={min} max={max} step={step} value={appearance[field]}
            onChange={event => update({...appearance, [field]:event.target.valueAsNumber})}/>
        </label>;
      })}
    </section>;
}
