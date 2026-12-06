import type { Lang } from '../core/types';
import { en } from './words-more/en';
import { es } from './words-more/es';
import { fr } from './words-more/fr';
import { LONG } from './words-more/long';
import { pt } from './words-more/pt';
import type { MoreWords } from './words-more/types';

const MORE: Record<Lang, MoreWords> = { en, es, fr, pt };

/**
 * Word lists used by the word games (hangman, mini crossword, guess the word…), plus the longer lists in words-more/.
 * Each entry is `WORD|clue`. Words may contain accents: games normalize them
 * with `normalizeWord`, so players only type plain letters (plus Ñ in Spanish).
 */
export type WordCategory = 'animals' | 'food' | 'countries' | 'home' | 'nature' | 'jobs' | 'body' | 'clothes' | 'sports' | 'transport' | 'school' | 'city';

export interface WordEntry {
  word: string;
  /** Original spelling, with accents. */
  display: string;
  clue: string;
  category: WordCategory;
}

export const WORD_CATEGORY_NAMES: Record<Lang, Record<WordCategory, string>> = {
  en: { animals: 'Animals', food: 'Food', countries: 'Countries', home: 'At home', nature: 'Nature', jobs: 'Jobs', body: 'The body', clothes: 'Clothes', sports: 'Sports', transport: 'Transport', school: 'School', city: 'In the city' },
  es: { animals: 'Animales', food: 'Comida', countries: 'Países', home: 'En casa', nature: 'Naturaleza', jobs: 'Oficios', body: 'El cuerpo', clothes: 'Ropa', sports: 'Deportes', transport: 'Transporte', school: 'Escuela', city: 'En la ciudad' },
  fr: { animals: 'Animaux', food: 'Nourriture', countries: 'Pays', home: 'À la maison', nature: 'Nature', jobs: 'Métiers', body: 'Le corps', clothes: 'Vêtements', sports: 'Sports', transport: 'Transports', school: 'École', city: 'En ville' },
  pt: { animals: 'Animais', food: 'Comida', countries: 'Países', home: 'Em casa', nature: 'Natureza', jobs: 'Profissões', body: 'O corpo', clothes: 'Roupas', sports: 'Esportes', transport: 'Transporte', school: 'Escola', city: 'Na cidade' },
};

