// Grim Dawn Survivor — game data (v0.3). Nombres oficiales en español de Text_ES.arc.
// World units: sprite pixels (40 px = 1 m in Grim Dawn).
window.GD = {
  RUN_TIME: 300,          // seconds until the boss appears / victory goal
  BOSS_AT: 270,

  ENEMIES: {
    zombie:    { name:'Caminante Muerto',        hp:32,  spd:58,  dmg:8,  xp:1, r:20, mass:1.0, from:0 },
    bonerat:   { name:'Rechinador Lomóseo', hp:16,  spd:128, dmg:5,  xp:1, r:15, mass:0.6, from:0 },
    skeleton:  { name:'Guerrero Esqueleto',     hp:48,  spd:88,  dmg:10, xp:2, r:18, mass:1.0, from:55 },
    rifthound: { name:'Sabueso Abisal',     hp:80,  spd:150, dmg:13, xp:3, r:24, mass:1.4, from:120 },
  },
  BOSS: { base:'rifthound', name:'Sabueso Abisal ~ Señor de la Grieta', hp:3200, spd:120, dmg:26, xp:60, r:52, scale:2.2, tint:[190,120,255] },

  // active skills (Soldier mastery flavour) — max level 6
  SKILLS: {
    espada: { name:'Ataque de espada', icon:'⚔', color:'#7a6a50', max:6,
      desc:['Golpe automático en arco al enemigo más cercano.','+25% daño','+20% área','+20% velocidad de ataque','+30% daño','Golpea también por detrás'] },
    fuego:  { name:'Golpe de Fuego', icon:'✹', color:'#b4461c', max:6,
      desc:['Tus golpes de espada pueden explotar en fuego (25%).','+10% probabilidad','+35% daño de fuego','+25% radio','+10% probabilidad','Las explosiones queman el suelo'] },
    onda:   { name:'Ola de Fuerza', icon:'≋', color:'#6c7f8c', max:6,
      desc:['Lanza una onda que atraviesa enemigos en línea.','+30% daño','-15% enfriamiento','Onda doble (adelante y atrás)','+30% daño y alcance','Abanico de 3 ondas extra'] },
    barrera:{ name:'Barrera de Cuchillas', icon:'✦', color:'#8c8c9e', max:6,
      desc:['2 espadas espectrales giran a tu alrededor.','+1 espada','+25% daño','+1 espada y +15% radio','+25% daño y velocidad','+2 espadas'] },
    blitz:  { name:'Blitz', icon:'➤', color:'#a08a3c', max:6,
      desc:['Embiste a través de los enemigos sin recibir daño.','+30% daño','-20% enfriamiento','+40% distancia','+30% daño','Doble embestida seguida'] },
    grito:  { name:'Grito de Guerra', icon:'◉', color:'#9a3a2a', max:6,
      desc:['Rugido que daña, empuja y ralentiza alrededor.','+20% radio','+30% daño','-20% enfriamiento','Aturde 1 s','+30% daño y radio'] },
  },
  // passives — max level 5
  PASSIVES: {
    acond:  { name:'Condicionamiento Militar', icon:'♥', color:'#8b1a12', max:5, desc:'+20% vida máxima' },
    menhir: { name:'Voluntad de Menhir',        icon:'⛨', color:'#55606a', max:5, desc:'+7% reducción de daño' },
    veter:  { name:'Veteranía',                 icon:'✚', color:'#8a6a2a', max:5, desc:'+12% daño de todo' },
    mando:  { name:'Mando de Campo',            icon:'⌛', color:'#3d6b4f', max:5, desc:'-8% enfriamiento de habilidades' },
    conde:  { name:'Soldado Condecorado',       icon:'✧', color:'#a8823d', max:5, desc:'+6% probabilidad de crítico' },
    marcha: { name:'Marcha Forzada',            icon:'»', color:'#4f6a8a', max:5, desc:'+8% velocidad de movimiento' },
    rover:  { name:'Instinto de Rover',         icon:'◎', color:'#2f6a6a', max:5, desc:'+35% radio de recolección' },
    sangre: { name:'Sangre de Chthon',          icon:'☩', color:'#6a1f3a', max:5, desc:'+0.8 vida por segundo' },
  },
  // Santuario: mejoras permanentes que se compran con el oro de las partidas
  SHOP: {
    vida:    { name:'Condicionamiento',     icon:'♥', color:'#8b1a12', max:5, base:60,  desc:'+10% vida máxima' },
    fuerza:  { name:'Filo de Cairn',        icon:'⚔', color:'#7a6a50', max:5, base:80,  desc:'+6% daño de todo' },
    piel:    { name:'Piel de Hierro',       icon:'⛨', color:'#55606a', max:5, base:80,  desc:'+4% reducción de daño' },
    paso:    { name:'Paso del Errante',     icon:'»', color:'#4f6a8a', max:5, base:50,  desc:'+5% velocidad de movimiento' },
    iman:    { name:'Mano de Rover',        icon:'◎', color:'#2f6a6a', max:5, base:40,  desc:'+20% radio de recolección' },
    saber:   { name:'Saber de los Antiguos',icon:'✧', color:'#3d4f8a', max:5, base:70,  desc:'+8% experiencia' },
    fortuna: { name:'Fortuna del Mercader', icon:'◈', color:'#a8823d', max:5, base:60,  desc:'+15% oro' },
    sangre:  { name:'Sangre Persistente',   icon:'☩', color:'#6a1f3a', max:5, base:70,  desc:'+0.3 vida por segundo' },
    revivir: { name:'Favor de Dreeg',       icon:'✚', color:'#4a7a3a', max:1, base:1200, desc:'Una vez por partida, revives con 50% de vida' },
  },
};
