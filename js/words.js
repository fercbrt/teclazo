'use strict';

// Diccionarios completos por idioma: los rellenan js/dict-es.js y js/dict-en.js, generados con
// tools/build-dict.mjs. Si están, mandan ellos; las listas cortas de abajo (WORD_LISTS y
// HAND_WORDS) sólo se usan de respaldo si falta el archivo de un idioma.
const DICTS = {};

// Listas de palabras por idioma. Se agrupan solas por longitud; las tildes se ignoran al teclear.
const WORD_LISTS = {
  es: `
    sol mar luz pan voz red sal paz rey ley pie ojo uva oro gas eje fin gol mil sur ola ave día mes
    año ajo ala col era ion ira oca oso tez zar bar bus can gen hoy kit mal pez rol tío uno vía zen
    gato casa mesa lobo nube rojo azul vela humo hilo lago lima loro mano miel mono nave nido nota
    once pato peso piel pino polo rata rosa ruta seda sopa taza toro tubo vaso yate zona agua aire
    arco arte bala base beso boca bota café cama cara cero cine codo copa cruz dado dedo duna faro
    foca gota gris hada hoja isla jefe joya kilo kiwi león lupa luna mapa mina moda niño ocho onda
    pala pera pila pipa plan puma rayo risa saco sofá vaca zinc flor fila foto gala gema haba
    hora iglú jaca lava lema lote meta muro nado nube olla orca paso pozo remo rima roca sapo
    tela tren vino yoga yema zumo
    cielo fuego gafas hielo lápiz libro llama llave nieve reloj robot selva tigre tinta trigo verde
    viaje barco perro huevo plaza queso ratón mundo noche tarde campo radar señal láser misil plata
    cobre metal cable datos virus píxel disco clave móvil rueda silla torre brazo fruta limón melón
    piano radio broma globo gorra jaula letra lince magia mango nariz nieto oveja panda perla poeta
    rampa sello suelo sueño tarta tecla tenis turbo vapor vuelo zorro cueva cobra bruja fresa arena
    órbita cráter eclipse cometa planeta sandía cereza tomate patata tambor violín flauta océano
    volcán jungla laguna bosque puente ciudad espada escudo dragón tesoro piloto motor música
    pájaro camión avión cámara número cohete ventana cuchara naranja plátano lechuga botella
    guitarra desierto montaña glaciar pradera cascada galaxia estrella nebulosa trompeta castillo
    zanahoria araña cabaña piña montaña mañana pequeño compañero pingüino cigüeña
    astronauta satélite telescopio meteorito asteroide supernova constelación gravedad velocidad
    trayectoria propulsor combustible tripulación navegación frecuencia transmisor coordenadas
    horizonte relámpago tormenta huracán terremoto cordillera archipiélago independencia
    responsabilidad conocimiento imaginación pensamiento experiencia oportunidad comunicación
    información programación algoritmo procesador teclado pantalla impresora auriculares micrófono
    videojuego contraseña servidor aplicación desarrollador variable función parámetro compilador
    depuración rendimiento mantenimiento documentación estructura arquitecto ingeniero científico
    matemáticas geografía historia filosofía literatura biología química astronomía cronómetro
    termómetro kilómetro rompecabezas paracaídas sacapuntas parabrisas hipopótamo rinoceronte
    cocodrilo chimpancé mariposa luciérnaga escarabajo saltamontes caracol tiburón ballena delfín
    medusa tortuga serpiente águila halcón canguro jirafa elefante camello dromedario ardilla
    conejo mapache murciélago dinosaurio laboratorio electricidad computadora biblioteca
    universidad temperatura extraordinario invencible desconocido misterioso electrodoméstico
    limpiaparabrisas desafortunadamente internacional revolucionario agradecimiento
    fotosíntesis metamorfosis hemisferio atmósfera estratosfera magnetismo radiactivo
    hidrógeno oxígeno nitrógeno carbono molécula partícula neutrón electrón protón
    antimateria agujero cuántico holograma androide cibernético criptografía cortafuegos
    explorador aventurero guerrero caballero hechicero pirata vikingo samurái gladiador
    mercenario centinela vigilante guardián defensor invasor enemigo aliado estratega
    comandante capitán almirante teniente sargento soldado escuadrón flota acorazado
    crucero fragata submarino portaaviones helicóptero aeropuerto estación plataforma
    lanzadera cápsula módulo escotilla propulsión aterrizaje despegue lanzamiento
    cuenta regresiva misión objetivo coordenada señuelo radiación escombros fragmento
    chocolate caramelo galleta bizcocho empanada tortilla paella gazpacho croqueta
    albóndiga macarrones espaguetis hamburguesa bocadillo ensalada aguacate berenjena
    calabaza pimiento alcachofa espinaca coliflor champiñón mandarina frambuesa arándano
    melocotón albaricoque ciruela granada pomelo papaya maracuyá
    bicicleta patinete autobús ferrocarril motocicleta furgoneta ambulancia bomberos
    semáforo carretera autopista rotonda túnel viaducto
    alegría tristeza sorpresa valentía paciencia sabiduría amistad libertad justicia
    esperanza silencio aventura leyenda fantasía misterio enigma secreto tesoro destino
    abanico abrigo almohada alfombra armario bañera cajón cortina escalera espejo
    lámpara nevera sartén tenedor cuchillo cazuela microondas lavadora aspiradora
    domingo jueves viernes sábado febrero septiembre noviembre diciembre primavera
    verano otoño invierno amanecer atardecer medianoche madrugada
  `,
  en: `
    sun sea sky war ray arc ion orb fog ice gem jet key map net owl pod red tag van web zip axe bat
    bug cat dog elf fox hat ink jam kit log mud nut oak pen rat rim sap tar urn vow wax yak zen
    star moon ship bomb beam core dust echo fire gate glow hero iron jump kick lava mars mine nova
    quad rock sand tank unit void wave yard zone atom bolt code data disk file grid hack link loop
    node port root byte chip wire bird fish frog lion wolf bear duck crab moth wasp tree leaf rain
    snow wind cake milk rice soup corn plum pear lime kiwi boat road home door book lamp desk sofa
    ring coin gold ruby jade flux halo ogre raft silk tide vine zinc
    comet orbit laser radar storm flame ghost pixel robot alien blade armor pilot space earth venus
    pluto titan atlas quark delta omega sigma gamma alpha cyber shell stack array tuple regex query
    cache debug crash patch merge fetch parse tiger zebra koala panda otter eagle raven shark whale
    snake mouse horse camel llama sheep apple grape lemon mango melon peach olive bread honey sugar
    chair table clock glass knife spoon piano drums flute music dance dream smile laugh brave quiet
    happy sweet cloud river ocean beach coral field grass stone metal steel pulse nexus probe
    galaxy meteor nebula photon quasar pulsar vector cosmic thrust engine shield turret cannon
    launch target signal beacon portal matrix kernel binary socket thread buffer server client
    router module syntax script python jungle desert forest island canyon valley glacier planet
    rocket spider beetle falcon jaguar turtle rabbit donkey monkey parrot banana cherry orange
    potato tomato carrot pepper cookie butter coffee guitar violin trumpet window garden bridge
    castle temple silver bronze copper marble winter summer autumn spring breeze thunder golden
    purple yellow silent frozen hidden plasma proton
    asteroid astronaut satellite telescope supernova spaceship starlight gravity velocity
    trajectory propulsion navigation frequency transmitter coordinates horizon lightning
    hurricane earthquake volcano mountain waterfall rainforest archipelago constellation
    observatory laboratory electricity computer keyboard monitor printer headphones microphone
    videogame password database algorithm processor compiler debugger function variable
    parameter framework interface component repository deployment performance maintenance
    documentation architecture engineering mathematics philosophy literature chemistry astronomy
    biology geography history chronometer thermometer kilometer puzzle parachute hippopotamus
    rhinoceros crocodile chimpanzee butterfly firefly grasshopper dragonfly octopus jellyfish
    penguin kangaroo giraffe elephant dinosaur squirrel raccoon hedgehog flamingo pineapple
    strawberry watermelon blueberry chocolate spaghetti sandwich adventure treasure mystery
    champion invincible extraordinary imagination knowledge experience opportunity communication
    information programming encryption quantum hologram cyberspace mainframe android cyborg
    firewall antimatter blackhole wormhole hyperspace teleporter photosynthesis metamorphosis
    hemisphere atmosphere stratosphere magnetism radioactive hydrogen oxygen nitrogen carbon
    molecule particle neutron electron explorer adventurer warrior knight wizard pirate viking
    samurai gladiator mercenary sentinel guardian defender invader enemy ally strategist
    commander captain admiral lieutenant sergeant soldier squadron fleet battleship cruiser
    frigate submarine helicopter airport station platform shuttle capsule hatch landing takeoff
    countdown mission objective decoy radiation debris fragment caramel biscuit pancake burrito
    omelette hamburger avocado eggplant pumpkin artichoke spinach cauliflower mushroom tangerine
    raspberry apricot pomegranate grapefruit papaya bicycle scooter railway motorcycle ambulance
    firefighter highway roundabout tunnel viaduct happiness sadness surprise courage patience
    wisdom friendship freedom justice hope silence legend fantasy enigma secret destiny
    blanket pillow carpet wardrobe bathtub drawer curtain staircase mirror refrigerator
    microwave vacuum sunday thursday friday saturday february september november december
    sunrise sunset midnight lighthouse skyscraper interstellar unbelievable revolutionary
    international misunderstanding responsibility acknowledgement
  `,
};

