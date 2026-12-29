"use client";

import { tileFormatKey } from "@/lib/tile-format";
import ProductFavorite from "@/app/catalog/product-favorite";
import { bmHomeLogo } from "@/lib/bm-home";
import { lightingBlock, isLightingBrand, lightingPriceOnRequest } from "@/lib/lighting-brands";
import { SiteAccountControl } from "./site-account";
import SiteLanguageControl from "./site-language-control";

import type { CatalogProduct } from "@/lib/furniture-catalog-product";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { giovannettiLogo } from "@/lib/giovannetti-catalog";
import caliaItaliaLogo from "@/assets/brands/calia-italia/logo.webp";
import naturedesignLogo from "@/assets/brands/naturedesign/logo.webp";
import unitedAlabasterLogo from "@/assets/brands/united-alabaster/logo.webp";
import laudarteLogo from "@/assets/brands/laudarte/logo.webp";
import { compareCatalogNames, furnitureCatalogCategories, furnitureCatalogPageSize, publicFurnitureCategories, catalogAlphabeticalSort } from "@/lib/furniture-catalog-options";
import { catalogDiscount } from "@/lib/catalog-search";
import {floorTileFromProduct} from "@/lib/floor-tile-product";
import {catalogModelPreviewStatus} from "@/lib/catalog-model3d";
import "./furniture-catalog-page.css";
import {useCoveringHistory} from './use-covering-history';
import {productFromTile} from '@/lib/floor-2/model';
import TileCatalogView from "./tile-catalog-view";
import CatalogSortMenu from "./catalog-sort-menu";
import { matchesBrandName } from "@/lib/catalog-brand-search";
import { ceramicFacetKeys, type CeramicFacetValues } from "@/lib/public-ceramic-facets";
import { BrandSearchField, CatalogCategoryControls } from "./catalog/catalog-category-controls";
import {publicBrandHref,publicBrandSlug,publicProductHref} from "@/lib/public-catalog";
import { loadCatalogReference } from "@/public/in-my-room/catalog.mjs";
import { readLayoutPicker, returnLayoutProduct } from "@/public/in-my-room/layout-picker.mjs";
import type { PublicFurnitureFirstPage } from "@/lib/public-furniture-catalog-snapshot";

export type { CatalogProduct } from "@/lib/furniture-catalog-product";

type Brand = { id:string; name:string; count:number };
const colorFilterEnabled=false;
export type Filters = CeramicFacetValues & { designs:string[]; colors:string[]; formats:string[]; type:string; format:string; brands:string[]; query:string; subtype:string; color:string; recliner:string; sleeper:string; ottoman:string; available:boolean; model3d:boolean; sort:string; priceMin:string; priceMax:string; widthMin:string; widthMax:string; page:number };
const alphabeticalPublicCategories = [...publicFurnitureCategories].sort(compareCatalogNames);
const initialFilters: Filters = {tileTypes:[],finishes:[],thicknesses:[],designs:[],colors:[],formats:[],type:"sofa",format:"",brands:[],query:"",subtype:"",color:"",recliner:"",sleeper:"",ottoman:"",available:false,model3d:false,sort:"",priceMin:"",priceMax:"",widthMin:"",widthMax:"",page:1};
const brandLogos:Record<string,string> = {...Object.fromEntries(Object.values(lightingBlock).map(({label,logo})=>["brand:"+label.toLowerCase(),logo])),"brand:flos":"/catalog-brand-photos/flos/logo.svg","brand:artemide":"/catalog-brand-photos/artemide/logo.svg","brand:vibia":"/catalog-brand-photos/vibia/logo.svg","brand:calia italia":caliaItaliaLogo.src,"brand:cattelan italia":"/catalog-brand-photos/cattelan-italia/logo.webp","brand:wendelbo":"/catalog-brand-photos/wendelbo/logo.webp","brand:giovannetti collezioni":giovannettiLogo,"brand:naturedesign":naturedesignLogo.src,"brand:united alabaster":unitedAlabasterLogo.src,"brand:laudarte":laudarteLogo.src,"brand:fuga":"/catalog-brands/fuga.png","brand:leve home":"/catalog-brands/leve-home.png","brand:norr møbler":"/catalog-brands/norr-mobler.png","brand:bm home":bmHomeLogo,"brand:seyvaa paris":"/catalog-brands/seyvaa.svg","brand:mobliberica":"/catalog-brands/mobliberica.webp","brand:lumen center":"/catalog-brands/lumen-center.png"};

