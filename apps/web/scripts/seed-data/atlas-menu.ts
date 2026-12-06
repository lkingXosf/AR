import type { SeedMenu } from "./types";

/**
 * Menus de démo du restaurant publié « Atlas Marrakech » (slug atlas-marrakech, MAD).
 * - « Carte » (actif) : 3 catégories, 15 plats, dont 2 épuisés (Tanjia, Chebakia) ;
 *   12 plats avec photo d'exemple, 3 sans (salade marocaine, kefta, jus d'orange).
 * - « Menu Ramadan » (INACTIF) : 2 plats, jamais visibles sur le menu public.
 * Textes en FR, AR (arabe standard) et EN. Prix réalistes en centimes de dirham.
 */
export const ATLAS_MENUS: readonly SeedMenu[] = [
  {
    name: { fr: "Carte", ar: "القائمة", en: "Menu" },
    isActive: true,
    categories: [
      {
        name: { fr: "Entrées", ar: "المقبلات", en: "Starters" },
        description: {
          fr: "Soupes et salades marocaines, à partager.",
          ar: "حساء وسلطات مغربية للمشاركة.",
          en: "Moroccan soups and salads, to share.",
        },
        dishes: [
          {
            name: { fr: "Harira", ar: "حريرة", en: "Harira" },
            description: {
              fr: "Soupe traditionnelle aux tomates, lentilles, pois chiches et herbes fraîches.",
              ar: "حساء تقليدي بالطماطم والعدس والحمص والأعشاب الطازجة.",
              en: "Traditional soup with tomatoes, lentils, chickpeas and fresh herbs.",
            },
            priceCents: 2500,
            photo: ["#b5462f", "#e2a35a"],
          },
          {
            name: { fr: "Zaalouk", ar: "زعلوك", en: "Zaalouk" },
            description: {
              fr: "Caviar d'aubergines grillées au cumin, à l'ail et à la coriandre.",
              ar: "باذنجان مشوي مهروس بالكمون والثوم والكزبرة.",
              en: "Smoky aubergine dip with cumin, garlic and coriander.",
            },
            priceCents: 3000,
            photo: ["#5b3a5e", "#a8745a"],
          },
          {
            name: { fr: "Briouates au fromage", ar: "بريوات بالجبن", en: "Cheese briouates" },
            description: {
              fr: "Feuilletés croustillants farcis au fromage frais et aux herbes.",
              ar: "رقائق مقرمشة محشوة بالجبن الطري والأعشاب.",
              en: "Crispy pastries filled with fresh cheese and herbs.",
            },
            priceCents: 3500,
            photo: ["#d9a441", "#f3dca0"],
          },
          {
            name: { fr: "Salade marocaine", ar: "سلطة مغربية", en: "Moroccan salad" },
            description: {
              fr: "Tomates, concombres et oignons finement coupés, huile d'olive et citron.",
              ar: "طماطم وخيار وبصل مقطعة ناعمًا بزيت الزيتون والليمون.",
              en: "Finely diced tomatoes, cucumbers and onions with olive oil and lemon.",
            },
            priceCents: 2800,
          },
          {
            name: { fr: "Taktouka", ar: "تكتوكة", en: "Taktouka" },
            description: {
              fr: "Poivrons grillés et tomates mijotés à l'ail et au paprika.",
              ar: "فلفل مشوي وطماطم مطهوة بالثوم والفلفل الأحمر.",
              en: "Grilled peppers and tomatoes simmered with garlic and paprika.",
            },
            priceCents: 2800,
            photo: ["#c0392b", "#e67e22"],
          },
        ],
      },
      {
        name: { fr: "Plats", ar: "الأطباق الرئيسية", en: "Main courses" },
        description: {
          fr: "Tajines, couscous et spécialités mijotées.",
          ar: "طواجن وكسكس وأطباق مطهوة ببطء.",
          en: "Tagines, couscous and slow-cooked specialities.",
        },
        dishes: [
          {
            name: { fr: "Pastilla au poulet", ar: "بسطيلة بالدجاج", en: "Chicken pastilla" },
            description: {
              fr: "Feuilleté sucré-salé au poulet, amandes, cannelle et sucre glace.",
              ar: "فطيرة مالحة وحلوة بالدجاج واللوز والقرفة والسكر الناعم.",
              en: "Sweet and savoury pie with chicken, almonds, cinnamon and icing sugar.",
            },
            priceCents: 11000,
            photo: ["#a0522d", "#f0c27b"],
          },
          {
            name: {
              fr: "Tajine de poulet au citron confit",
              ar: "طاجين الدجاج بالليمون المصبّر",
              en: "Chicken tagine with preserved lemon",
            },
            description: {
              fr: "Poulet mijoté aux citrons confits et aux olives violettes.",
              ar: "دجاج مطهو ببطء مع الليمون المصبّر والزيتون البنفسجي.",
              en: "Slow-cooked chicken with preserved lemons and purple olives.",
            },
            priceCents: 9500,
            photo: ["#b8860b", "#f5d76e"],
          },
          {
            name: {
              fr: "Couscous aux sept légumes",
              ar: "كسكس بسبع خضر",
              en: "Seven-vegetable couscous",
            },
            description: {
              fr: "Semoule roulée à la main, bouillon et sept légumes de saison.",
              ar: "كسكس مفتول باليد مع المرق وسبع خضر موسمية.",
              en: "Hand-rolled semolina with broth and seven seasonal vegetables.",
            },
            priceCents: 9000,
            photo: ["#e1b866", "#7a9a3a"],
          },
          {
            name: { fr: "Tanjia marrakchia", ar: "طنجية مراكشية", en: "Marrakech tanjia" },
            description: {
              fr: "Bœuf confit au cumin et au citron, cuit lentement dans la jarre.",
              ar: "لحم بقري مطهو ببطء في الجرة بالكمون والليمون المصبّر.",
              en: "Beef slow-cooked in a clay jar with cumin and preserved lemon.",
            },
            priceCents: 12000,
            isAvailable: false,
            photo: ["#6b2d1a", "#b5651d"],
          },
          {
            name: { fr: "Rfissa", ar: "رفيسة", en: "Rfissa" },
            description: {
              fr: "Msemen effiloché, poulet, lentilles et bouillon au fenugrec.",
              ar: "مسمن مفتت مع الدجاج والعدس ومرق الحلبة.",
              en: "Shredded msemen with chicken, lentils and fenugreek broth.",
            },
            priceCents: 10500,
            photo: ["#c9822b", "#5e3a1c"],
          },
          {
            name: {
              fr: "Tajine de kefta aux œufs",
              ar: "طاجين الكفتة بالبيض",
              en: "Kefta tagine with eggs",
            },
            description: {
              fr: "Boulettes de bœuf épicées en sauce tomate, œufs pochés.",
              ar: "كرات لحم متبلة في صلصة الطماطم مع البيض.",
              en: "Spiced beef meatballs in tomato sauce with poached eggs.",
            },
            priceCents: 8500,
          },
        ],
      },
      {
        name: { fr: "Desserts & boissons", ar: "الحلويات والمشروبات", en: "Desserts & drinks" },
        description: {
          fr: "Pâtisseries marocaines, thé et jus frais.",
          ar: "حلويات مغربية وشاي وعصائر طازجة.",
          en: "Moroccan pastries, tea and fresh juices.",
        },
        dishes: [
          {
            name: { fr: "Cornes de gazelle", ar: "كعب الغزال", en: "Gazelle horns" },
            description: {
              fr: "Pâtisseries à la pâte d'amande parfumée à la fleur d'oranger.",
              ar: "حلوى بعجينة اللوز المعطرة بماء الزهر.",
              en: "Almond paste pastries scented with orange blossom.",
            },
            priceCents: 3500,
            photo: ["#f5e6c8", "#d4a373"],
          },
          {
            name: { fr: "Chebakia", ar: "شباكية", en: "Chebakia" },
            description: {
              fr: "Pâtisserie au sésame frite et enrobée de miel.",
              ar: "حلوى بالسمسم مقلية ومغطاة بالعسل.",
              en: "Fried sesame pastry coated in honey.",
            },
            priceCents: 3000,
            isAvailable: false,
            photo: ["#8b4513", "#daa520"],
          },
          {
            name: { fr: "Thé à la menthe", ar: "شاي بالنعناع", en: "Mint tea" },
            description: {
              fr: "Thé vert à la menthe fraîche, servi à la marocaine.",
              ar: "شاي أخضر بالنعناع الطازج على الطريقة المغربية.",
              en: "Green tea with fresh mint, served the Moroccan way.",
            },
            priceCents: 1500,
            photo: ["#2e7d32", "#a5d6a7"],
          },
          {
            name: { fr: "Jus d'orange pressé", ar: "عصير برتقال طازج", en: "Fresh orange juice" },
            description: {
              fr: "Oranges pressées à la minute.",
              ar: "برتقال معصور عند الطلب.",
              en: "Oranges squeezed to order.",
            },
            priceCents: 2000,
          },
        ],
      },
    ],
  },
  {
    name: { fr: "Menu Ramadan", ar: "قائمة رمضان", en: "Ramadan menu" },
    isActive: false,
    categories: [
      {
        name: { fr: "Ftour", ar: "الفطور", en: "Iftar" },
        dishes: [
          {
            name: { fr: "Dattes et lait", ar: "تمر وحليب", en: "Dates and milk" },
            description: {
              fr: "Dattes Medjool et lait frais, pour rompre le jeûne.",
              ar: "تمر المجهول وحليب طازج للإفطار.",
              en: "Medjool dates and fresh milk to break the fast.",
            },
            priceCents: 1500,
          },
          {
            name: { fr: "Sellou", ar: "سلو", en: "Sellou" },
            description: {
              fr: "Farine grillée, amandes et sésame, au miel et à l'anis.",
              ar: "دقيق محمص مع اللوز والسمسم بالعسل واليانسون.",
              en: "Toasted flour with almonds and sesame, honey and anise.",
            },
            priceCents: 2500,
          },
        ],
      },
    ],
  },
];