// Palabras extra para el modo a una mano: en las listas generales hay pocas que se escriban
// sólo con una mano. Se suman a las generales y todas pasan por el filtro de typableWith(),
// así que aquí no hace falta ser exhaustivo ni infalible.
const HAND_WORDS = {
  es: {
    left: `
      sed red ser ver dar gas bar vez tez tres ave aves arca cara casa cera vaca gasa gata rata bata
      beca café cesta fase taza raza seda sede sabe saber tarde verde deber creer grasa fresa tarta
      zeta caza brasa barca garza zarza carta cartas restar debate debates cebra cabra besar cazar
      cesar secar sacar tragar grave grava agave trece fresca frescas acceder cadete revés trasera
      cabecera cetácea cetáceas excavar excavadas extraer exacta exactas agreste desecar estresada
      vegetar tercera fragata fragatas catarata cataratas abstracta abstractas grabadas vértebra
      vértebras desgravar atraer atravesada atravesaba desgarrar desgarradas desertar verdadera
      verdaderas reservada reservadas descarada descaradas desfasadas cascada cascadas escaseaba
      desacertada desacertadas sexta extras terraza terrazas barrera barreras carrera carreras
      carretera carreteras garrafa garrafas desastre desastres abrazada abrazadera abrazaderas
      desgastada desgastadas degradar degradadas descargar descargada descargadas recargar
      recargadas cabeza cabezas verdad retrasada retrasadas acertar destrezas escasez decretar
      acaecer atestar arrastre arrastrada estrategas trazada regatear desatascar retratar adversa
      atracadas desbaratar desbaratadas abracadabra desagregadas reverberar cebada afectada
      afectadas estafa estafas desfase gafas brazada brazadas certeza certezas fracasada
      fracasadas fracasar arrasar exagerada exageradas exagerar
    `,
    right: `
      mil uno ojo hoy muy mío lío pío hui ñu hilo hijo lino pino polo pomo mono moño mimo lomo niño
      ñoño puño humo lujo nulo kilo olmo hipo hoyo limo mulo pony yoyó moho mojo pujo poni poyo
      mijo yuyo pollo plomo pulpo himno julio junio limón piñón nimio opino nylon piojo ohmio kilim
      unión mohín muñón molino mínimo minino kimono pupilo hollín pulmón millón ojillo lupino
      pólipo lúpulo pompón opinión polonio pollino ilumino monomio hilillo homónimo hipónimo
      pimpollo piojillo lupulino monopolio molinillo polinomio
    `,
  },
  en: {
    left: `
      sea tea bee bed bad cab car cat ear fat few gas rat sat tax vat war wax web age art ace add
      ate awe bag bat beg bet dew eat era fad far fed gag raw red sad saw sew tab tag tar vet wad
      wet zed star crab cave bear beat tree wave drag fast gate rest west east face fade fear feed
      free grab gaze sage save seat vase wage ward wear zest cast base deaf draw drew edge ease fact
      feat gear raft read rear stab stew tear text verb vest wade weed rave brat brag crew bread
      water sweet taxes great grace brave beard badge crest craft crate draft dress extra feast
      grass grate graze react reset scare stage stare steer swear sweat trace trade tread treat
      verse waste zebra cedar eager egret erase facet carve barge beast beret decaf dwarf secret
      desert garage street starve safest carafe career create decree defeat degree detect
      faster grease reader recess regret scarce waters badger beware bereft breeze cadets crater
      crease debate decade grated redact access accede dessert garbage sweater retreat extract
      cabbage fastest tattered greatest database desserts extracted carefree reserves streetcar
      vertebrae vertebrate afterwards wastewater cataracts aftercare stargazer stargazers
      scattered retracted abstracted streetwear watercraft watercrafts stagecraft desecrated
      exceeded vegetate stewardess stewardesses desegregate reverberate aftereffect aftereffects
      watercress sweetbread exaggerate exaggerated exacerbate exacerbated abracadabra reverberates
    `,
    right: `
      mom pop nun you yup hop mop oil ohm yum him hip hum ink inn ion joy lip nil pin pun pup kin
      moon noon pool loop polo hook look only pony holy honk junk hunk monk punk pink link oink
      yolk hump lump jump pulp plum limo lion loin upon hymn join hill mill pill kiln lily loom
      mink noun null plop poll puny yoyo milk mono hull hoop oily jolly onion union pupil polio
      nylon phony hippo lumpy jumpy hilly milky loony lupin poppy puppy pinky plonk plump unpin
      hokum opium unholy kimono poplin hominy unhook uplink unlink phylum pinyin minion pinion
      pompom kilohm pillion pumpkin million minimum homonym opinion limpkin mullion hyponym
      lollipop monopoly nonunion polonium homonymy polyphony homophony
    `,
  },
};

