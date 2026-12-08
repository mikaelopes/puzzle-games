// Words the word games must handle with care. Two levels:
//   OFFENSIVE: profanity, slurs and explicit sexual terms. Never an answer, and typing one earns nothing.
//   SENSITIVE: serious illness, violence, death, drugs, hate, sexuality and other heavy topics. Never an answer (a puzzle
//              should not make anyone find "AIDS" or "ESTUPRO"), but a valid word the player types is still recognised.
// Based on the "negativas" list of github.com/fserb/pt-br (MIT), sorted into the two levels and extended by hand.
// Words are compared without accents; STEMS also catch inflections (plural, feminine, diminutive, verb forms).
(() => {
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const list = s => s.trim().split(/\s+/).map(norm);
  const OFFENSIVE = new Set(list(`
    anal anus arrombada arrombadas arrombado babaca bacurinha baitola bellend bestialidade bichona bilau biscate bixa
    boceta boiola bollok boquete boqueteira boqueteiro boquetes bosta brecheca broxa bucefula buceta bucetao bucetas
    bucetinha bumbum bunda cabrao cacetada cacete cachuleta cagalhao cagando cagao cagar carai caraio caralha caralho
    caralhudo cequelada cequelado chavasca checheca chereca chimbica chochota chupador chupadora chupeta chupetinha
    clitoris coito colhoes corno cretino cu cuzao cuzinho cuzinhos dildo dildos ejacula ejaculacao ejaculado ejacular
    encoxada encoxar enrabadas escroto esporra fdp felacao foda fode foder fodeu fodido fornicada fudendo fuder fudido
    furustreca gostozudas gozada gozadas gozar grelho greludas imbecil lesbofetiche masturbacao masturbar megasex merda
    merdao merdas merdinha meretriz metendo mijada mijando mijar mongoloide niggers otario pausudas pechereca peidao
    peidar peido peidorreiro peituda peitudas periquita piranhuda piriguetes piroca pirocao pirocas pirocudo pitbitoca
    pitchbicha pitchbitoca pithbicha pithbitoca pitibicha pitrica pixota porno pornografia porra prencheca prexeca
    priquita priquito punheta punheteiro pussy puta putada putaria putas putinha puto queca quenga rabuda rabudas
    rameira retardado sacana safada safadas safado safados sapata sapatona semen sequelada sexboys sexgatas shite
    sirica siririca skank smegma spac suruba surubas tarada tarado tchaca tcheca tchonga tesuda tesudas tesudo tetas
    tetinha tezao tezuda tezudo tobinha topsexy travecas traveco travecos trepada trepadas trepar vadia vadias
    vagabunda veadagem viadinho viado xabasca xana xaninha xavasca xebreca xereca xexeca xibio xochota xoroca xota
    xotinha xoxota xoxotas xoxotinha xulipa xumbrega xupaxota xupeta xupetinha xxx`));
  const SENSITIVE = new Set(list(`
    aids hiv sifilis gonorreia herpes lepra leproso leprosa cancer cancro tumor tumores leucemia metastase ebola covid
    aborto abortar abortos suicidio suicida suicidar homicidio homicida assassinato assassino assassina assassinar
    estupro estuprador estuprar tortura torturar massacre genocidio holocausto terrorismo terrorista atentado chacina
    sequestro sequestrador pedofilia pedofilo abuso abusador abusar cadaver cadaveres enforcar esfaquear fuzilar
    cocaina crack heroina maconha droga drogas drogado overdose viciado viciada
    nazi nazista nazismo racista racismo escravo escrava escravos escravas escravidao fascista fascismo
    sexo sexual sexy gay gays lesbica lesbicas bissexual homossexual homosexual transexual transsexual travesti
    prostituta prostituicao camisinha viagra vibrador orgasmo orgasmos erecao penis vagina vulva testiculo testiculos
    peitos seios mamilo pinto pintinho pica rola pau piranha bicha bichas veado sapatao trouxa idiota idiotas burra
    otaria vagabundo vadiagem desgracada desgracado maldito maldita bastardo bastarda ariano tarado
    inferno satanas diabo demonio`));
  const OFF_STEMS = list('bucet caralh foder fodid fodend punhet putari piroc xoxot xerec masturb pornog viad boiol');
  const SENS_STEMS = list('estupr suicid pedofil nazis escravi assassin homicid genocid');
  const has = (stems, w) => stems.some(s => w.startsWith(s));
  // ordinary words that start like an offensive stem
  const STEM_OK = list('viadut');
  const offensive = w => { w = norm(w); return OFFENSIVE.has(w) || (has(OFF_STEMS, w) && !has(STEM_OK, w)); };
  // anything that must not be an answer
  const blocked = w => { w = norm(w); return offensive(w) || SENSITIVE.has(w) || has(SENS_STEMS, w); };

  // ---------- nicknames (js/ranking.js) ----------
  // A public name gets a stricter check than a word in a game, and one that sees through disguises: letters swapped
  // for digits or symbols (put4, c@ralho), repeated letters (puuuta), separators (p.u.t.a) and words run together
  // (filhodaputa). Neutral words about identity or health are not blocked; insults, slurs and names that pass for
  // the game's staff are.
  // insults, slurs and hate, as whole words
  const NICK_WORDS = new Set(list(`
    idiota idiotas imbecil burro burra otario otaria vagabundo vagabunda desgracado desgracada bastardo bastarda trouxa
    retardado retardada mongol mongoloide aleijado debil favelado veado bicha bichinha sapatao traveco crioulo macaco
    macaca nazi nazista nazismo hitler terrorista estuprador pedofilo racista fdp pqp vsf tnc vtnc krl crl
    fuck fucker shit bitch cunt whore slut rape rapist nigger nigga faggot fag retard`));
  // stems strong enough to find inside a longer name, with the ordinary words that happen to contain them
  const NICK_STEMS = {
    puta: ['computa', 'deputa', 'reputa', 'disputa', 'imputa', 'amputa', 'putativ'], caralh: [], bucet: [], porra: [], merda: [],
    foder: [], fodid: [], fodend: [], foda: [], cacete: ['cacetete'], viad: ['enviad', 'desviad', 'aviad', 'viadut'], boiol: [],
    piroc: [], xoxot: [], xerec: [], punhet: [], arrombad: [], cuzao: [], cuzinh: [], escrot: [], babaca: ['babacar'], corno: ['cornoal'],
    estupr: [], pedofil: [], nazis: [], hitler: [], retardad: [], mongoloid: [], traveco: [], sapatao: [], vagabund: [],
    desgracad: [], fuck: [], bitch: [], nigg: [], fagg: [], cunt: [], whore: [], rapist: ['therapist']
  };
  // names that would pass for the game or its staff
  const RESERVED = new Set(list('admin adm administrador administradora moderador moderadora mod mods suporte oficial sistema staff root dev desenvolvedor anthropic claude'));
  const RESERVED_IN = ['admin', 'moderador', 'suporte', 'anthropic', 'cadernodelogica', 'oficial'];
  const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
  // repeated letters squeezed to one (puuuta -> puta) and to two (porrrra -> porra)
  const squeeze = t => t.replace(/(.)\1+/g, '$1'), squeeze2 = t => t.replace(/(.)\1{2,}/g, '$1$1');
  // the ways a name can be read: as written, with digits as letters, with k for c, and with repeated letters squeezed
  function readings(name) {
    const base = norm(name.normalize('NFKC'));
    const out = new Set();
    for (const v of [base, base.replace(/[0-9@$!]/g, c => LEET[c] || c)]) for (const w of [v, v.replace(/k/g, 'c').replace(/y/g, 'i')]) { out.add(w); out.add(squeeze(w)); out.add(squeeze2(w)); }
    return [...out];
  }
  function nickBlocked(name) {
    for (const r of readings(name)) {
      const words = r.split(/[^a-z0-9]+/).filter(Boolean), joined = words.join('');
      for (const w of words) {
        if (offensive(w) || NICK_WORDS.has(w) || NICK_WORDS.has(squeeze(w))) return 'offensive';
        if (RESERVED.has(w)) return 'reserved';
      }
      if (NICK_WORDS.has(joined) || offensive(joined)) return 'offensive';
      for (const [stem, ok] of Object.entries(NICK_STEMS)) {
        let t = joined; for (const o of ok) t = t.split(o).join('#');
        if (t.includes(stem)) return 'offensive';
      }
      if (RESERVED_IN.some(x => joined.includes(x))) return 'reserved';
    }
    return '';
  }
  CDL.words = { offensive, blocked, norm, nickBlocked, _nick: { NICK_STEMS, RESERVED } };
})();