const RAW: Record<Lang, Partial<Record<WordCategory, string[]>>> = {
  en: {
    animals: ['CAT|Pet that purrs', "DOG|Man's best friend", 'HORSE|Animal you can ride', 'TIGER|Striped big cat', 'LION|King of the jungle', 'ZEBRA|Striped horse of Africa', 'SHARK|Ocean predator with fins', 'EAGLE|Large bird of prey', 'MOUSE|Small rodent that loves cheese', 'RABBIT|Long-eared hopping animal', 'WHALE|Largest sea mammal', 'SNAKE|Legless reptile', 'MONKEY|Banana-loving primate', 'OWL|Night bird that hoots', 'BEAR|Big furry animal that hibernates', 'FROG|Green jumping amphibian', 'DUCK|Bird that quacks', 'CAMEL|Desert animal with humps', 'PENGUIN|Bird that swims but cannot fly', 'GIRAFFE|Animal with a very long neck'],
    food: ['APPLE|Red or green fruit', 'BANANA|Long yellow fruit', 'BREAD|Baked from flour', 'CHEESE|Made from milk', 'RICE|Small white grain', 'PIZZA|Italian dish with toppings', 'LEMON|Sour yellow fruit', 'GRAPE|Fruit used to make wine', 'HONEY|Made by bees', 'EGG|Laid by a hen', 'SOUP|Liquid dish eaten with a spoon', 'ORANGE|Citrus fruit and a color', 'PEAR|Bell-shaped fruit', 'SUGAR|Sweet white crystals', 'BUTTER|Spread made from cream', 'CARROT|Orange root vegetable', 'TOMATO|Red fruit used in salads', 'MELON|Big sweet fruit'],
    countries: ['SPAIN|Country of Madrid', 'FRANCE|Country of Paris', 'ITALY|Boot-shaped country', 'CHINA|Country of the Great Wall', 'JAPAN|Land of the rising sun', 'BRAZIL|Largest country in South America', 'PERU|Country of Machu Picchu', 'CHILE|Long, narrow South American country', 'MEXICO|Land of the Aztecs', 'EGYPT|Land of the pyramids', 'CANADA|Country of the maple leaf', 'KENYA|African country of Nairobi', 'CUBA|Caribbean island of Havana', 'INDIA|Country of the Taj Mahal', 'GREECE|Country of Athens', 'NORWAY|Country of fjords'],
    home: ['CHAIR|You sit on it', 'TABLE|You eat at it', 'DOOR|You open it to come in', 'BED|You sleep in it', 'LAMP|It gives light', 'CLOCK|It tells the time', 'SPOON|Used to eat soup', 'WINDOW|Glass in a wall', 'MIRROR|Shows your reflection', 'PILLOW|Soft thing for your head', 'SOFA|Long comfy seat', 'KEY|Opens a lock', 'CUP|You drink from it', 'PLATE|Dish for food', 'BOOK|You read it', 'OVEN|Used for baking'],
    nature: ['SUN|Star of our solar system', 'MOON|Shines at night', 'RIVER|Flowing water', 'OCEAN|Huge body of salt water', 'TREE|Tall plant with a trunk', 'FLOWER|Colorful part of a plant', 'CLOUD|White thing in the sky', 'RAIN|Water falling from the sky', 'SNOW|Frozen white flakes', 'STAR|Twinkles at night', 'ISLAND|Land surrounded by water', 'FOREST|Many trees together', 'DESERT|Dry sandy place', 'STONE|Small rock', 'WIND|Moving air', 'LAKE|Body of fresh water', 'MOUNTAIN|Very high land'],
    jobs: ['DOCTOR|Treats sick people', 'TEACHER|Works in a school', 'PILOT|Flies a plane', 'CHEF|Cooks in a restaurant', 'NURSE|Cares for patients', 'FARMER|Grows crops', 'BAKER|Makes bread', 'ACTOR|Performs in films', 'SINGER|Makes music with their voice', 'PAINTER|Makes pictures with brushes', 'JUDGE|Decides in court', 'WRITER|Writes books', 'DENTIST|Takes care of teeth', 'SAILOR|Works on a ship', 'MINER|Works underground', 'FIREMAN|Puts out fires'],
  },
  es: {
    animals: ['GATO|Mascota que ronronea', 'PERRO|El mejor amigo del hombre', 'CABALLO|Animal que se monta', 'TIGRE|Felino con rayas', 'LEÓN|Rey de la selva', 'CEBRA|Caballo a rayas de África', 'TIBURÓN|Depredador del océano', 'ÁGUILA|Gran ave rapaz', 'RATÓN|Roedor pequeño', 'CONEJO|Animal de orejas largas que salta', 'BALLENA|El mayor mamífero marino', 'SERPIENTE|Reptil sin patas', 'MONO|Primate al que le gustan los plátanos', 'BÚHO|Ave nocturna', 'OSO|Animal grande que hiberna', 'RANA|Anfibio verde que salta', 'PATO|Ave que hace cuac', 'CAMELLO|Animal del desierto con jorobas', 'PINGÜINO|Ave que nada pero no vuela', 'JIRAFA|Animal de cuello muy largo'],
    food: ['MANZANA|Fruta roja o verde', 'PLÁTANO|Fruta larga y amarilla', 'PAN|Se hornea con harina', 'QUESO|Se hace con leche', 'ARROZ|Grano pequeño y blanco', 'PIZZA|Plato italiano con ingredientes', 'LIMÓN|Fruta amarilla y ácida', 'UVA|Fruta con la que se hace vino', 'MIEL|La fabrican las abejas', 'HUEVO|Lo pone la gallina', 'SOPA|Plato líquido que se come con cuchara', 'NARANJA|Fruta cítrica y un color', 'PERA|Fruta con forma de campana', 'AZÚCAR|Cristales blancos y dulces', 'MANTEQUILLA|Se unta en el pan', 'ZANAHORIA|Hortaliza naranja', 'TOMATE|Fruto rojo de las ensaladas', 'MELÓN|Fruta grande y dulce'],
    countries: ['ESPAÑA|País de Madrid', 'FRANCIA|País de París', 'ITALIA|País con forma de bota', 'CHINA|País de la Gran Muralla', 'JAPÓN|País del sol naciente', 'BRASIL|País más grande de Sudamérica', 'PERÚ|País de Machu Picchu', 'CHILE|País largo y estrecho de Sudamérica', 'MÉXICO|Tierra de los aztecas', 'EGIPTO|Tierra de las pirámides', 'CANADÁ|País de la hoja de arce', 'KENIA|País africano de Nairobi', 'CUBA|Isla caribeña de La Habana', 'INDIA|País del Taj Mahal', 'GRECIA|País de Atenas', 'NORUEGA|País de los fiordos', 'COLOMBIA|País del café y de Bogotá'],
    home: ['SILLA|Te sientas en ella', 'MESA|Comes en ella', 'PUERTA|La abres para entrar', 'CAMA|Duermes en ella', 'LÁMPARA|Da luz', 'RELOJ|Marca la hora', 'CUCHARA|Sirve para tomar sopa', 'VENTANA|Cristal en la pared', 'ESPEJO|Muestra tu reflejo', 'ALMOHADA|Cosa blanda para la cabeza', 'SOFÁ|Asiento largo y cómodo', 'LLAVE|Abre una cerradura', 'TAZA|Bebes de ella', 'PLATO|Recipiente para la comida', 'LIBRO|Lo lees', 'HORNO|Sirve para hornear'],
    nature: ['SOL|Estrella de nuestro sistema solar', 'LUNA|Brilla de noche', 'RÍO|Agua que fluye', 'OCÉANO|Gran masa de agua salada', 'ÁRBOL|Planta alta con tronco', 'FLOR|Parte colorida de una planta', 'NUBE|Cosa blanca en el cielo', 'LLUVIA|Agua que cae del cielo', 'NIEVE|Copos blancos y helados', 'ESTRELLA|Brilla en la noche', 'ISLA|Tierra rodeada de agua', 'BOSQUE|Muchos árboles juntos', 'DESIERTO|Lugar seco y arenoso', 'PIEDRA|Roca pequeña', 'VIENTO|Aire en movimiento', 'LAGO|Masa de agua dulce', 'MONTAÑA|Gran elevación del terreno'],
    jobs: ['MÉDICO|Cura a los enfermos', 'MAESTRO|Trabaja en una escuela', 'PILOTO|Vuela un avión', 'COCINERO|Cocina en un restaurante', 'ENFERMERO|Cuida a los pacientes', 'GRANJERO|Cultiva la tierra', 'PANADERO|Hace pan', 'ACTOR|Actúa en películas', 'CANTANTE|Hace música con su voz', 'PINTOR|Pinta cuadros', 'JUEZ|Decide en un juicio', 'ESCRITOR|Escribe libros', 'DENTISTA|Cuida los dientes', 'MARINERO|Trabaja en un barco', 'MINERO|Trabaja bajo tierra', 'BOMBERO|Apaga incendios'],
  },
  fr: {
    animals: ['CHAT|Animal qui ronronne', "CHIEN|Meilleur ami de l'homme", "CHEVAL|Animal que l'on monte", 'TIGRE|Grand félin rayé', 'LION|Roi de la jungle', "ZÈBRE|Cheval rayé d'Afrique", 'REQUIN|Prédateur des océans', 'AIGLE|Grand oiseau de proie', 'SOURIS|Petit rongeur', 'LAPIN|Animal aux longues oreilles', 'BALEINE|Plus grand mammifère marin', 'SERPENT|Reptile sans pattes', 'SINGE|Primate qui aime les bananes', 'HIBOU|Oiseau de nuit', 'OURS|Gros animal qui hiberne', 'GRENOUILLE|Amphibien vert qui saute', 'CANARD|Oiseau qui fait coin-coin', 'CHAMEAU|Animal du désert à bosses', 'MANCHOT|Oiseau qui nage mais ne vole pas', 'GIRAFE|Animal au très long cou'],
    food: ['POMME|Fruit rouge ou vert', 'BANANE|Long fruit jaune', 'PAIN|Cuit à partir de farine', 'FROMAGE|Fait avec du lait', 'RIZ|Petit grain blanc', 'PIZZA|Plat italien garni', 'CITRON|Fruit jaune et acide', 'RAISIN|Fruit qui donne le vin', 'MIEL|Fabriqué par les abeilles', 'OEUF|Pondu par la poule', 'SOUPE|Plat liquide mangé à la cuillère', 'ORANGE|Agrume et couleur', 'POIRE|Fruit en forme de cloche', 'SUCRE|Cristaux blancs et sucrés', 'BEURRE|Fait avec de la crème', 'CAROTTE|Légume orange', 'TOMATE|Fruit rouge des salades', 'MELON|Gros fruit sucré'],
    countries: ['ESPAGNE|Pays de Madrid', 'FRANCE|Pays de Paris', 'ITALIE|Pays en forme de botte', 'CHINE|Pays de la Grande Muraille', 'JAPON|Pays du soleil levant', "BRÉSIL|Plus grand pays d'Amérique du Sud", 'PÉROU|Pays du Machu Picchu', "CHILI|Pays long et étroit d'Amérique du Sud", 'MEXIQUE|Pays des Aztèques', 'ÉGYPTE|Pays des pyramides', "CANADA|Pays de la feuille d'érable", 'KENYA|Pays africain de Nairobi', 'CUBA|Île des Caraïbes', 'INDE|Pays du Taj Mahal', "GRÈCE|Pays d'Athènes", 'NORVÈGE|Pays des fjords'],
    home: ["CHAISE|On s'assoit dessus", 'TABLE|On mange dessus', "PORTE|On l'ouvre pour entrer", 'LIT|On y dort', 'LAMPE|Elle éclaire', "HORLOGE|Elle donne l'heure", 'CUILLÈRE|Pour manger la soupe', 'FENÊTRE|Vitre dans un mur', 'MIROIR|Montre ton reflet', 'OREILLER|Coussin pour la tête', 'CANAPÉ|Long siège confortable', 'CLÉ|Ouvre une serrure', 'TASSE|On boit dedans', 'ASSIETTE|Plat pour la nourriture', 'LIVRE|On le lit', 'FOUR|Sert à cuire'],
    nature: ['SOLEIL|Étoile de notre système solaire', 'LUNE|Brille la nuit', 'RIVIÈRE|Eau qui coule', "OCÉAN|Immense étendue d'eau salée", 'ARBRE|Grande plante avec un tronc', "FLEUR|Partie colorée d'une plante", 'NUAGE|Chose blanche dans le ciel', 'PLUIE|Eau qui tombe du ciel', 'NEIGE|Flocons blancs et froids', 'ÉTOILE|Brille dans la nuit', "ÎLE|Terre entourée d'eau", "FORÊT|Beaucoup d'arbres ensemble", 'DÉSERT|Lieu sec et sableux', 'PIERRE|Petit rocher', 'VENT|Air en mouvement', "LAC|Étendue d'eau douce", 'MONTAGNE|Grande élévation de terrain'],
    jobs: ['MÉDECIN|Soigne les malades', "PROFESSEUR|Enseigne à l'école", 'PILOTE|Pilote un avion', 'CUISINIER|Cuisine au restaurant', 'INFIRMIER|Aide à soigner les patients', 'FERMIER|Cultive la terre', 'BOULANGER|Fait le pain', 'ACTEUR|Joue dans les films', 'CHANTEUR|Fait de la musique avec sa voix', 'PEINTRE|Peint des tableaux', 'JUGE|Décide au tribunal', 'ÉCRIVAIN|Écrit des livres', 'DENTISTE|Soigne les dents', 'MARIN|Travaille sur un bateau', 'MINEUR|Travaille sous terre', 'POMPIER|Éteint les incendies'],
  },
  pt: {
    animals: ['GATO|Animal que ronrona', 'CACHORRO|Melhor amigo do homem', 'CAVALO|Animal que se monta', 'TIGRE|Felino listrado', 'LEÃO|Rei da selva', 'ZEBRA|Cavalo listrado da África', 'TUBARÃO|Predador do oceano', 'ÁGUIA|Grande ave de rapina', 'RATO|Pequeno roedor', 'COELHO|Animal de orelhas longas que pula', 'BALEIA|Maior mamífero marinho', 'COBRA|Réptil sem patas', 'MACACO|Primata que adora banana', 'CORUJA|Ave noturna', 'URSO|Animal grande que hiberna', 'SAPO|Anfíbio que pula', 'PATO|Ave que faz quá-quá', 'CAMELO|Animal do deserto com corcovas', 'PINGUIM|Ave que nada mas não voa', 'GIRAFA|Animal de pescoço muito longo'],
    food: ['MAÇÃ|Fruta vermelha ou verde', 'BANANA|Fruta longa e amarela', 'PÃO|Feito de farinha', 'QUEIJO|Feito de leite', 'ARROZ|Grão pequeno e branco', 'PIZZA|Prato italiano com cobertura', 'LIMÃO|Fruta azeda', 'UVA|Fruta que vira vinho', 'MEL|Feito pelas abelhas', 'OVO|Posto pela galinha', 'SOPA|Prato líquido comido de colher', 'LARANJA|Fruta cítrica e uma cor', 'PERA|Fruta em forma de sino', 'AÇÚCAR|Cristais brancos e doces', 'MANTEIGA|Feita de creme de leite', 'CENOURA|Legume laranja', 'TOMATE|Fruto vermelho da salada', 'MELÃO|Fruta grande e doce'],
    countries: ['ESPANHA|País de Madri', 'FRANÇA|País de Paris', 'ITÁLIA|País em forma de bota', 'CHINA|País da Grande Muralha', 'JAPÃO|Terra do sol nascente', 'BRASIL|Maior país da América do Sul', 'PERU|País de Machu Picchu', 'CHILE|País longo e estreito da América do Sul', 'MÉXICO|Terra dos astecas', 'EGITO|Terra das pirâmides', 'CANADÁ|País da folha de bordo', 'QUÊNIA|País africano de Nairóbi', 'CUBA|Ilha caribenha de Havana', 'ÍNDIA|País do Taj Mahal', 'GRÉCIA|País de Atenas', 'NORUEGA|País dos fiordes', 'PORTUGAL|País de Lisboa'],
    home: ['CADEIRA|Você se senta nela', 'MESA|Você come nela', 'PORTA|Você a abre para entrar', 'CAMA|Você dorme nela', 'LÂMPADA|Dá luz', 'RELÓGIO|Marca as horas', 'COLHER|Serve para tomar sopa', 'JANELA|Vidro na parede', 'ESPELHO|Mostra seu reflexo', 'TRAVESSEIRO|Coisa macia para a cabeça', 'SOFÁ|Assento comprido', 'CHAVE|Abre uma fechadura', 'XÍCARA|Você bebe nela', 'PRATO|Recipiente para comida', 'LIVRO|Você o lê', 'FORNO|Serve para assar'],
    nature: ['SOL|Estrela do nosso sistema solar', 'LUA|Brilha à noite', 'RIO|Água que corre', 'OCEANO|Grande massa de água salgada', 'ÁRVORE|Planta alta com tronco', 'FLOR|Parte colorida da planta', 'NUVEM|Coisa branca no céu', 'CHUVA|Água que cai do céu', 'NEVE|Flocos brancos e gelados', 'ESTRELA|Brilha à noite', 'ILHA|Terra cercada de água', 'FLORESTA|Muitas árvores juntas', 'DESERTO|Lugar seco e arenoso', 'PEDRA|Rocha pequena', 'VENTO|Ar em movimento', 'LAGO|Massa de água doce', 'MONTANHA|Grande elevação de terra'],
    jobs: ['MÉDICO|Cuida dos doentes', 'PROFESSOR|Trabalha na escola', 'PILOTO|Pilota um avião', 'COZINHEIRO|Cozinha no restaurante', 'ENFERMEIRO|Ajuda a cuidar dos pacientes', 'FAZENDEIRO|Cultiva a terra', 'PADEIRO|Faz pão', 'ATOR|Atua em filmes', 'CANTOR|Faz música com a voz', 'PINTOR|Pinta quadros', 'JUIZ|Decide no tribunal', 'ESCRITOR|Escreve livros', 'DENTISTA|Cuida dos dentes', 'MARINHEIRO|Trabalha num navio', 'MINEIRO|Trabalha embaixo da terra', 'BOMBEIRO|Apaga incêndios'],
  },
};