class WordBank {
  // text: palabras separadas por espacios; se normalizan, se filtran y se quitan repetidas.
  // groups: palabras ya limpias y agrupadas por longitud ({ 3: 'aba abe …' }), como el
  //   diccionario, que es enorme: cada grupo se trocea sólo la primera vez que hace falta.
  // filter: descarta palabras (recibe la versión sin tildes). letters: letras para el plasma.
  constructor(text, { groups = null, filter = null, letters = 'abcdefghijlmnoprstuvz' } = {}) {
    this.byLen = []; // longitud → array de palabras, o string aún sin trocear
    this.counts = [];
    const seen = new Set();
    for (const raw of text.trim().split(/\s+/)) {
      const word = raw.normalize('NFC');
      const norm = normWord(word);
      if (!/^[a-z]+$/.test(norm) || seen.has(norm) || (filter && !filter(norm))) continue;
      seen.add(norm);
      (this.byLen[norm.length] ||= []).push(word);
    }
    for (const [len, list] of this.byLen.entries()) if (list) this.counts[len] = list.length;
    if (groups) {
      for (const [len, str] of Object.entries(groups)) {
        const words = this.byLen[len];
        this.byLen[len] = words ? words.concat(str.split(' ')) : str;
        this.counts[len] = (words ? words.length : 0) + str.split(' ').length;
      }
    }
    this.lengths = this.counts.map((n, len) => (n ? len : 0)).filter(Boolean);
    this.letters = [...letters];
    // Últimas palabras que han salido, para no repetirlas enseguida (importa en los bancos
    // pequeños, como el de la mano derecha, donde alguna longitud tiene una sola palabra)
    this.recent = [];
    this.memory = Math.min(40, Math.floor(this.counts.reduce((a, b) => a + (b || 0), 0) / 4));
  }

