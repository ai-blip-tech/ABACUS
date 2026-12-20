import block from "./lighting-block-profiles.json" with { type: "json" };
import { lightingBrandDesigners } from "./lighting-designers";
import type { PublicBrandProfile } from "./public-brand-profiles";

export const lightingProfiles: Record<string, PublicBrandProfile> = {
  ...Object.fromEntries(Object.entries(block).map(([key, profile]) => [key, {
    ...profile,
    origin: [profile.origin[0]],
    designers: lightingBrandDesigners(key as keyof typeof block),
  } satisfies PublicBrandProfile])),
  "flos": {
    designers: lightingBrandDesigners("flos"),
    "displayName": "Flos",
    "manufacturer": "Фабрика освещения",
    "listWithoutProducts": true,
    "officialUrl": "https://professional.flos.com/en/global/",
    "origin": [
      "Италия"
    ],
    "intro": "Арка торшера Arco переносит свет туда, где его ждут, без потолочного подвеса. А в Parentesi источник света можно передвигать вдоль натянутого троса. В обоих случаях устройство светильника видно с первого взгляда: именно оно и делает предмет узнаваемым.",
    "hero": {
      "src": "/catalog-brand-photos/flos/bb1b500956fea03ad9f4.webp",
      "alt": "Flos — Arco",
      "caption": "Arco"
    },
    "featuredSourceIds": [
      "flos:arco-272",
      "flos:parentesi-340",
      "flos:snoopy-359",
      "flos:265-265",
      "flos:gatto-304"
    ],
    "aboutHeadline": "Flos. Свет как предмет дизайна",
    "aboutText": "История Flos началась в Италии в 1962 году. Один из первых экспериментов марки связан с техникой Cocoon: мягкий полупрозрачный слой формировали поверх каркаса, получая объём без тяжёлого абажура. В ранних работах братьев Акилле и Пьера Джакомо Кастильони и дизайнеров Афры и Тобиа Скарпа уже виден подход Flos: новое устройство света может изменить привычный силуэт лампы.",
    "catalogIntro": "Начните с того, как вы хотите пользоваться светом. Для зоны чтения подойдёт направленный свет, для обеденного стола важна точка, над которой он нужен, а у стены можно работать с отражением. В каталоге Room Design представлены разные типы светильников Flos; систему монтажа и параметры следует смотреть в карточке выбранной версии.",
    "aboutImage": {
      "src": "/catalog-brand-photos/flos/a1d4fa3239b173e2abda.webp",
      "alt": "Flos — Comwell Copenhagen Portside",
      "caption": "Comwell Copenhagen Portside"
    },
    "facts": [
      {
        "value": "Италия",
        "label": "Страна"
      },
      {
        "value": "116",
        "label": "Моделей в каталоге"
      }
    ],
    "gallery": [
      {
        "src": "/catalog-brand-photos/flos/88a8c21a6fc885548122.webp",
        "alt": "Flos Parentesi",
        "title": "Parentesi"
      },
      {
        "src": "/catalog-brand-photos/flos/67915f1f445754e32bdd.webp",
        "alt": "Flos Gatto",
        "title": "Gatto"
      }
    ],
    "resourcesTitle": "Материалы фабрики",
    "resources": [
      {
        "title": "Flos",
        "description": "Официальный каталог светильников",
        "href": "https://professional.flos.com/en/global/"
      }
    ]
  },
  "artemide": {
    designers: lightingBrandDesigners("artemide"),
    "displayName": "Artemide",
    "manufacturer": "Фабрика освещения",
    "listWithoutProducts": true,
    "officialUrl": "https://www.artemide.com/en/",
    "origin": [
      "Италия"
    ],
    "intro": "У Tolomeo пантограф позволяет подтянуть источник света к рабочей поверхности. У Eclisse внутренний экран поворачивается, открывая или закрывая лампу. Эти два предмета показывают, как Artemide превращает повседневный жест в часть дизайна.",
    "hero": {
      "src": "/catalog-brand-photos/artemide/2468f267053c8b16f643.webp",
      "alt": "Artemide — Tolomeo",
      "caption": "Tolomeo"
    },
    "featuredSourceIds": [
      "artemide:tolomeo-table-1849546",
      "artemide:eclisse-32542",
      "artemide:tizio-18869",
      "artemide:fato-32628",
      "artemide:pausania-1794787",
      "artemide:alfa-31923",
      "artemide:castore-tavolo-3493990",
      "artemide:chlorophilia-2358260",
      "artemide:mercury-39526",
      "artemide:alphabet-of-light-circular-3382107",
      "artemide:melampo-floor-27837",
      "artemide:discovery-wall-4039201"
    ],
    "aboutHeadline": "Artemide. Свет, который подстраивается под человека",
    "aboutText": "Artemide основали в Милане в 1960 году Эрнесто Джисмонди и Серджо Мацца. Компания называет свой подход The Human Light: свет должен отвечать тому, что человек делает в пространстве. Это видно и в лаконичной Eclisse Вико Маджистретти, и в Tolomeo Микеле Де Лукки и Джанкарло Фассины, где положение светильника можно менять вслед за задачей.",
    "catalogIntro": "Выбирайте не только форму, но и то, как светильник будет работать в комнате. За рабочим столом важны положение источника и направление света. Рядом с кроватью важен доступ к выключателю. А подвес над столом стоит выбирать с учётом высоты и способа монтажа.",
    "aboutImage": {
      "src": "/catalog-brand-photos/artemide/b5fcc9b94921f8490de0.webp",
      "alt": "Artemide — Tolomeo в тёмной отделке",
      "caption": "Tolomeo в тёмной отделке"
    },
    "facts": [
      {
        "value": "Италия",
        "label": "Страна"
      },
      {
        "value": "227",
        "label": "Моделей в каталоге"
      }
    ],
    "gallery": [
      {
        "src": "/catalog-brand-photos/artemide/724b3f0cf4e2da822a37.webp",
        "title": "Eclisse",
        "alt": "Artemide — Eclisse",
        "caption": "Eclisse"
      }
    ],
    "resourcesTitle": "Материалы фабрики",
    "resources": [
      {
        "title": "Artemide",
        "description": "Официальный каталог светильников",
        "href": "https://www.artemide.com/en/"
      }
    ]
  },
  "vibia": {
    designers: lightingBrandDesigners("vibia"),
    "displayName": "Vibia",
    "manufacturer": "Фабрика освещения",
    "listWithoutProducts": true,
    "officialUrl": "https://vibia.com/en/int/",
    "origin": [
      "Испания"
    ],
    "intro": "У Vibia светильник часто задаёт не только свет, но и рисунок пространства. В системе Plusminus световые элементы крепятся на токопроводящую текстильную ленту. Ленту можно вести в разных направлениях, поэтому композиция зависит не только от формы светильника, но и от архитектуры комнаты.",
    "hero": {
      "src": "/catalog-brand-photos/vibia/62a555dbdc0c51890eb8.webp",
      "alt": "Vibia — Plusminus · Фото Daniela Trost",
      "caption": "Plusminus · Фото Daniela Trost"
    },
    "featuredSourceIds": [
      "vibia:array",
      "vibia:knit",
      "vibia:tempo",
      "vibia:mayfair",
      "vibia:flamingo"
    ],
    "aboutHeadline": "Vibia. Свет, из которого складывается атмосфера",
    "aboutText": "Vibia возникла в Барселоне. В центре её подхода то, как человек ощущает пространство: где ему удобно читать, куда хочется сесть, какой свет нужен за общим столом. В коллекциях есть самостоятельные светильники и системы, которые собирают под конкретное помещение.",
    "catalogIntro": "Один подвес может отметить стол, а несколько источников помогают выделить разные зоны комнаты. Если понравился интерьерный кадр Vibia, стоит уточнить, что перед вами: один артикул, готовая композиция или система, для которой нужно подобрать элементы и крепления.",
    "aboutImage": {
      "src": "/catalog-brand-photos/vibia/5faf9d943e16941e7419.webp",
      "alt": "Vibia — Plusminus",
      "caption": "Plusminus"
    },
    "facts": [
      {
        "value": "Испания",
        "label": "Страна"
      },
      {
        "value": "76",
        "label": "Семейств в каталоге"
      },
      {
        "value": "641",
        "label": "Комплектаций"
      }
    ],
    "gallery": [
      {
        "src": "/catalog-brand-photos/vibia/12a5e980a1a98d10dacf.webp",
        "title": "Plusminus",
        "alt": "Vibia — Plusminus",
        "caption": "Plusminus"
      },
      {
        "src": "/catalog-brand-photos/vibia/5fed87e6944cf5f58e49.webp",
        "title": "Plusminus",
        "alt": "Vibia — Plusminus",
        "caption": "Plusminus"
      }
    ],
    "resourcesTitle": "Материалы фабрики",
    "resources": [
      {
        "title": "Vibia",
        "description": "Официальный каталог светильников",
        "href": "https://vibia.com/en/int/"
      }
    ]
  }
};
