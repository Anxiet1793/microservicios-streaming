/** Fixtures propios: no consume APIs, no conecta bases ni modifica cuentas. */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const origin = new URL(process.env.TEST_IMAGES_ORIGIN || "http://localhost:8080");
if (
  !["http:", "https:"].includes(origin.protocol) ||
  origin.username ||
  origin.password ||
  origin.pathname !== "/" ||
  origin.search ||
  origin.hash
) {
  throw new Error("TEST_IMAGES_ORIGIN debe ser un origen HTTP(S), sin ruta ni credenciales.");
}
const output = join(root, "frontend/public/testing/peliculas");
const movies = [
  [
    "ultima-luz-de-nacar",
    "Última luz de Nácar",
    "The Last Light of Nacar",
    2026,
    118,
    [1, 2],
    [1, 2],
    4,
    "Elena Salvatierra",
    ["Lía Corvalán", "Dante Mistral", "Nora Belmar"],
    "Cuando la última estrella de su sistema comienza a apagarse, una cartógrafa recibe una señal de una ciudad que desapareció hace cien años. Para encontrarla deberá decidir qué recuerdos está dispuesta a dejar en la oscuridad.",
    "Algunas luces solo existen cuando las recuerdas.",
    "orbit",
    ["#050f25", "#237e91", "#f5d8a0"],
  ],
  [
    "ciudad-olvido-lluvia",
    "La ciudad que olvidó la lluvia",
    "A City Without Rain",
    2025,
    109,
    [6, 12],
    [1, 2],
    4,
    "Darío Valcárcel",
    ["Alma Rivasol", "Iván Cárdena", "Vera Silván"],
    "En una metrópolis donde no llueve desde hace veinte años, una archivista encuentra fotografías tomadas mañana. Cada imagen anuncia una desaparición y la siguiente muestra la ventana de su propia casa.",
    "Mañana ya dejó una pista.",
    "city",
    ["#0b1029", "#313563", "#ffb14e"],
  ],
  [
    "duermen-las-mareas",
    "Donde duermen las mareas",
    "Where the Tides Sleep",
    2024,
    102,
    [2, 12],
    [1, 10],
    3,
    "Maia Alborada",
    ["Inés Aramayo", "Bruno Altamar", "Celia Rosedal"],
    "Dos hermanos regresan a un puerto imaginario para vender el faro de su infancia. Una libreta escondida entre sus paredes los obliga a reconstruir la historia que su familia decidió olvidar.",
    "Volver también es aprender a quedarse.",
    "lighthouse",
    ["#071e35", "#187d89", "#ffe3ab"],
  ],
  [
    "catorce-minutos-abril",
    "Catorce minutos de abril",
    "Fourteen Minutes in April",
    2026,
    94,
    [3, 8],
    [1, 3],
    3,
    "Valeria Niebla",
    ["Abril Monteverde", "Leo Valduna", "Fabiola Viento"],
    "Una conductora de tranvía y un ilustrador coinciden cada día durante catorce minutos. Cuando la ruta está a punto de desaparecer, organizan una despedida que transforma a todo el barrio.",
    "Hay viajes que no necesitan llegar lejos.",
    "tram",
    ["#482d48", "#db776d", "#ffe09a"],
  ],
  [
    "jardin-de-las-horas",
    "El jardín de las horas",
    "The Garden of Hours",
    2025,
    121,
    [11, 5],
    [1, 2],
    3,
    "Nicolás Brumario",
    ["Mara Lucerna", "Eloy Castañal", "Sira Bellor"],
    "Una aprendiz de relojera descubre un jardín donde florecen los minutos perdidos. Cuando alguien empieza a cosecharlos, deberá atravesar estaciones imposibles para devolverle el tiempo a su pueblo.",
    "Nada crece igual dos veces.",
    "garden",
    ["#082924", "#36765b", "#eaca83"],
  ],
  [
    "nadie-llama-icaro",
    "Nadie llama desde Ícaro",
    "No Calls from Icarus",
    2026,
    116,
    [1, 6],
    [1, 2],
    4,
    "Teo Arrecife",
    ["Iria Castell", "Milo Aranda", "Ada Noval"],
    "La única operadora de una estación orbital recibe una llamada con su propia voz pidiendo que no abra la esclusa. El registro indica que la conversación ocurrió dentro de seis horas.",
    "Si escuchas tu voz, no respondas.",
    "station",
    ["#160e30", "#695195", "#f1a9d2"],
  ],
  [
    "cartografos-del-silencio",
    "Cartógrafos del silencio",
    "Cartographers of Silence",
    2023,
    112,
    [5, 2],
    [1, 10],
    3,
    "Amaru Delviento",
    ["Nina Valceda", "Gael Ventisca", "Elian Ladera"],
    "Una geógrafa y su padre recorren una cordillera ficticia para registrar un idioma que solo se transmite mediante silbidos. El viaje termina convirtiéndose en el mapa de todo lo que nunca se dijeron.",
    "El camino también guarda memoria.",
    "mountains",
    ["#112b38", "#3e7b83", "#edb879"],
  ],
  [
    "domingos-de-valentina",
    "Los domingos de Valentina",
    "Valentina's Sundays",
    2024,
    97,
    [2, 13],
    [1],
    2,
    "Lucía Campoluz",
    ["Violeta Almendra", "Tomás Veranil", "Mica Limonero"],
    "Una niña convierte la lavandería de su abuela en un pequeño cine de barrio. Para salvarla de una venta inesperada, los vecinos tendrán que contar la película más importante de sus propias vidas.",
    "Las mejores historias caben en una ventana.",
    "window",
    ["#503550", "#b77d86", "#f7d993"],
  ],
  [
    "frecuencia-cero",
    "Frecuencia cero",
    "Zero Frequency",
    2025,
    106,
    [15, 2],
    [1, 2],
    4,
    "Renzo Nuvial",
    ["Zoe Arenil", "Ciro Fontemar", "Lara Sonoral"],
    "Una productora musical que dejó de escuchar compone a partir de las vibraciones de una ciudad nocturna. Una radio clandestina empieza a transmitir su obra antes de que esté terminada.",
    "Lo que no se oye también puede cambiarte.",
    "frequency",
    ["#100e2c", "#753a98", "#6ee7e5"],
  ],
  [
    "hotel-luciernagas",
    "El hotel de las luciérnagas",
    "The Firefly Hotel",
    2022,
    103,
    [7, 12],
    [1, 4],
    5,
    "Olivia Umbría",
    ["Selma Vaurel", "Dariel Olmeda", "Eva Penumbra"],
    "Un restaurador llega a un hotel cerrado donde cada habitación conserva la última noche de un huésped. Para salir antes del amanecer, tendrá que averiguar qué recuerdo encendió su propia ventana.",
    "Siempre hay una habitación esperando.",
    "hotel",
    ["#210f20", "#6c3547", "#edc777"],
  ],
  [
    "manual-perder-norte",
    "Manual para perder el norte",
    "How to Lose Your North",
    2026,
    91,
    [3, 5],
    [1, 3],
    3,
    "Mateo Vagar",
    ["Luna Tiravento", "Nico Ramalejo", "Sara Travesía"],
    "Tres desconocidos alquilan por error la misma furgoneta y deciden compartir un viaje sin destino. Un mapa dibujado en una servilleta los conduce a un festival que dejó de existir hace treinta años.",
    "Perderse también cuenta como plan.",
    "road",
    ["#263a48", "#cf7858", "#f8d393"],
  ],
  [
    "aves-de-cristal",
    "Las aves de cristal",
    "The Crystal Birds",
    2025,
    88,
    [9, 11, 13],
    [1, 7],
    2,
    "Cora Estelina",
    ["Mina Azular", "Bastián Cuarzo", "Ema Celeste"],
    "En un archipiélago suspendido sobre las nubes, una joven reparadora descubre un ave de cristal incapaz de cantar. Juntas emprenden un viaje para encontrar la tormenta que guarda su voz.",
    "Hasta lo frágil puede aprender a volar.",
    "birds",
    ["#202452", "#7580b5", "#f7b9d3"],
  ],
  [
    "archivo-de-las-olas",
    "El archivo de las olas",
    "The Archive of Waves",
    2024,
    83,
    [10, 5],
    [1, 10],
    1,
    "Aina Marabierta",
    ["Noa Salcedal", "Ulises Coralino"],
    "Falso documental ambientado en una isla inventada cuyos habitantes conservan sonidos del océano en botellas. Una recolectora busca la grabación de una playa que ya no aparece en los mapas.",
    "Hay lugares que solo sobreviven en un sonido.",
    "waves",
    ["#072a34", "#257d84", "#cde5c8"],
  ],
  [
    "noche-puerto-ambar",
    "Una noche en Puerto Ámbar",
    "A Night in Amber Harbour",
    2023,
    114,
    [8, 14, 2],
    [1, 6],
    4,
    "Simón Aurel",
    ["Amalia Lucent", "Damián Portoluz", "Clara Navea"],
    "En un puerto ficticio de los años treinta, una pianista y un mensajero disponen de una sola noche para entregar una carta que podría impedir la demolición del teatro de la ciudad.",
    "Una carta. Una noche. Otra oportunidad.",
    "harbour",
    ["#251b36", "#815c56", "#f6cb82"],
  ],
  [
    "memoria-del-hielo",
    "La memoria del hielo",
    "The Memory of Ice",
    2026,
    127,
    [1, 5],
    [1, 2],
    4,
    "Abril Ventural",
    ["Ariela Fronda", "Danel Invernal", "Nora Borelia"],
    "Una expedición encuentra un glaciar que reproduce recuerdos de personas que todavía no han nacido. Una científica reconoce a una niña que la llama por un nombre que nunca utilizó.",
    "El futuro dejó huellas antes que nosotros.",
    "ice",
    ["#0a203e", "#4e8fbc", "#b6f0eb"],
  ],
  [
    "despiertan-los-volcanes",
    "Cuando despiertan los volcanes",
    "When Volcanoes Wake",
    2025,
    119,
    [4, 2],
    [1, 2],
    4,
    "Ivo Cenizal",
    ["Vera Caldén", "Sandro Magmar", "Alina Terral"],
    "Una brigadista y un fotógrafo cruzan una ciudad volcánica inventada para evacuar el último observatorio habitado. El desastre expone el secreto que llevaba años separando a sus familias.",
    "Hay promesas que resisten al fuego.",
    "volcano",
    ["#211c2c", "#954536", "#ffc26f"],
  ],
];
const xml = (value) =>
  String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const stars = Array.from(
  { length: 60 },
  (_, i) =>
    `<circle cx="${(i * 137 + 41) % 600}" cy="${(i * 73 + 27) % 630}" r="${i % 3 === 0 ? 1.6 : 0.8}" fill="#fff" opacity="${0.12 + (i % 5) * 0.08}"/>`,
).join("");
const person = (x, y, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="#0a1521"><circle cy="-28" r="9"/><path d="M-10-17Q0-22 10-17L17 22 9 24 8 2 7 48H1L0 19-2 48H-8L-8 2-10 24-17 21Z"/></g>`;
function scene(kind, c) {
  const a = c[2],
    shade = c[0],
    soft = c[1];
  const sun = (x, y, r) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${a}"/><circle cx="${x}" cy="${y}" r="${r + 18}" fill="none" stroke="${a}" opacity=".2"/>`;
  const sea = `<path d="M0 535Q120 506 235 540T600 520V900H0Z" fill="${shade}" opacity=".65"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${(i % 2) * 30} ${550 + i * 18}q90-14 180 0t180 0t210 0" fill="none" stroke="${a}" opacity="${0.22 - i * 0.012}"/>`).join("")}`;
  switch (kind) {
    case "orbit":
      return `${stars}${sun(366, 290, 116)}<circle cx="402" cy="264" r="110" fill="${shade}"/><ellipse cx="359" cy="301" rx="220" ry="39" transform="rotate(-25 359 301)" fill="none" stroke="${a}" stroke-width="3" opacity=".7"/><path d="M0 657 145 546 255 591 393 453 600 580V900H0Z" fill="${shade}"/><path d="m393 453 39 63-48-24-43 31Z" fill="${a}" opacity=".5"/>${person(243, 622, 0.85)}`;
    case "city":
    case "harbour": {
      let blocks = "";
      for (let i = 0; i < 13; i++) {
        let x = i * 51 - 22,
          y = 270 + ((i * 97) % 210);
        blocks += `<rect x="${x}" y="${y}" width="43" height="${650 - y}" fill="${shade}"/>`;
        for (let j = 0; j < 5; j++)
          for (let k = 0; k < 2; k++)
            if ((i + j + k) % 3 !== 0)
              blocks += `<rect x="${x + 9 + k * 17}" y="${y + 17 + j * 26}" width="5" height="11" fill="${a}" opacity="${0.25 + (j % 3) * 0.18}"/>`;
      }
      return `${sun(430, 270, 80)}${blocks}${kind === "harbour" ? sea : `<path d="m215 900 60-300h60l130 300Z" fill="${soft}"/><path d="M300 631 330 900" stroke="${a}" stroke-width="2" stroke-dasharray="18 16" opacity=".6"/>`}${person(303, 586, 0.7)}`;
    }
    case "lighthouse":
      return `${sun(385, 262, 67)}<path d="M0 505Q152 395 285 488L600 470V900H0Z" fill="${shade}" opacity=".55"/>${sea}<path d="m89 539 49-88 117 21 83 88Z" fill="${shade}"/><path d="m158 476 10-169h39l18 169Z" fill="${a}"/><rect x="165" y="291" width="47" height="24" fill="${shade}"/><path d="m159 288 28-28 31 28Z" fill="${shade}"/><path d="M190 301 600 205 600 392Z" fill="${a}" opacity=".13"/><path d="M29 174q15-15 30 0m53 40q13-14 26 0" stroke="${a}" fill="none" opacity=".7"/>`;
    case "tram":
      return `${sun(430, 226, 88)}<path d="M0 420h600v300H0Z" fill="${shade}" opacity=".3"/><path d="M45 642 95 342h354l68 300Z" fill="${a}"/><path d="M95 342q170-85 354 0" fill="${a}"/><rect x="106" y="366" width="329" height="122" rx="10" fill="${shade}"/><path d="M215 366v122m110-122v122" stroke="${a}" stroke-width="10"/><path d="M70 550h421" stroke="${shade}" stroke-width="9"/><circle cx="120" cy="593" r="20" fill="#fff0cd"/><circle cx="451" cy="593" r="20" fill="#fff0cd"/><path d="m224 289 70-60 87 57M185 900l55-255m165 255-55-255" stroke="${shade}" fill="none" stroke-width="4"/>`;
    case "garden":
      return `${sun(355, 269, 124)}<path d="M153 689V381a150 150 0 0 1 300 0v308" stroke="${shade}" stroke-width="43" fill="none"/><path d="M178 690V385a125 125 0 0 1 250 0v305" stroke="${a}" stroke-width="2" fill="none" opacity=".65"/><circle cx="303" cy="352" r="77" fill="none" stroke="${a}" opacity=".7"/><path d="M303 292v60l38 33" fill="none" stroke="${a}" stroke-width="3"/><path d="m270 900 29-270h20l71 270" fill="${a}" opacity=".2"/>${Array.from({ length: 16 }, (_, i) => `<path d="M${(i * 43) % 600} 755q${i % 2 ? 55 : -55}-190 10-270q70 55-4 84q-55-20-6-84" stroke="${a}" stroke-width="2" fill="${soft}" opacity=".65"/>`).join("")}${person(311, 591, 0.7)}`;
    case "station":
      return `${stars}${sun(324, 309, 134)}<circle cx="324" cy="287" r="126" fill="${shade}"/><ellipse cx="324" cy="305" rx="209" ry="58" fill="none" stroke="${a}" stroke-width="8" transform="rotate(-26 324 305)"/><path d="m377 239 41-17 5 30-42 9Z" fill="${a}"/><path d="m0 711 197-85h212l191 85v189H0Z" fill="${shade}"/><path d="M113 692h373" stroke="${a}" opacity=".4"/>${person(305, 655, 1.1)}`;
    case "mountains":
    case "ice":
      return `${sun(406, 252, 89)}<path d="M-40 615 181 278 327 499 425 351 640 650V900H-40Z" fill="${a}" opacity=".26"/><path d="M-70 767 223 325 343 518 434 396 657 776V900H-70Z" fill="${shade}"/><path d="m223 325 65 104-70-28-49 20Z" fill="${a}" opacity=".9"/><path d="m434 396 61 104-71-37-36 17Z" fill="${a}" opacity=".65"/><path d="M221 473q-107 161 50 248t-70 179" stroke="${a}" stroke-width="3" opacity=".6" fill="none"/>${kind === "ice" ? `<path d="m335 557 72-38-31 211-105 58Z" fill="${a}" opacity=".6"/><path d="m407 519 51 94-82 117Z" fill="${soft}"/>` : `${person(251, 650, 0.7)}${person(231, 679, 0.55)}`}`;
    case "window":
      return `<rect x="73" y="153" width="454" height="549" fill="${shade}" opacity=".4"/><path d="M123 652V352a177 177 0 0 1 354 0v300Z" fill="${a}"/><path d="M300 175v477M123 382h354" stroke="${shade}" stroke-width="16"/><path d="M137 391q90 90 143 16v231H137m182-231q69 74 142-16v247H319Z" fill="${soft}" opacity=".6"/><path d="M95 657h410l22 35H73Z" fill="${shade}"/>${person(334, 586, 1.03)}<path d="M174 611h72l-9 47h-53Z" fill="${shade}"/><path d="M209 611q-65-91-3-83q40-93 5 83" stroke="${shade}" stroke-width="4" fill="${soft}"/>`;
    case "frequency":
      return `${stars}<circle cx="325" cy="345" r="178" fill="none" stroke="${a}" stroke-width="2" opacity=".4"/><circle cx="325" cy="345" r="131" fill="none" stroke="${a}" stroke-width="20" opacity=".12"/>${Array.from({ length: 30 }, (_, i) => `<rect x="${40 + i * 18}" y="${420 - (Math.sin(i * 0.65) + 1) * 70}" width="6" height="${45 + (Math.sin(i * 0.65) + 1) * 140}" rx="3" fill="${i % 3 === 0 ? "#f1a4e4" : a}" opacity=".7"/>`).join("")}<path d="m0 686 202-123h204l194 123v214H0Z" fill="${shade}"/>${person(305, 608, 1.03)}`;
    case "hotel":
      return `${sun(430, 251, 81)}<path d="m86 393 211-165 214 165v314H86Z" fill="${shade}"/><path d="m61 404 236-185 240 185" fill="none" stroke="${a}" stroke-width="3" opacity=".5"/>${Array.from({ length: 12 }, (_, i) => `<rect x="${120 + (i % 4) * 96}" y="${424 + Math.floor(i / 4) * 79}" width="41" height="53" fill="${a}" opacity="${i === 6 ? 1 : 0.12 + (i % 3) * 0.14}"/>`).join("")}<path d="M267 707V624a30 30 0 0 1 60 0v83" fill="${a}" opacity=".6"/>${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 77) % 600}" cy="${180 + ((i * 47) % 560)}" r="${(i % 3) + 1}" fill="${a}" opacity=".7"/>`).join("")}`;
    case "road":
      return `${sun(400, 260, 99)}<path d="M0 443 135 374 206 418 410 333 600 424V900H0Z" fill="${a}" opacity=".4"/><path d="M0 554 125 483 313 512 489 437 600 503V900H0Z" fill="${soft}"/><path d="m144 900 158-400 182 400Z" fill="${shade}"/><path d="M303 535 328 900" stroke="${a}" stroke-width="3" stroke-dasharray="20 20"/><g transform="translate(260 539)"><rect width="104" height="68" rx="12" fill="${a}"/><rect x="12" y="9" width="80" height="27" rx="4" fill="${shade}"/><circle cx="19" cy="63" r="11" fill="${shade}"/><circle cx="84" cy="63" r="11" fill="${shade}"/></g>`;
    case "birds":
      return `${sun(399, 270, 106)}${[0, 1, 2].map((i) => `<g transform="translate(${95 + i * 176} ${478 - (i % 2) * 120})"><path d="m-91 0 78-49L83-7 13 68Z" fill="${a}" opacity=".8"/><path d="m-91 0 105 9-1 59Z" fill="${soft}"/><path d="m14 9 69-16-70 75Z" fill="${shade}" opacity=".55"/></g>`).join("")}<g stroke="${a}" stroke-width="2" fill="none"><path d="m80 277 42-46 40 41-40-21Z"/><path d="m242 358 55-60 50 53-50-28Z"/><path d="m407 183 33-39 36 37-36-19Z"/></g><path d="M0 658q90-65 178 0t187 0t235 0v242H0Z" fill="${shade}" opacity=".5"/>`;
    case "waves":
      return `${sun(404, 248, 80)}${sea}<path d="M62 481Q161 302 255 462T600 432Q512 337 445 408T270 399 62 481Z" fill="${a}" opacity=".45"/><path d="M88 481Q174 326 255 462T570 440" fill="none" stroke="${a}" stroke-width="5"/><g transform="translate(304 498) rotate(13)"><rect x="-18" y="-19" width="36" height="20" fill="${a}"/><path d="M-14 0v24l-19 27v91q34 22 68 0V51L14 24V0Z" fill="${a}" opacity=".45"/><path d="M-18 79q18-15 36 0" stroke="${a}" stroke-width="3" fill="none"/></g>`;
    case "volcano":
      return `${sun(402, 249, 92)}<path d="M0 700 236 320 342 332 600 731V900H0Z" fill="${shade}"/><path d="m236 320 47 31 59-19-43 131-22-48-45 102 31-154Z" fill="${a}"/><path d="M278 286q-91-86-25-115 75 39 60-38 101 12 45 104 79-2-14 67" fill="${a}" opacity=".18"/>${Array.from({ length: 27 }, (_, i) => `<circle cx="${139 + ((i * 47) % 300)}" cy="${171 + ((i * 53) % 201)}" r="${(i % 3) + 1}" fill="${a}" opacity=".6"/>`).join("")}<path d="M0 731q160-94 283-2t317-37v208H0Z" fill="${soft}" opacity=".65"/>${person(382, 661, 0.8)}`;
    default:
      throw new Error("Escena desconocida");
  }
}
function lines(title) {
  const result = [];
  let current = "";
  for (const word of title.toUpperCase().split(" ")) {
    if ((current + " " + word).trim().length > 23 && current) {
      result.push(current);
      current = word;
    } else current = (current + " " + word).trim();
  }
  return [...result, current];
}
function picture(movie, index, landscape = false) {
  const title = movie[1],
    kind = movie[12],
    c = movie[13];
  const width = landscape ? 1600 : 600;
  const words = lines(title);
  const first = words.length === 3 ? 716 : 742;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="900" viewBox="0 0 ${width} 900" role="img" aria-labelledby="title desc">
 <title id="title">${xml(title)} — ${landscape ? "fondo" : "póster"} ficticio de testing</title><desc id="desc">Ilustración vectorial original, sin fotografías ni personas reales. Datos de prueba de NÉVARO.</desc>
 <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c[0]}"/><stop offset=".75" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[0]}"/></linearGradient><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="${c[0]}" stop-opacity="0"/><stop offset=".82" stop-color="${c[0]}" stop-opacity=".92"/><stop offset="1" stop-color="${c[0]}"/></linearGradient><linearGradient id="left"><stop stop-color="${c[0]}"/><stop offset="1" stop-color="${c[0]}" stop-opacity="0"/></linearGradient><pattern id="grain" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".45" fill="white" opacity=".1"/></pattern></defs>
 <rect width="100%" height="100%" fill="url(#bg)"/>
 <g${landscape ? ' transform="translate(570 -170) scale(1.5)"' : ""}>${scene(kind, c)}</g>
 <rect width="100%" height="100%" fill="url(#grain)"/>
 ${landscape ? `<rect width="1100" height="900" fill="url(#left)"/><text x="70" y="817" fill="${c[2]}" font-family="Arial,sans-serif" font-size="15" letter-spacing="5">NÉVARO / UNIVERSO FICTICIO ${String(index + 1).padStart(2, "0")}</text>` : `<rect width="600" height="900" fill="url(#fade)"/><g font-family="Arial,Helvetica,sans-serif" fill="#fff4df"><text x="38" y="53" font-size="20" font-weight="700" letter-spacing="5">NÉVARO</text><text x="562" y="51" text-anchor="end" font-size="11" letter-spacing="2">FICCIÓN / ${String(index + 1).padStart(2, "0")}</text><path d="M38 76h524" stroke="#fff4df" opacity=".25"/><text x="40" y="670" font-size="12" letter-spacing="2.5" fill="${c[2]}">${xml(movie[8].toUpperCase())}</text>${words.map((line, i) => `<text x="36" y="${first + i * 46}" font-size="${line.length > 20 ? 35 : 42}" font-weight="700" letter-spacing="-.8">${xml(line)}</text>`).join("")}<path d="M40 841h40" stroke="${c[2]}" stroke-width="2"/><text x="94" y="846" font-size="11" letter-spacing="2">${movie[3]} · ${movie[4]} MIN · DATOS DE PRUEBA</text></g>`}
 </svg>`;
}
await mkdir(join(output, "posters"), { recursive: true });
await mkdir(join(output, "fondos"), { recursive: true });
const items = [];
for (const [i, movie] of movies.entries()) {
  const [
    slug,
    title,
    originalTitle,
    releaseYear,
    durationMinutes,
    genres,
    languages,
    ageRatingId,
    director,
    cast,
    synopsis,
  ] = movie;
  await writeFile(join(output, "posters", slug + ".svg"), picture(movie, i));
  await writeFile(join(output, "fondos", slug + ".svg"), picture(movie, i, true));
  const assetId = `ast_00000000-0000-4000-8000-${String(i + 101).padStart(12, "0")}`;
  items.push({
    importKey: `nevaro:testing:peliculas:v1:${slug}`,
    typeId: 1,
    ficha: {
      title,
      originalTitle,
      synopsis,
      releaseYear,
      durationMinutes,
      genres,
      languages,
      ageRatingId,
      director,
      cast,
      posterUrl: new URL(`/testing/peliculas/posters/${slug}.svg`, origin).href,
      backdropUrl: new URL(`/testing/peliculas/fondos/${slug}.svg`, origin).href,
    },
    playbackReference: { providerId: 1, assetId, manifestKey: `asset:${assetId}` },
  });
}
const payload = JSON.stringify({ items }, null, 2) + "\n";
await writeFile(join(root, "catalog-service/examples/peliculas.testing.json"), payload);
await writeFile(join(output, "peliculas.testing.json"), payload);
const genres = {
  1: "Ciencia ficción",
  2: "Drama",
  3: "Comedia",
  4: "Acción",
  5: "Aventura",
  6: "Suspenso",
  7: "Terror",
  8: "Romance",
  9: "Animación",
  10: "Documental ficticio",
  11: "Fantasía",
  12: "Misterio",
  13: "Familiar",
  14: "Histórico",
  15: "Música",
};
const cards = movies
  .map(
    (m, i) =>
      `<article><img src="posters/${m[0]}.svg" alt="Póster ilustrado de ${xml(m[1])}" width="600" height="900" loading="lazy"/><div class="info"><span class="number">${String(i + 1).padStart(2, "0")} / ${m[3]}</span><h2>${xml(m[1])}</h2><p class="meta">${m[5].map((g) => genres[g]).join(" · ")} · ${m[4]} min</p><p>${xml(m[10])}</p><a href="fondos/${m[0]}.svg">Abrir fondo horizontal ↗</a></div></article>`,
  )
  .join("");
await writeFile(
  join(output, "index.html"),
  `<!doctype html><html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>NÉVARO · Colección ficticia de testing</title><style>*{box-sizing:border-box}body{margin:0;background:#090e16;color:#f5efe5;font:15px/1.65 system-ui,sans-serif}main{max-width:1440px;margin:auto;padding:56px 40px}header{border-bottom:1px solid #ffffff24;padding-bottom:36px;margin-bottom:36px}.eyebrow{font-size:12px;letter-spacing:4px;color:#efc779}h1{font-size:clamp(34px,5vw,66px);line-height:1.08;letter-spacing:-2px;max-width:800px;margin:22px 0}header p{color:#a7b0c0;max-width:760px}a{color:#eac683;text-underline-offset:5px}nav{display:flex;gap:24px;flex-wrap:wrap;margin:24px 0 0}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:30px}article img{display:block;width:100%;height:auto;border-radius:7px;border:1px solid #ffffff1c;box-shadow:0 18px 45px #0006}.info{padding:20px 0}.number{font-size:11px;letter-spacing:3px;color:#d3b37d}h2{font-size:21px;line-height:1.25;margin:10px 0}.meta{font-size:12px;color:#e4c78d}.info p:not(.meta){color:#a7b0c0;font-size:13px}.info a{font-size:12px}footer{border-top:1px solid #ffffff24;margin-top:24px;padding-top:24px;color:#98a5b9;font-size:12px}@media(max-width:1020px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:720px){main{padding:32px 20px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.info p:not(.meta){display:none}}@media(max-width:380px){.grid{grid-template-columns:1fr}}</style></head><body><main><header><span class="eyebrow">NÉVARO / LABORATORIO VISUAL</span><h1>Historias inventadas.<br/>Un catálogo con identidad.</h1><p>16 películas ficticias, 16 pósteres y 16 fondos originales para probar fichas, filtros y composición visual. Esta es una galería de fixtures; no representa registros importados ni ofrece reproducción. Los videos referenciados en el JSON no existen.</p><nav><a href="peliculas.testing.json" download>Descargar JSON</a><a href="mosaico.png">Ver lámina de pósteres</a></nav></header><section class="grid" aria-label="Películas ficticias">${cards}</section><footer>Material gráfico vectorial original generado para este proyecto. Sin fotografías remotas, sin actores reales y sin dependencia de servicios de imágenes. Sin datos personales ni credenciales.</footer></main></body></html>`,
);
console.log(
  JSON.stringify({
    event: "testing_movies_generated",
    movies: items.length,
    posters: 16,
    backdrops: 16,
    origin: origin.origin,
    databaseWrites: 0,
  }),
);