export default function FurnitureCatalogPage({projectName,roomName,selectedIds=[],onClose,onSelect,initialCategory="sofa",initialBrandId,initialDesigns=[],requiredFormat:lockedFormat="",actionLabel,surfaceDetails=false,surfaceOnly=false,planning3D=false,prefer3D=false,onCustomCabinet,headerAction,initialPage,editorialBrand,ceramicLogos,layoutPickerId}:{projectName?:string;roomName?:string;selectedIds?:string[];onClose?:()=>void;onSelect?:(product:CatalogProduct,category:string)=>void;initialCategory?:string;initialBrandId?:string;initialDesigns?:string[];requiredFormat?:string;actionLabel?:string;surfaceDetails?:boolean;surfaceOnly?:boolean;planning3D?:boolean;prefer3D?:boolean;onCustomCabinet?:(kind:"dresser"|"tv_stand")=>void;headerAction?:ReactNode;initialPage?:PublicFurnitureFirstPage;editorialBrand?:{href:string;name:string;logo:string};ceramicLogos?:Record<string,string|undefined>;layoutPickerId?:string}) {
  const requiredFormat = tileFormatKey(lockedFormat);
  const browseOnly = !onClose;
  const publicCatalog = browseOnly && !layoutPickerId;
  const [layoutPicker, setLayoutPicker] = useState<ReturnType<typeof readLayoutPicker>>();
  const [pickingProduct, setPickingProduct] = useState("");
  const [layoutPickError, setLayoutPickError] = useState("");
  const pickerBusy = useRef(false);
  useEffect(() => {
    if (layoutPickerId) setLayoutPicker(readLayoutPicker(layoutPickerId));
  }, [layoutPickerId]);
  const showIndividualCabinets = !surfaceOnly && !layoutPickerId && (browseOnly || !!onCustomCabinet);
  const categories = browseOnly && !surfaceOnly ? alphabeticalPublicCategories : furnitureCatalogCategories;
  const defaultType = browseOnly && initialCategory === "all" ? "all"
    : categories.some(category => category.type === initialCategory) ? initialCategory : "sofa";
  const defaultSort = surfaceOnly && surfaceDetails && !browseOnly ? "price_asc"
    : prefer3D && !browseOnly ? "model3d_first" : "";
  const [filters,setFilters]=useState<Filters>(()=>({...initialFilters,designs:initialDesigns,brands:initialBrandId?[initialBrandId]:[],format:requiredFormat,sort:defaultSort,type:defaultType}));
  const firstFilters = useRef(initialPage ? filters : null);
  const coveringHistory=useCoveringHistory();
  const [tileDesignOptions,setTileDesignOptions]=useState<string[]>([]);
  const [ceramicFacets, setCeramicFacets] = useState<CeramicFacetValues>();
  const [brandSearch, setBrandSearch] = useState("");
  const brandStrip = useRef<HTMLElement>(null);
  const recentIds=!browseOnly&&surfaceOnly&&surfaceDetails?coveringHistory.products.filter(p=>p.category==='tile').map(p=>p.id).join(','):'';
  const selectProduct=(product:CatalogProduct,category:string)=>{onSelect?.(product,category);if(category==='porcelain')try{void coveringHistory.remember(productFromTile(product));}catch{}};
  const [searchInput,setSearchInput]=useState("");
  const [products,setProducts]=useState<CatalogProduct[]>(initialPage?.products ?? []);
  const [brands,setBrands]=useState<Brand[]>(initialPage?.productBrands ?? []);
  const [categorySubtypes,setCategorySubtypes]=useState<Record<string,string[]>>(initialPage?.categorySubtypes ?? {});
  const [categoryColors,setCategoryColors]=useState<Record<string,string[]>>(initialPage?.categoryColors ?? {});
  const [categoryCounts,setCategoryCounts]=useState<Record<string,number>>(initialPage?.categoryCounts ?? {});
  const cabinetCategory = browseOnly && (initialCategory === "dresser" || initialCategory === "tv_stand") ? initialCategory : null;
  const [expandedCategory,setExpandedCategory]=useState<string|null>(cabinetCategory);
  const [total,setTotal]=useState(initialPage?.total ?? 0);const [tileFormats,setTileFormats]=useState<string[]>([]);
  const [loading,setLoading]=useState(!initialPage);
  const [error,setError]=useState("");
  const [catalogNotice,setCatalogNotice]=useState(initialPage?.catalogNotice ?? "");
  const [unavailableSources,setUnavailableSources]=useState<string[]>(initialPage?.unavailableSources ?? []);
  const [retry,setRetry]=useState(0);
  const [detail,setDetail]=useState<CatalogProduct|null>(null);
  const firstControl=useRef<HTMLButtonElement>(null);
  function updateDesignUrl(designs: string[]) {
    if (!surfaceOnly || !publicCatalog) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("designs");
    for (const design of designs) url.searchParams.append("designs", design);
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }

  const update = (patch: Partial<Filters>) => {
    if (patch.designs) updateDesignUrl(patch.designs);
    setFilters(current => ({
      ...current,
      ...(patch.type && patch.type !== current.type ? { color: "", recliner: "", sleeper: "", ottoman: "" } : {}),
      ...patch,
      ...(requiredFormat ? { format: requiredFormat } : {}),
      page: 1,
    }));
  };

  useEffect(()=>{firstControl.current?.focus();},[]);
  useEffect(()=>{if(surfaceOnly&&surfaceDetails)return;const escape=(event:KeyboardEvent)=>{if(event.key!=="Escape")return;if(detail)setDetail(null);else onClose?.();};window.addEventListener("keydown",escape);return()=>window.removeEventListener("keydown",escape);},[detail,onClose,surfaceOnly,surfaceDetails]);
  useEffect(()=>{const timer=window.setTimeout(()=>setFilters(current=>current.query===searchInput.trim()?current:{...current,query:searchInput.trim(),page:1}),300);return()=>window.clearTimeout(timer);},[searchInput]);
  useEffect(()=>{
    if(!browseOnly&&surfaceOnly&&surfaceDetails&&!coveringHistory.ready)return;
    if(filters===firstFilters.current)return;
    const controller=new AbortController();setLoading(true);setError("");
    const params=new URLSearchParams({type:filters.type,page:String(filters.page),limit:String(furnitureCatalogPageSize)});
    if(layoutPickerId)params.set("searchBy","product");
    if(surfaceOnly){
      params.set("scope","surfaces");
      if(browseOnly)params.set("publicBrowse","1");
    }
    else if(browseOnly)params.set("scope","furniture");
    if(surfaceDetails){params.set("covering","1");if(filters.format)params.set("format",lockedFormat || filters.format);if(lockedFormat)params.set("lockOrientation","1");}
    if(recentIds)params.set("recent",recentIds);
    for(const value of filters.designs)params.append("designs",value);
    for(const value of filters.colors)params.append("colors",value);
    for(const value of filters.formats)params.append("formats",value);
    for (const key of ceramicFacetKeys) {
      for (const value of filters[key]) params.append(key, value);
    }
    if(filters.brands.length)params.set("brands",filters.brands.join(","));
    if(planning3D&&filters.model3d)params.set("model3d","1");
    if(filters.available)params.set("available","1");
    for(const [key,value] of Object.entries({q:filters.query,subtype:filters.subtype,color:colorFilterEnabled||surfaceDetails?filters.color:"",recliner:filters.recliner,sleeper:filters.sleeper,ottoman:filters.ottoman,sort:filters.sort,minPrice:filters.priceMin,maxPrice:filters.priceMax,widthMinMm:filters.widthMin,widthMaxMm:filters.widthMax}))if(value)params.set(key,value);
    fetch(`/api/catalog?${params}`,{signal:controller.signal}).then(async response=>{
      const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Каталог временно недоступен.");if(controller.signal.aborted)return;
      const raw=Array.isArray(payload.products)?payload.products:[];
      const next=surfaceDetails?raw.map((p:CatalogProduct)=>{try{const tile=floorTileFromProduct(p);return{...p,image:tile.image+'&v=3',images:[tile.image+'&v=3'],widthMm:tile.widthMm,depthMm:tile.heightMm,heightMm:tile.thicknessMm||null,price:tile.price||0,priceUnit:tile.priceUnit};}catch{return p;}}):raw;
      setProducts(items=>filters.page===1?next:[...items,...next.filter((product:CatalogProduct)=>!items.some(item=>item.id===product.id))]);
      setTileDesignOptions(Array.isArray(payload.tileDesigns)?payload.tileDesigns:[]);setTotal(Number(payload.total)||0);setTileFormats(Array.isArray(payload.tileFormats)?payload.tileFormats:[]);
      setCeramicFacets(payload.ceramicFacets);
      setCatalogNotice(typeof payload.catalogNotice==='string'?payload.catalogNotice:'');
      setBrands(Array.isArray(payload.productBrands)?payload.productBrands:[]);
      setCategorySubtypes(payload.categorySubtypes||{});
      setCategoryColors(payload.categoryColors||{});
      setCategoryCounts(payload.categoryCounts||{});
      setUnavailableSources(Array.isArray(payload.unavailableSources)?payload.unavailableSources:[]);
    }).catch(reason=>{if(!controller.signal.aborted)setError(reason.message||"Не удалось загрузить каталог.");}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[filters,retry,planning3D,surfaceOnly,surfaceDetails,recentIds,coveringHistory.ready,browseOnly,layoutPickerId]);

  async function pickForLayout(product: CatalogProduct) {
    if (!layoutPickerId || !layoutPicker || !product.source || !product.sourceId || pickerBusy.current) return;
    pickerBusy.current = true;
    setPickingProduct(product.id);
    setLayoutPickError("");
    try {
      const query = new URLSearchParams({source: product.source, product: product.sourceId});
      const article = filters.query.trim();
      if (article && article.length <= 100) query.set("article", article);
      const selection = await loadCatalogReference(query);
      if (await returnLayoutProduct(layoutPickerId, selection, "catalog")) return;
      setLayoutPickError("Откройте каталог заново из In My Room.");
    } catch {
      setLayoutPickError("Не удалось загрузить товар. Попробуйте ещё раз.");
    }
    pickerBusy.current = false;
    setPickingProduct("");
  }

  const toggleBrand=(id:string)=>{const selected=filters.brands.includes(id);update({brands:selected?filters.brands.filter(item=>item!==id):[...filters.brands,id],...(!selected&&id==="brand:gomoon"?{type:"technical_light",subtype:""}:{})});};
  const showAllFurniture=()=>{update({type:"all",brands:[],subtype:""});setExpandedCategory(null);};
  const reset = () => {
    updateDesignUrl([]);
    setFilters(current => surfaceOnly
      ? { ...initialFilters, type: "porcelain", format: requiredFormat, sort: browseOnly ? defaultSort : current.sort }
      : { ...initialFilters, type: browseOnly ? "all" : initialFilters.type, sort: defaultSort });
    setSearchInput("");
  };
  const tileFilterCount = filters.designs.length + filters.colors.length + filters.formats.length
    + ceramicFacetKeys.reduce((count, key) => count + filters[key].length, 0);
  const filterCount=tileFilterCount+Number(!!filters.format)+filters.brands.length+Number(Boolean(filters.query))+Number(Boolean(filters.subtype))+Number(Boolean(filters.color))+Number(Boolean(filters.recliner))+Number(Boolean(filters.sleeper))+Number(Boolean(filters.ottoman))+Number(filters.available)+Number(filters.model3d)+Number(Boolean(filters.sort))+Number(Boolean(filters.priceMin||filters.priceMax))+Number(Boolean(filters.widthMin||filters.widthMax));
  const selectedCategory=categories.find(item=>item.type===filters.type);
  const sortOptions = [
    { value: "", label: "Без сортировки" },
    ...(browseOnly ? [{ value: catalogAlphabeticalSort, label: "По алфавиту" }] : []),
    ...(prefer3D ? [{ value: "model3d_first", label: "Сначала с 3D-моделью" }] : []),
    { value: "price_asc", label: "Сначала дешевле" },
    { value: "price_desc", label: "Сначала дороже" },
    { value: "discount_desc", label: "По величине скидки" },
  ];

  const tileCatalog = surfaceOnly && surfaceDetails && (
    <TileCatalogView sidebarOnly={publicCatalog} ceramicFacets={ceramicFacets} designs={tileDesignOptions}
      products={products} brands={browseOnly ? brands.filter(brand => brand.count > 0 || filters.brands.includes(brand.id)) : brands}
      colors={categoryColors[filters.type] || []} formats={tileFormats} filters={filters} search={searchInput}
      onSearch={setSearchInput} update={update} reset={reset} total={total} loading={loading} error={error}
      notice={catalogNotice} retry={() => setRetry(v => v + 1)} more={() => setFilters(current => ({...current, page: current.page + 1}))}
      onClose={onClose} onSelect={onSelect ? selectProduct : undefined} selectedIds={selectedIds} requiredFormat={requiredFormat} />
  );
  if (tileCatalog && !publicCatalog) return tileCatalog;

  const visibleBrands = brands.filter(brand => (!surfaceOnly || brand.count > 0 || filters.brands.includes(brand.id))
    && (!publicCatalog || matchesBrandName(brand.name, brandSearch)));

  return <section className={"room-catalog-page"+(surfaceOnly&&!publicCatalog?" room-catalog-surfaces":"")+(onClose?"":" room-catalog-browse")}
    role={onClose?"dialog":undefined} aria-modal={onClose?true:undefined} aria-labelledby="room-catalog-title">
    <header className="room-catalog-header">
      {layoutPicker ? <a className="room-catalog-home" href={layoutPicker.returnTo}>{layoutPicker.mode === "layout" ? "← К планировке" : "← В In My Room"}</a>
        : onClose?<button className="room-catalog-selection-count" ref={firstControl} type="button" onClick={onClose} title="Вернуться в проект">Выбрано товаров — <span aria-live="polite" aria-atomic="true">{new Set(selectedIds).size}</span></button>
        :<Link href="/" className="room-catalog-home">← На главную</Link>}
      <div>
        {onClose&&<span>{projectName} · {roomName}</span>}
        <h1 id="room-catalog-title">{onClose?"Каталог брендов партнеров":layoutPickerId?"Каталог мебели":"Каталог товаров"}</h1>
      </div>
      {onClose&&<button className="room-catalog-close" type="button" onClick={onClose} aria-label="Закрыть каталог">×</button>}
      {!onClose && <div className="room-catalog-header-actions">{!layoutPickerId && headerAction}<SiteLanguageControl /><SiteAccountControl /></div>}
    </header>
    {layoutPickerId ? <p className="room-catalog-intro">
      {layoutPicker ? "Дважды нажмите на карточку или нажмите «Выбрать», чтобы добавить товар." :
        layoutPicker === null ? "Откройте каталог из In My Room, чтобы выбрать товар." : "Открываем каталог…"}
    </p> : publicCatalog && <CatalogCategoryControls centered label="Категории товаров"
      selected={surfaceOnly ? "porcelain" : "furniture"} furnitureHref="/catalog" porcelainHref="/catalog?type=porcelain">
      <form className="brands-directory-search" role="search" onSubmit={event => {
        event.preventDefault();
        brandStrip.current?.querySelector("a")?.focus();
      }}>
        <BrandSearchField value={brandSearch} onChange={event => setBrandSearch(event.target.value)} />
      </form>
    </CatalogCategoryControls>}
    <section className="room-catalog-brands" aria-label="Выбор бренда" ref={brandStrip}>
      {!brandSearch.trim() && <button type="button" className={(browseOnly&&!layoutPickerId&&!surfaceOnly?filters.type==="all":!filters.brands.length)?"active":""}
        aria-pressed={browseOnly&&!layoutPickerId&&!surfaceOnly?filters.type==="all":!filters.brands.length}
        onClick={()=>browseOnly&&!surfaceOnly?showAllFurniture():update({brands:[]})}>
        <i>RD</i><span><b>Все бренды</b>{!browseOnly&&<small>Вся мебель</small>}</span>
      </button>}
      {publicCatalog && editorialBrand && matchesBrandName(editorialBrand.name, brandSearch) && <Link href={editorialBrand.href}
        className="room-catalog-brand-public room-catalog-brand-public--wordmark" aria-label={editorialBrand.name}>
        <img src={editorialBrand.logo} alt="" />
      </Link>}
      {publicCatalog && brandSearch.trim() && !visibleBrands.length && !(editorialBrand && matchesBrandName(editorialBrand.name, brandSearch))
        && <p role="status" className="room-catalog-brand-empty">Бренды не найдены.</p>}
      {visibleBrands.map(brand=>{
        const href = publicBrandHref(brand.name);
        if (browseOnly && !layoutPickerId && editorialBrand?.href === href) return null;
        const logoUrl = ceramicLogos?.[publicBrandSlug(brand.name)] ?? brandLogos[brand.id];
        const logo=logoUrl?<img className="room-catalog-brand-logo" src={logoUrl} alt=""/>:<i aria-hidden="true">{brand.name.split(/\s+/).map(word=>word[0]).join("").slice(0,2)}</i>;
        return browseOnly && !layoutPickerId
          ? <Link key={brand.id} href={href} className="room-catalog-brand-public">{logo}<b>{brand.name}</b></Link>
          : <button key={brand.id} type="button" className={filters.brands.includes(brand.id)?"active":""} disabled={brand.count===0&&!filters.brands.includes(brand.id)} aria-pressed={filters.brands.includes(brand.id)} onClick={()=>toggleBrand(brand.id)}>{logo}<span><b>{brand.name}</b><small>{brand.count.toLocaleString("ru-RU")} товаров</small></span></button>;
      })}
    </section>
    {catalogNotice&&<p className="room-catalog-warning" role="status">{catalogNotice}</p>}
    {unavailableSources.length>0&&<p className="room-catalog-warning" role="status">Некоторые бренды временно недоступны. Показываем товары доступных партнёров.</p>}
    <div className="room-catalog-layout">
      {tileCatalog || <aside className="room-catalog-filters" aria-label="Фильтры каталога">
        <div className="room-catalog-filter-head"><span>ФИЛЬТРЫ</span>{filterCount>0&&<button type="button" onClick={reset}>Сбросить всё</button>}</div>
        <label className="room-catalog-available"><input type="checkbox" role="switch" checked={filters.available} onChange={event=>update({available:event.target.checked})}/><span className="room-catalog-switch-track" aria-hidden="true"/><span>В наличии</span></label>
        {planning3D&&<label className="room-catalog-available"><input type="checkbox" role="switch" checked={filters.model3d} onChange={e=>update({model3d:e.target.checked})}/><span className="room-catalog-switch-track" aria-hidden="true"/><span>Есть 3D-модель</span></label>}
        <details className="room-catalog-types" open={cabinetCategory ? true : undefined}><summary>Тип товара <span>{filters.type==="all"?"Все":selectedCategory?.name}{filters.subtype?` · ${filters.subtype}`:""}</span></summary>
          <div className="room-catalog-category-list">
          {browseOnly&&<div className="room-catalog-category"><button type="button" className={filters.type==="all"?"active":""} onClick={showAllFurniture}>Все типы</button></div>}
          {categories.filter(item => item.type === filters.type
            || showIndividualCabinets && ["dresser", "tv_stand"].includes(item.type)
            || !browseOnly && filters.brands.length !== 1
            || categoryCounts[item.type] === undefined || categoryCounts[item.type] > 0).map(item=>{
            const cabinetKind = item.type === "dresser" || item.type === "tv_stand" ? item.type : null;
            const variants = categorySubtypes[item.type] || [];
            const hasOptions = variants.length > 0 || Boolean(cabinetKind && (browseOnly && showIndividualCabinets || onCustomCabinet));
            const expanded = hasOptions && expandedCategory === item.type;
            return <div className="room-catalog-category" key={item.type}>
              <button type="button" className={filters.type===item.type?"active":""} aria-expanded={hasOptions ? expanded : undefined} aria-controls={hasOptions ? `catalog-variants-${item.type}` : undefined} onClick={()=>{setExpandedCategory(hasOptions&&!expanded?item.type:null);if(filters.type!==item.type)update({type:item.type,subtype:""});}}>{item.name}{hasOptions&&<span aria-hidden="true">{expanded?"−":"+"}</span>}</button>
              {expanded&&<div className="room-catalog-variants" id={`catalog-variants-${item.type}`} role="group" aria-label={`Варианты: ${item.name}`}>
                <button type="button" className={filters.type===item.type&&!filters.subtype?"active":""} aria-pressed={filters.type===item.type&&!filters.subtype} onClick={()=>update({type:item.type,subtype:""})}>Все варианты</button>
                {browseOnly&&showIndividualCabinets&&cabinetKind&&<Link className="room-catalog-custom-cabinet" href={`/catalog/configurator/${cabinetKind}`}>Индивидуальный вариант</Link>}
                {variants.map(value=><button type="button" key={value} className={filters.type===item.type&&filters.subtype===value?"active":""} aria-pressed={filters.type===item.type&&filters.subtype===value} onClick={()=>update({type:item.type,subtype:value})}>{value}</button>)}
                {onCustomCabinet&&cabinetKind&&<button type="button" onClick={()=>onCustomCabinet(cabinetKind)}>{cabinetKind==="tv_stand"?"Индивидуальная":"Индивидуальный вариант"}</button>}
              </div>}
            </div>;
          })}</div>
        </details>
        {(colorFilterEnabled||surfaceDetails&&!!categoryColors[filters.type]?.length)&&<details className="room-catalog-types room-catalog-colors"><summary>Выбор цвета{filters.color&&<span>{filters.color}</span>}</summary>
          <div className="room-catalog-variants" role="group" aria-label="Варианты цвета">
            <button type="button" className={!filters.color?"active":""} aria-pressed={!filters.color} onClick={()=>update({color:""})}>Все цвета</button>
            {(categoryColors[filters.type]||[]).map(color=><button type="button" key={color} className={filters.color===color?"active":""} aria-pressed={filters.color===color} onClick={()=>update({color:filters.color===color?"":color})}>{color}</button>)}
            {!categoryColors[filters.type]?.length&&<small>Поставщики не указали цвета для этого типа товаров.</small>}
          </div>
        </details>}
        {(filters.type==="sofa"||filters.type==="armchair")&&([{key:"recliner",title:"Реклайнер"},{key:"sleeper",title:"Спальное место"},{key:"ottoman",title:"Оттоманка"}] as const).filter(item=>item.key!=="ottoman"||filters.type==="sofa").map(({key,title})=><details className="room-catalog-types room-catalog-feature" key={key}><summary>{title}{filters[key]&&<span>{filters[key]==="yes"?"Да":"Нет"}</span>}</summary><div className="room-catalog-variants" role="group" aria-label={title}>{[{value:"",label:"Неважно"},{value:"yes",label:"Да"},{value:"no",label:"Нет"}].map(option=><button type="button" key={option.value} className={filters[key]===option.value?"active":""} aria-pressed={filters[key]===option.value} onClick={()=>update({[key]:option.value})}>{option.label}</button>)}</div></details>)}
        {surfaceDetails&&(tileFormats.length>0||!!requiredFormat)&&<label className="room-catalog-format">Формат, мм<select aria-label="Формат плитки" disabled={!!requiredFormat} value={filters.format} onChange={e=>update({format:e.target.value})}><option value="">Все форматы</option>{[...new Set([...(requiredFormat?[requiredFormat]:[]),...tileFormats])].map(f=><option key={f} value={f}>{f.replace('x',' × ')}</option>)}</select></label>}
        <fieldset><legend>Цена, руб.</legend><div className="room-catalog-range"><input inputMode="numeric" value={filters.priceMin} onChange={event=>update({priceMin:event.target.value.replace(/\D/g,"")})} placeholder="от" aria-label="Минимальная цена"/><input inputMode="numeric" value={filters.priceMax} onChange={event=>update({priceMax:event.target.value.replace(/\D/g,"")})} placeholder="до" aria-label="Максимальная цена"/></div></fieldset>
        <fieldset><legend>Ширина, мм</legend><div className="room-catalog-range"><input inputMode="numeric" value={filters.widthMin} onChange={event=>update({widthMin:event.target.value.replace(/\D/g,"")})} placeholder="от" aria-label="Минимальная ширина"/><input inputMode="numeric" value={filters.widthMax} onChange={event=>update({widthMax:event.target.value.replace(/\D/g,"")})} placeholder="до" aria-label="Максимальная ширина"/></div></fieldset>
      </aside>}
      <main className="room-catalog-results">
        <div className="room-catalog-toolbar">
          <form onSubmit={event=>{event.preventDefault();update({query:searchInput.trim()});}}><span>⌕</span><input value={searchInput} onChange={event=>setSearchInput(event.target.value)} placeholder={layoutPickerId ? "Название товара или артикул" : "Название, бренд или артикул"} aria-label="Поиск по каталогу"/></form>
          <div>
            <span role="status" aria-live="polite">{loading&&filters.page===1?"Загружаем…":`${total.toLocaleString("ru-RU")} товаров`}</span>
            {browseOnly ? <CatalogSortMenu options={sortOptions} value={filters.sort} onChange={sort => update({sort})} /> :
              <select value={filters.sort} onChange={event=>update({sort:event.target.value})} aria-label="Сортировка">
                {sortOptions.map(({value,label}) => <option key={value} value={value}>{label}</option>)}
              </select>}
          </div>
        </div>
        {layoutPickError && <p className="room-catalog-warning" role="alert">{layoutPickError}</p>}
        {filters.query&&<p className="room-catalog-search-note" role="status">{surfaceDetails?"Поиск по покрытиям с учётом выбранных фильтров.":"Поиск по всему каталогу. Фильтры слева временно не применяются; сортировка сохраняется."}</p>}
        {surfaceDetails&&!publicCatalog&&filterCount>0&&<div className="room-catalog-active-filters">{filters.brands.map(id=><button key={id} onClick={()=>update({brands:filters.brands.filter(b=>b!==id)})}>{brands.find(b=>b.id===id)?.name||id} ×</button>)}{filters.format&&<button disabled={!!requiredFormat} onClick={()=>update({format:""})}>{filters.format.replace('x',' × ')} мм{!requiredFormat&&' ×'}</button>}{filters.color&&<button onClick={()=>update({color:""})}>{filters.color} ×</button>}{filters.available&&<button onClick={()=>update({available:false})}>В наличии ×</button>}{(filters.priceMin||filters.priceMax)&&<button onClick={()=>update({priceMin:"",priceMax:""})}>Цена {filters.priceMin||'0'}–{filters.priceMax||'∞'} ×</button>}{(filters.widthMin||filters.widthMax)&&<button onClick={()=>update({widthMin:"",widthMax:""})}>Ширина ×</button>}{filters.query&&<button onClick={()=>{setSearchInput("");update({query:""});}}>Поиск: {filters.query} ×</button>}</div>}
        {filterCount>0&&<div className="room-catalog-active-filters"><span>Выбрано фильтров: {filterCount}</span><button type="button" onClick={reset}>Сбросить фильтры</button></div>}
        {error&&filters.page===1?<div className="room-catalog-error"><b>Каталог не загрузился</b><p>{error}</p><button type="button" onClick={()=>setRetry(value=>value+1)}>Повторить</button></div>:<div className="room-catalog-grid" aria-busy={loading}>{loading&&filters.page===1?Array.from({length:8},(_,index)=><div className="room-catalog-skeleton" key={index}/>):products.map(product=>{
          const productHref = product.source && product.source !== "gomoon" && product.sourceId
            ? publicProductHref({source:product.source,sourceId:product.sourceId}) : undefined;
          const canOpenProduct = Boolean(productHref);
          const discount = catalogDiscount(product);
          const discountPercent = Math.round(discount * 100);
          const {widthMm, depthMm, heightMm} = product;
          const dimensions = surfaceDetails
            ? (widthMm && depthMm ? `${widthMm} × ${depthMm} мм` : "Формат не указан")
              + (heightMm ? ` · Толщина ${heightMm.toLocaleString("ru-RU")} мм` : "")
            : widthMm || depthMm || heightMm
              ? `${widthMm || "—"} × ${depthMm || "—"} × ${heightMm || "—"} мм` : "Габариты уточняются";
          const catalogCard = <>
            <span className="room-catalog-card-image">
              {product.image ? <img src={product.image} alt={product.name} loading={surfaceDetails ? "lazy" : undefined}/> : <i>Нет фото</i>}
              {!isLightingBrand(product.source) && <em>{product.available ? "В наличии" : "Под заказ"}</em>}
              {discount > 0 && <span className="room-catalog-discount" aria-label={`Скидка ${discountPercent}%`}>−{discountPercent}%</span>}
            </span>
            <small>{product.brand}</small>
            <h3>{product.name}</h3>
            <p>{product.source === "vibia" ? `Базовый код ${product.article}` : product.article ? `Арт. ${product.article}` : "Артикул не указан"}</p>
            <p>{dimensions}</p>
            <span className="room-catalog-price">
              {discount > 0 && <del aria-label="Старая цена">{product.oldPrice.toLocaleString("ru-RU")} руб.</del>}
              <strong style={lightingPriceOnRequest(product.source,product.price) ? {color:"#426d50"} : undefined}>
                {product.price > 0 ? `${product.price.toLocaleString("ru-RU")} руб.${product.priceUnit ? "/" + product.priceUnit : ""}`
                  : isLightingBrand(product.source) ? "По запросу" : "Цена по запросу"}
              </strong>
              {product.priceNotice && <small className="room-catalog-price-note">{product.priceNotice}</small>}
            </span>
          </>;
          return <article key={product.id} className={selectedIds.includes(product.id)?"room-catalog-card selected":"room-catalog-card"}>
          {publicCatalog && productHref &&
            <ProductFavorite product={{name:product.name, brand:product.brand, article:product.article, image:product.image, href:productHref}} />}
          {layoutPickerId ? <button className="room-catalog-card-body" type="button"
            disabled={!layoutPicker || !canOpenProduct || !!pickingProduct}
            onClick={event => { if (event.detail === 0) void pickForLayout(product); }}
            onDoubleClick={() => void pickForLayout(product)}>{catalogCard}</button>
            : browseOnly&&productHref?<Link className="room-catalog-card-body" href={productHref} prefetch={surfaceDetails ? false : undefined}>{catalogCard}</Link>:<button className="room-catalog-card-body" type="button" onClick={()=>setDetail(product)}><span className="room-catalog-card-image">{product.image?<img src={product.image} alt={product.name}/>:<i>Нет фото</i>}{!isLightingBrand(product.source)&&<em>{product.available?"В наличии":"Под заказ"}</em>}</span><small>{product.brand}</small>{planning3D&&<span className={`room-catalog-model-badge ${catalogModelPreviewStatus(product).ready?"has-model":""}`}>{catalogModelPreviewStatus(product).label}</span>}<h3>{product.name}</h3><p>{product.source==="vibia"?`Базовый код ${product.article}`:product.article?`Арт. ${product.article}`:"Артикул не указан"}</p><span className="room-catalog-price"><strong style={lightingPriceOnRequest(product.source,product.price)?{color:"#426d50"}:undefined}>{product.price>0?`${new Intl.NumberFormat("ru-RU").format(product.price)} руб.`:isLightingBrand(product.source)?"По запросу":"Цена по запросу"}</strong></span></button>}
          {layoutPickerId ? <button className="room-catalog-choose" type="button"
            disabled={!layoutPicker || !canOpenProduct || !!pickingProduct}
            onClick={() => void pickForLayout(product)}>
              {pickingProduct === product.id ? "Загружаем…" : "Выбрать"}
            </button> : onSelect
            ? <button className="room-catalog-choose" type="button" onClick={()=>onSelect(product,filters.type)}>{selectedIds.includes(product.id)?"Уже выбран":actionLabel||"Выбрать"}</button>
            : productHref
              ? <Link className="public-view-product" href={productHref} prefetch={surfaceDetails ? false : undefined}>Посмотреть товар</Link>
              : <button className="room-catalog-choose" type="button" onClick={() => setDetail(product)}>Посмотреть товар</button>}
        </article>})}</div>}
        {!loading&&!error&&!products.length&&<div className="room-catalog-empty"><b>{filters.type==='porcelain'?'Нет подходящей плитки':'По этим условиям товаров нет'}</b><p>{filters.type==='porcelain'?'Показываем только товары с проверенными текстурами. Непригодные изображения исключены. Попробуйте сбросить фильтры.':'Измените запрос или сбросьте фильтры.'}</p><button type="button" onClick={reset}>Сбросить фильтры</button></div>}
        {products.length<total&&<button className="room-catalog-more" type="button" disabled={loading} onClick={()=>setFilters(current=>({...current,page:current.page+1}))}>{loading?"Загружаем…":"Показать ещё"}</button>}
        {error&&filters.page>1&&<p role="alert">{error} <button type="button" onClick={()=>setRetry(value=>value+1)}>Повторить</button></p>}
      </main>
    </div>
    {detail&&<aside className="room-catalog-detail" aria-label="Подробности товара"><button className="room-catalog-detail-close" type="button" onClick={()=>setDetail(null)} aria-label="Закрыть подробности">×</button><div className="room-catalog-detail-gallery">{(detail.images?.length?detail.images:[detail.image]).slice(0,4).map((image,index)=><img src={image} alt={`${detail.name}, изображение ${index+1}`} key={`${image}-${index}`}/>)}</div><small>{detail.brand}</small><h2>{detail.name}</h2><p>Арт. {detail.article||"не указан"}</p><dl><div><dt>Габариты</dt><dd>{detail.widthMm||"—"} × {detail.depthMm||"—"} × {detail.heightMm||"—"} мм</dd></div>{detail.material&&<div><dt>Материал</dt><dd>{detail.material}</dd></div>}{detail.color&&<div><dt>Цвет</dt><dd>{detail.color}</dd></div>}<div><dt>Наличие</dt><dd>{detail.available?"В наличии":"Под заказ"}</dd></div></dl>{detail.description&&<p className="room-catalog-description">{detail.description}</p>}<strong style={lightingPriceOnRequest(detail.source,detail.price)?{color:"#426d50"}:undefined}>{detail.price>0?`${new Intl.NumberFormat("ru-RU").format(detail.price)} руб.${detail.priceUnit?'/'+detail.priceUnit:''}`:isLightingBrand(detail.source)?"По запросу":"Цена по запросу"}</strong>{onSelect&&<button className="room-catalog-detail-choose" type="button" onClick={()=>onSelect(detail,filters.type)}>{actionLabel||"Выбрать для проекта"}</button>}{detail.url&&<a href={detail.url} target="_blank" rel="noreferrer">Открыть у партнёра ↗</a>}</aside>}
  </section>;
}
