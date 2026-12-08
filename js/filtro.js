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
  const offensive = w => { w = norm(w); return OFFENSIVE.has(w) || has(OFF_STEMS, w); };
  // anything that must not be an answer
  const blocked = w => { w = norm(w); return offensive(w) || SENSITIVE.has(w) || has(SENS_STEMS, w); };
  CDL.words = { offensive, blocked, norm };
})();
