export const furnitureCatalogPageSize = 24;
export const publicFurnitureDefaultSort = "name";

const catalogNameCollator = new Intl.Collator("ru", { numeric: true, sensitivity: "base" });

export function compareCatalogNames(left: { name: string }, right: { name: string }) {
  return catalogNameCollator.compare(left.name, right.name);
}

export function compareCatalogProductsByName(left: { name: string; id: string }, right: { name: string; id: string }) {
  return compareCatalogNames(left, right) || left.id.localeCompare(right.id);
}

export function compareCatalogPriceAvailability(left: { price: number }, right: { price: number }) {
  return Number(right.price > 0) - Number(left.price > 0);
}

export const furnitureCatalogCategories = [
  {type:"sofa",name:"Диван",icon:"sofa"}, {type:"armchair",name:"Кресло",icon:"chair"},
  {type:"chair",name:"Стул",icon:"stool"}, {type:"ottoman",name:"Пуфы",icon:"stool"}, {type:"dining_table",name:"Стол обеденный",icon:"table"},
  {type:"coffee_table",name:"Стол журнальный",icon:"table"}, {type:"desk_table",name:"Стол письменный и туалетный",icon:"table"},
  {type:"console",name:"Консоль",icon:"table"}, {type:"shoe_rack",name:"Обувница",icon:"cabinet"},
  {type:"bed",name:"Кровать",icon:"bed"}, {type:"rug",name:"Ковёр",icon:"rug"},
  {type:"light",name:"Светильник",icon:"lamp"}, {type:"technical_light",name:"Технический свет",icon:"lamp"}, {type:"decor",name:"Декор для дома",icon:"decor"},
  {type:"cabinet",name:"Шкаф",icon:"cabinet"}, {type:"dresser",name:"Комод",icon:"dresser"}, {type:"nightstand",name:"Прикроватная тумба",icon:"nightstand"}, {type:"tv_stand",name:"TV-тумба",icon:"tv_stand"},
  {type:"shelving",name:"Стеллаж",icon:"cabinet"}, {type:"shelf",name:"Полка",icon:"cabinet"},
  {type:"porcelain",name:"Керамогранит и плитка",icon:"decor"}, {type:"sanitary",name:"Сантехника",icon:"decor"},
] as const;

export const publicFurnitureCategories=[
    ...furnitureCatalogCategories.filter(({type})=>!["technical_light","porcelain","sanitary"].includes(type)),
    {type:"bar_stool",name:"Барный стул",icon:"stool"},
    {type:"bench",name:"Скамья",icon:"stool"},
    {type:"daybed",name:"Кушетка",icon:"sofa"},
    {type:"mirror",name:"Зеркала",icon:"decor"},
    {type:"screen",name:"Ширма",icon:"decor"},
    {type:"wall_storage",name:"Настенная секция",icon:"cabinet"},
    {type:"living_system",name:"Модульная система",icon:"cabinet"},
    {type:"kitchen_accessory",name:"Аксессуар для кухни",icon:"decor"},
    {type:"pet_bed",name:"Лежанка для собаки",icon:"decor"},
    {type:"vase",name:"Ваза",icon:"decor"},
    {type:"side_table",name:"Приставной столик",icon:"table"},
    {type:"bar_table",name:"Барный стол",icon:"table"},
    {type:"sideboard",name:"Сервант и буфет",icon:"cabinet"},
    {type:"coat_rack",name:"Вешалка для одежды",icon:"cabinet"},
    {type:"painting",name:"Картина и панно",icon:"decor"},
 ] as const;