/** Uppercases and removes accents (Ç becomes C). Spanish keeps Ñ as its own letter. */
export function normalizeWord(word: string, lang: Lang): string {
  const up = word.toUpperCase();
  let out = '';
  for (const ch of up) {
    if (ch === 'Ñ' && lang === 'es') out += 'Ñ';
    else out += ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  return out.replace(/Œ/g, 'OE');
}

const cache: Partial<Record<Lang, WordEntry[]>> = {};

export function getWords(lang: Lang): WordEntry[] {
  if (cache[lang]) return cache[lang]!;
  const list: WordEntry[] = [];
  const seen = new Set<string>();
  for (const source of [RAW[lang], MORE[lang], LONG[lang]]) {
    for (const [category, entries] of Object.entries(source) as [WordCategory, string[]][]) {
      for (const e of entries) {
        const [display, clue] = e.split('|');
        const word = normalizeWord(display, lang);
        // The same word in two categories is kept once.
        if (seen.has(word)) continue;
        seen.add(word);
        list.push({ word, display, clue, category });
      }
    }
  }
  cache[lang] = list;
  return list;
}

/** On-screen keyboard rows for each language. */
export function keyboardRows(lang: Lang): string[] {
  if (lang === 'fr') return ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'];
  if (lang === 'es') return ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'];
  return ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
}
