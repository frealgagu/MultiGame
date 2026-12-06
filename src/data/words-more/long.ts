import type { Lang } from '../../core/types';
import type { MoreWords } from './types';

/** Long words (9 to 12 letters), `WORD|clue`, for the hardest levels of Scrambled Words. */
export const LONG: Record<Lang, MoreWords> = {
  en: {
    animals: ['CATERPILLAR|Will turn into a butterfly', 'PORCUPINE|Covered in sharp quills', 'CHIMPANZEE|Clever ape that uses tools', 'ALLIGATOR|Reptile of the swamps', 'GRASSHOPPER|Jumping insect of the fields', 'SALAMANDER|Amphibian with a long tail', 'WOODPECKER|Bird that taps on trees', 'RATTLESNAKE|Snake that shakes its tail', 'NIGHTINGALE|Bird that sings at night', 'CHAMELEON|Lizard that changes color'],
    food: ['BLUEBERRY|Small blue fruit', 'CAULIFLOWER|White vegetable like broccoli', 'CUCUMBER|Long green salad vegetable', 'SPAGHETTI|Long thin pasta', 'MARMALADE|Orange jam', 'PANCAKES|Flat breakfast cakes', 'MUSHROOMS|They grow in the forest after rain', 'SANDWICH|Bread with a filling', 'CHEESECAKE|Sweet cake made with cheese', 'MEATBALLS|Round balls of minced meat'],
    countries: ['SWITZERLAND|Land of the Alps and watches', 'PHILIPPINES|Country of over seven thousand islands', 'MADAGASCAR|Big island off Africa', 'MOZAMBIQUE|African country on the Indian Ocean', 'AFGHANISTAN|Country of Kabul', 'KAZAKHSTAN|Biggest country in Central Asia'],
    home: ['BOOKSHELF|Holds books', 'WARDROBE|Where clothes hang', 'BATHROOM|Has a tub and a sink', 'DISHWASHER|Washes the plates for you', 'STAIRCASE|Goes up to the next floor', 'CANDLESTICK|Holds a candle', 'WASHBASIN|Sink for washing your hands', 'TOOTHBRUSH|Cleans your teeth', 'FLOWERPOT|A plant grows in it'],
    nature: ['RAINFOREST|Hot, wet and full of trees', 'HURRICANE|Huge storm with very strong wind', 'SNOWFLAKE|Tiny piece of snow', 'EARTHQUAKE|The ground shakes', 'MOUNTAIN|Very high land', 'THUNDERSTORM|Rain with lightning and thunder'],
    jobs: ['FIREFIGHTER|Puts out fires', 'PHOTOGRAPHER|Takes pictures', 'VETERINARIAN|Doctor for animals', 'SHOPKEEPER|Runs a shop', 'MECHANIC|Fixes cars', 'POLICEMAN|Keeps order in the streets'],
    body: ['FINGERNAIL|Grows at the tip of a finger', 'SHOULDERS|Where your arms meet your body', 'EYEBROWS|Hair above the eyes', 'BACKBONE|Runs down your back'],
    clothes: ['UNDERWEAR|Goes under your clothes', 'SWIMSUIT|For the pool or the beach', 'RAINCOAT|Keeps you dry in the rain', 'SWEATSHIRT|Warm top for sports'],
    sports: ['BASKETBALL|Throw the ball through the hoop', 'BASEBALL|Hit the ball and run the bases', 'SKATEBOARD|Board on four wheels', 'MARATHON|Very long race', 'BADMINTON|Played with a shuttlecock'],
    transport: ['HELICOPTER|Flies with spinning blades', 'MOTORCYCLE|Two wheels and an engine', 'SAILBOAT|Moved by the wind', 'SPACESHIP|Travels to the stars'],
    school: ['CLASSROOM|Where lessons are given', 'DICTIONARY|Explains what words mean', 'CALCULATOR|Does sums for you', 'BLACKBOARD|The teacher writes on it', 'HOMEWORK|School work done at home'],
    city: ['SKYSCRAPER|Very tall building', 'SUPERMARKET|Big shop for food', 'RESTAURANT|Where you eat out', 'CROSSWALK|Where you cross the street'],
  },
  es: {
    animals: ['MARIPOSA|Insecto de alas de colores', 'SALAMANDRA|Anfibio de cola larga', 'CHIMPANCE|Simio muy listo', 'SALTAMONTES|Insecto que salta en el campo', 'RUISEÑOR|Pájaro que canta de noche'],
    food: ['ESPAGUETIS|Pasta larga y fina', 'ALBONDIGAS|Bolas de carne picada', 'CHAMPIÑONES|Setas blancas', 'MAGDALENA|Bollo pequeño para el desayuno'],
    home: ['LAVAVAJILLAS|Lava los platos por ti', 'ESTANTERIA|Mueble para los libros', 'MICROONDAS|Calienta la comida en un momento', 'CANDELABRO|Sostiene velas'],
    nature: ['HURACAN|Tormenta de vientos muy fuertes', 'TERREMOTO|La tierra tiembla', 'ARCOIRIS|Colores en el cielo tras la lluvia', 'RELAMPAGO|Luz de la tormenta'],
    sports: ['MARATON|Carrera muy larga', 'NATACION|Deporte en la piscina'],
    transport: ['HELICOPTERO|Vuela con hélices', 'MOTOCICLETA|Dos ruedas y motor'],
    school: ['DICCIONARIO|Explica qué significan las palabras', 'CALCULADORA|Hace las cuentas por ti', 'SACAPUNTAS|Afila el lápiz'],
    city: ['RASCACIELOS|Edificio altísimo', 'SUPERMERCADO|Tienda grande de comida', 'RESTAURANTE|Donde comes fuera de casa'],
  },
  fr: {
    animals: ['SAUTERELLE|Insecte qui saute dans les champs', 'CHIMPANZE|Singe très malin', 'SALAMANDRE|Amphibien à longue queue', 'CAMELEON|Lézard qui change de couleur', 'ROSSIGNOL|Oiseau qui chante la nuit'],
    food: ['SPAGHETTIS|Pâtes longues et fines', 'CHAMPIGNON|Pousse en forêt après la pluie', 'MADELEINE|Petit gâteau en forme de coquille', 'CLEMENTINE|Petit agrume sucré'],
    home: ['BIBLIOTHEQUE|Meuble ou salle pleine de livres', 'ASPIRATEUR|Aspire la poussière', 'ESCALIER|Monte à l’étage'],
    nature: ['TREMBLEMENT|La terre tremble', 'CASCADE|L’eau tombe de haut'],
    sports: ['NATATION|Sport de la piscine', 'MARATHON|Course très longue'],
    transport: ['HELICOPTERE|Vole avec des pales', 'MONTGOLFIERE|Ballon qui vole à l’air chaud'],
    school: ['DICTIONNAIRE|Explique le sens des mots', 'CALCULATRICE|Fait les calculs pour toi'],
    city: ['SUPERMARCHE|Grand magasin d’alimentation', 'RESTAURANT|On y mange hors de chez soi', 'BOULANGERIE|On y achète le pain'],
  },
  pt: {
    animals: ['GAFANHOTO|Inseto que salta no campo', 'SALAMANDRA|Anfíbio de cauda longa', 'CHIMPANZE|Macaco muito esperto', 'CAMALEAO|Lagarto que muda de cor', 'ROUXINOL|Pássaro que canta à noite'],
    food: ['ESPAGUETE|Massa longa e fina', 'ALMONDEGAS|Bolinhas de carne moída', 'COGUMELOS|Nascem na floresta depois da chuva', 'MELANCIAS|Frutas grandes e verdes por fora'],
    home: ['ESTANTES|Móveis para os livros', 'MICROONDAS|Esquenta a comida num instante'],
    nature: ['FURACAO|Tempestade de ventos muito fortes', 'TERREMOTO|A terra treme', 'ARCOIRIS|Cores no céu depois da chuva', 'RELAMPAGO|Luz da tempestade'],
    sports: ['MARATONA|Corrida muito longa', 'NATACAO|Esporte da piscina'],
    transport: ['HELICOPTERO|Voa com hélices', 'MOTOCICLETA|Duas rodas e motor'],
    school: ['DICIONARIO|Explica o que as palavras significam', 'CALCULADORA|Faz as contas por você', 'APONTADOR|Faz a ponta do lápis'],
    city: ['ARRANHACEU|Prédio altíssimo', 'SUPERMERCADO|Loja grande de comida', 'RESTAURANTE|Onde se come fora de casa'],
  },
};
