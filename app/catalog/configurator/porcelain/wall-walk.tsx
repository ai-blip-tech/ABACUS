"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PlannerView,
  type PlannerViewControl,
} from "@/app/planning-plan/planner-view";
import { WalkSidebarTools, VisitorSettings } from "./walk-sidebar-tools";
import { defaultVisitor, readVisitorAppearance, type VisitorAppearance } from "@/lib/planning-plan/visitor-appearance";
import { usePlannerCamera } from "@/app/planning-plan/use-planner-camera";
import PrintButton from "./print-button";
import { LayoutHistoryButtons } from "./layout-history-buttons";
import { useLayoutNotice } from "./use-layout-notice";
import { SaveLayoutButton } from "./named-layout-controls";
import PhoneGallery, { listShots, type Shot } from "./phone-gallery";
import { accountSignedInEvent } from "@/app/site-account";
import "@/app/product-favorite.css";
import { WallPlan } from "@/app/planning-walls/wall-plan";
import { Floor2Catalog } from "@/app/planning-floor-2/floor-catalog";
import { detectedRooms } from "@/lib/measured-plan/measure-rooms";
import type { MeasureDoc } from "@/lib/measured-plan/measure-model";
import type { PlannerScene } from "@/lib/planning-plan/planner-sync";
import {
  wallSurfaces,
  wallWorkContext,
  wallInView,
  type WallWalkPose,
} from "@/lib/wall-decoration/surfaces";
import { EyeViewIcon } from "@/app/planning-plan/eye-view-icon";
import Header from "./header";
import "@/app/planning-plan/planner-view.css";
import "@/app/planning-walls/walls.css";

import type { CoverProduct } from "@/lib/floor-2/model";