  remember(norm) {
    const i = this.recent.indexOf(norm);
    if (i >= 0) this.recent.splice(i, 1);
    this.recent.push(norm);
    if (this.recent.length > this.memory) this.recent.shift();
  }

  bucket(len) {
    const b = this.byLen[len];
    return typeof b === 'string' ? (this.byLen[len] = b.split(' ')) : b;
  }

  // Longitudes entre min y max. Si ahí hay pocas palabras (pasa en el modo a una mano, sobre
  // todo con la derecha, que no tiene ni la A ni la E), se abre el rango hasta tener variedad.
  lengthsFor(min, max) {
    const top = this.lengths[this.lengths.length - 1];
    const count = () => this.lengths.reduce((n, l) => (l >= min && l <= max ? n + this.counts[l] : n), 0);
    while (count() < 12 && (min > 1 || max < top)) {
      min = Math.max(1, min - 1);
      max = Math.min(top, max + 1);
    }
    return this.lengths.filter(l => l >= min && l <= max);
  }

  // Palabra de entre min y max letras que no empiece por una letra ya en pantalla,
  // para que el primer tecleo apunte siempre a un único enemigo.
  pick(min, max, avoidFirst, avoidWords) {
    const lens = this.lengthsFor(min, max);
    // Si no aparece una ideal, la mejor de las vistas: primero que no repita letra inicial,
    // luego que no haya salido hace poco y, si todas han salido, la que salió hace más tiempo.
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < 80; i++) {
      const word = pick(this.bucket(pick(lens)));
      const norm = normWord(word);
      if (avoidWords.has(norm)) continue;
      const age = this.recent.indexOf(norm); // -1: no ha salido hace poco; 0: la más antigua
      const freeLetter = !avoidFirst.has(norm[0]);
      if (age < 0 && freeLetter) {
        best = word;
        break;
      }
      const score = (freeLetter ? 1000 : 0) + (age < 0 ? 500 : -age);
      if (score > bestScore) {
        bestScore = score;
        best = word;
      }
    }
    best ||= pick(this.bucket(pick(lens)));
    this.remember(normWord(best));
    return best;
  }

  pickLetter(avoidFirst) {
    const free = this.letters.filter(c => !avoidFirst.has(c));
    return pick(free.length ? free : this.letters);
  }
}