export default function WallWalk({
  samples, rememberTile,
  plan,
  name,
  onChange,
  saveNamed,
  print,
  close,
}: {
  samples: CoverProduct[];
  rememberTile: (p: CoverProduct) => void;
  plan: MeasureDoc;
  name: string;
  onChange: (scene: PlannerScene) => void;
  saveNamed: (name:string,scene:PlannerScene)=>Promise<void>;
  print: (snapshot: () => Promise<PlannerScene>, reportError: (message: string) => void) => Promise<void>;
  close: () => void;
}) {
  const [history, setHistory] = useState({canUndo:false, canRedo:false});
  const planner = useRef<PlannerViewControl>(null);
  const [pose, setPose] = useState<WallWalkPose | null>(null);
  const [thirdPerson, setThirdPerson] = useState(false);
  const [mini, setMini] = useState(false);
  const [activeId, select] = useState("");
  const [catalog, openCatalog] = useState<string | null>(null);
  const [message, notify] = useLayoutNotice();
  const [saving, setSaving] = useState(false);
  const [photo, setPhoto] = useState("");
  const photoDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (photo && !photoDialog.current?.open) photoDialog.current?.showModal();
  }, [photo]);
  const [appearance, setAppearance] = useState(() => {
    try { return readVisitorAppearance(JSON.parse(localStorage.getItem("rd:porcelain:visitor") || "null")); }
    catch { return defaultVisitor; }
  });
  function changeAppearance(value: VisitorAppearance) {
    setAppearance(value);
    try { localStorage.setItem("rd:porcelain:visitor", JSON.stringify(value)); } catch { /* Storage may be disabled. */ }
  }
  const sidebar = useRef<HTMLElement>(null);
  const [photoSidebarHeight, setPhotoSidebarHeight] = useState(0);
  useEffect(() => {
    const element = sidebar.current;
    if (!element) return;
    const measure = () => setPhotoSidebarHeight(Math.ceil(element.getBoundingClientRect().height));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const frameBox = useRef<HTMLDivElement>(null);
  const dirty = useRef(false);
  const changed = useCallback(() => {
    dirty.current = true;
  }, []);
  const rooms = useMemo(() => detectedRooms(plan), [plan]);
  const walls = useMemo(() => wallSurfaces(plan, rooms), [plan, rooms]);
  const active = walls.find((w) => w.id === activeId);
  const looked = pose && !active ? wallInView(plan, walls, pose) : null;
  const context = useMemo(() => {
    if (!active) return null;
    const room = rooms.find((r) => r.id === active.roomId);
    return { ...wallWorkContext(active, walls, null), room };
  }, [active, rooms, walls]);
  const projectId = new URLSearchParams(location.search).get("project");
  const camera = usePlannerCamera({
    planner,
    project: projectId ? { id: projectId } : null,
    plan,
    sheet: 1,
    onError: notify,
    onNotice: () => {},
  });
  const [phone, setPhone] = useState<"raising" | "camera" | null>(null);
  const [landscape, rotate] = useState(true);
  const [panel, setPanel] = useState<"tools" | "gallery" | "settings">("tools");
  const gallery = panel === "gallery";
  const beforeSettings = useRef({wallId:"", thirdPerson:false});
  function openSettings() {
    beforeSettings.current = {wallId:activeId, thirdPerson};
    select("");
    setThirdPerson(true);
    setPanel("settings");
  }
  function closePanel() {
    if (panel === "settings") {
      select(beforeSettings.current.wallId);
      setThirdPerson(beforeSettings.current.thirdPerson);
    }
    setPanel("tools");
  }
  const [shots, setShots] = useState<Shot[]>([]),
    [user, setUser] = useState("");
  const [album, setAlbum] = useState("");
  const shutterLock = useRef(false);
  const [capturing, setCapturing] = useState(false);
  const refreshVersion = useRef(0);
  const [albumNotice, setAlbumNotice] = useState("");
  const [reload, reloadAlbum] = useState(0);
  const key = (id: string) => "rd:porcelain:camera:" + id + ":" + plan.id;
  useEffect(() => {
    let mounted = true,
      revision = 0;
    async function read() {
      const version = ++revision;
      try {
        const result = await fetch("/api/auth/me", { cache: "no-store" }).then(
          (r) => r.json(),
        );
        if (!mounted || version !== revision) return;
        const id = result.user?.id || "";
        setUser(id);
        setAlbum(id ? projectId || localStorage.getItem(key(id)) || "" : "");
      } catch {
        if (mounted) notify("Не удалось проверить вход в аккаунт.");
      }
    }
    void read();
    window.addEventListener(accountSignedInEvent, read);
    window.addEventListener("pageshow", read);
    return () => {
      mounted = false;
      window.removeEventListener(accountSignedInEvent, read);
      window.removeEventListener("pageshow", read);
    };
  }, [projectId, plan.id]);
  useEffect(() => {
    setShots([]);
    setAlbumNotice("");
  }, [album]);
  useEffect(() => {
    if (!album) return;
    let alive = true, retries = 0, timer: number;
    async function load() {
      try {
        const version = refreshVersion.current;
        const rows = await listShots(album);
        if (!alive || version !== refreshVersion.current) return;
        retries = 0;
        setAlbumNotice("");
        setShots((prev) => [
          ...prev.filter(
            (p) =>
              p.source.startsWith("data:") && !rows.some((r) => r.id === p.id),
          ),
          ...rows,
        ]);
        if (rows.some((r) => r.status === "rendering"))
          timer = window.setTimeout(load, 4000);
      } catch (e) {
        if (!alive) return;
        setAlbumNotice((e as Error).message);
        if (++retries < 3) timer = window.setTimeout(load, 1500 * retries);
      }
    }
    void load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [album, gallery, reload]);
  useEffect(() => {
    if (phone !== "raising") return;
    let active = true;
    const enter = () => {
      if (active) {
        setThirdPerson(false);
        select("");
        setPhone("camera");
      }
    };
    void planner.current?.raisePhone().then(enter, enter);
    return () => {
      active = false;
    };
  }, [phone]);
  useEffect(() => {
    const el = frameBox.current;
    if (!el || phone !== "camera") return;
    function resize() {
      if (!el) return;
      const width = el.clientWidth,
        height = el.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(1, width / 960);
      el.style.setProperty("--phone-pixels-x", width / scale + "px");
      el.style.setProperty("--phone-pixels-y", height / scale + "px");
      el.style.setProperty("--phone-scale", String(scale));
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [phone]);
  const returnToWalk = useCallback(() => {
    setPhone(null);
    setThirdPerson(true);
    select("");
    setPanel("tools");
  }, []);
  useEffect(() => {
    if (!phone || capturing) return;
    const box = frameBox.current;
    let sceneWindow: Window | null = null;
    function exitOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.repeat || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      event.stopPropagation();
      returnToWalk();
    }
    // Walk controls consume keydown inside the scene, so handle release there.
    function bindScene() {
      sceneWindow?.removeEventListener("keyup", exitOnEscape, true);
      sceneWindow = box?.querySelector("iframe")?.contentWindow ?? null;
      sceneWindow?.addEventListener("keyup", exitOnEscape, true);
    }
    bindScene();
    box?.addEventListener("load", bindScene, true);
    window.addEventListener("keydown", exitOnEscape, true);
    return () => {
      window.removeEventListener("keydown", exitOnEscape, true);
      box?.removeEventListener("load", bindScene, true);
      sceneWindow?.removeEventListener("keyup", exitOnEscape, true);
    };
  }, [phone, capturing, returnToWalk]);
  function togglePhone() {
    if (phone) {
      returnToWalk();
      return;
    }
    notify("");
    rotate(true);
    setMini(false);
    planner.current?.clearSelection();
    if (thirdPerson && !active) {
      setPhone("raising");
    } else {
      setThirdPerson(false);
      select("");
      setPhone("camera");
    }
  }
  async function photograph() {
    if (shutterLock.current) return;
    shutterLock.current = true;
    try {
      if (!user) {
        document
          .querySelector<HTMLButtonElement>(".pc-masthead .site-account-login")
          ?.click();
        notify("Войдите, чтобы сохранить снимок.");
        return;
      }
      setCapturing(true);
      let id = album;
      if (!id) {
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name + " · Керамогранит",
            projectType: "Раскладка керамогранита",
          }),
        });
        const body = await res.json();
        if (!res.ok) throw Error(body.error || "Не удалось создать альбом.");
        id = body.project.id;
        localStorage.setItem(key(user), id);
        setAlbum(id);
      }
      let captured: Shot | undefined;
      await camera.takePhoto(id, (job, image) => {
        const shot: Shot = {
          id: job,
          source: image,
          image: null,
          status: "rendering",
          created_at: new Date().toISOString(),
        };
        captured = shot;
        setShots((old) => [shot, ...old]);
        setCapturing(false);
        returnToWalk();
        setPanel("gallery");
      });
      if (captured) {
        refreshVersion.current++;
        let rows: Shot[];
        try {
          rows = await listShots(id);
        } catch {
          reloadAlbum(n => n + 1);
          return;
        }
        const shot = captured;
        setShots(
          rows.some((row) => row.id === shot.id)
            ? rows
            : [{ ...shot, status: "unsaved" }, ...rows],
        );
      }
    } catch (e) {
      notify((e as Error).message);
    } finally {
      shutterLock.current = false;
      setCapturing(false);
    }
  }
  async function finish() {
    setSaving(true);
    try {
      if ((dirty.current || pose || active) && planner.current)
        onChange((await planner.current.snapshot()).scene);
      close();
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="pc-walk-page">
      <Header />
      <main className="wall-decoration pc-walk">
        <div className="wall-work-toolbar">
          <button onClick={finish} disabled={saving}>
            ← К раскладке на полу
          </button>
          <LayoutHistoryButtons canUndo={!saving && history.canUndo} canRedo={!saving && history.canRedo}
            onChange={direction => planner.current?.history(direction)} />
          <SaveLayoutButton id={plan.source.hash} disabled={saving} notify={notify} save={async title=>{
            if (!planner.current) throw Error("Дождитесь загрузки стен.");
            await saveNamed(title,(await planner.current.snapshot()).scene);
          }} />
          <PrintButton onClick={() => void print(async () => {
            if (!planner.current) throw Error("Дождитесь загрузки стен.");
            return (await planner.current.snapshot()).scene;
          }, notify)} />
          <div className="pc-walk-actions">
            <button
              className="pc-eye-control"
              aria-label="Вид из глаз"
              title="Вид из глаз"
              aria-pressed={!active && !thirdPerson}
              disabled={capturing || phone === "raising"}
              onClick={() => {
                setPhone(null);
                setThirdPerson(false);
                select("");
              }}
            >
              <EyeViewIcon />
            </button>
            <button
              className="pc-eye-control"
              aria-label="Вид от третьего лица"
              title="Вид от третьего лица"
              aria-pressed={!active && thirdPerson}
              disabled={capturing || phone === "raising"}
              onClick={() => {
                setPhone(null);
                setThirdPerson(true);
                select("");
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="7" r="3" />
                <path d="M5 20v-2a7 7 0 0 1 14 0v2M2 7V3h4m12 0h4v4" />
              </svg>
            </button>
            <button
              aria-expanded={mini}
              disabled={!!phone}
              onClick={() => setMini((v) => !v)}
            >
              Мини-план
            </button>

          </div>
        </div>
        {message && (
          <p role="status" onClick={() => notify("")}>
            {message}
          </p>
        )}
        <section
          className={"pc-walk-stage" + (phone === "camera" ? " has-shots" : "")}
        >
          <div
            className={
              "pc-walk-view" + (phone === "camera" ? " phone-active" : "")
            }
          >
            <div
              ref={frameBox}
              className={"pc-phone-frame" + (landscape ? " landscape" : "")}
            >
              <PlannerView
                onEnterWalk={() => select("")}
                porcelain
                tileSamples={samples}
                onTileSample={rememberTile}
                galleryOpen={panel !== "tools"}
                appearance={appearance}
                photoSidebarHeight={photoSidebarHeight}
                phone={phone}
                thirdPerson={thirdPerson}
                ref={planner}
                plan={plan}
                projectId={"porcelain-" + plan.id}
                projectName={name}
                mode={active ? "3d" : "eye"}
                wallWork={context}
                disabled={catalog !== null || saving || !!photo}
                onHistoryChange={setHistory}
                onDirty={changed}
                onSceneChange={onChange}
                onWalkPose={setPose}
                onWallNavigate={(direction) =>
                  select(
                    walls[
                      (walls.indexOf(active!) + direction + walls.length) %
                        walls.length
                    ].id,
                  )
                }
                onWallTileCatalog={(target) =>
                  openCatalog(
                    target ? target.widthMm + "x" + target.heightMm : "",
                  )
                }
              />
              {capturing && (
                <span className="pc-shutter-status" role="status">
                  Сохраняем кадр…
                </span>
              )}
              {phone === "camera" && (
                <div className="pc-phone-bar">
                  <button
                    type="button"
                    aria-label="Повернуть телефон"
                    title="Повернуть телефон"
                    onClick={() => rotate((v) => !v)}
                    disabled={capturing}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <rect
                        x="7"
                        y="7"
                        width="10"
                        height="12"
                        rx="2"
                        transform="rotate(-28 12 13)"
                      />
                      <path d="M6 5a8 8 0 0 1 12 1l1.5 2M20 4v4h-4" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="pc-phone-shutter"
                    aria-label="Сфотографировать"
                    onClick={() => void photograph()}
                    disabled={capturing || camera.rendering}
                  />
                  <button
                    type="button"
                    aria-label="Закрыть камеру"
                    title="Закрыть камеру (Esc)"
                    aria-keyshortcuts="Escape"
                    onClick={togglePhone}
                    disabled={capturing}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m6.5 6.5 11 11m0-11-11 11" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </div>
          <aside ref={sidebar}
            className={"pc-photo-sidebar" + (panel !== "tools" ? " is-open" : "")}
            aria-label="Камера, фотографии и персонаж"
          >
            {panel !== "tools" ? <>
              <div className="pc-album-header">
                <button type="button" aria-label="Назад к инструментам" title="Назад к инструментам" onClick={closePanel}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7"/></svg>
                </button>
                <h2>{gallery ? "Мои фото" : "Настройки персонажа"}</h2>
              </div>
              {gallery && albumNotice && <p role="status">{albumNotice} <button type="button" onClick={() => reloadAlbum(n => n+1)}>Обновить</button></p>}
              {gallery ? <PhoneGallery shots={shots} open={setPhoto} notify={notify} />
                : <VisitorSettings appearance={appearance} update={changeAppearance} />}
            </> : <WalkSidebarTools
              phoneActive={!!phone}
              cameraDisabled={phone === "raising" || capturing || (!phone && camera.rendering)}
              toggleCamera={togglePhone}
              openGallery={() => setPanel("gallery")}
              openSettings={openSettings}
              settingsDisabled={!!phone || capturing}
            />}
          </aside>
          {mini && (
            <div className="wall-mini">
              <WallPlan
                compact
                plan={plan}
                surfaces={walls}
                selected={walls.map((w) => w.id)}
                current={activeId || looked?.surface.id}
                pose={active ? null : pose}
                lookPoint={looked?.point}
                onChange={() => {}}
                onJump={(id) => {
                  select(id);
                  setMini(false);
                }}
              />
            </div>
          )}
          {photo && (
            <dialog ref={photoDialog} className="pc-walk-photo" aria-label="Снимок помещения" onClose={() => setPhoto("")}>
              <img src={photo} alt="Снимок помещения с текущего ракурса" />
              <div className="pc-photo-actions">
                <a href={photo} download={photo.includes("/assets/visual-render-") ? "Room Design.webp" : "Room Design.png"} aria-label="Скачать снимок" title="Скачать снимок">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
                </a>
                <button type="button" autoFocus aria-label="Закрыть снимок" title="Закрыть (Esc)" onClick={() => photoDialog.current?.close()}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
                </button>
              </div>
            </dialog>
          )}
        </section>
        {catalog !== null && (
          <Floor2Catalog
            open
            tileOnly
            purpose="wall"
            target="Раскладка на стене"
            requiredFormat={catalog}
            onClose={() => openCatalog(null)}
            onTry={(p) => {
              if (!p.tile) return;
              rememberTile(p);
              planner.current?.wallTile({
                ...p,
                ...p.tile,
                image: new URL(p.tile.image, location.origin).href,
              });
              openCatalog(null);
            }}
          />
        )}
      </main>
    </div>
  );
}
