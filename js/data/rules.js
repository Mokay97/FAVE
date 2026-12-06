// Regolamento digitale. Riferimento: documento "FAVE – Regole 1.0 e Setup".
// Ogni sezione: id, titolo e contenuto HTML (testo scritto da noi, nessun input esterno).

export const RULES_VERSION = "1.1";

export const RULES = [
  {
    id: "glossario",
    title: "Glossario",
    html: `
<p>Ogni testo di carta usa questi termini sempre con lo stesso significato.</p>
<div class="tbl"><table>
<tr><th>Termine</th><th>Significato</th></tr>
<tr><td>Ogni creatura</td><td>Tutti i Campioni in gioco, compreso chi usa l'effetto, più il Boss o il Guardiano. Le eccezioni sono scritte sulla carta.</td></tr>
<tr><td>Tutti i Campioni</td><td>Tutti i Campioni dei giocatori, compreso chi usa l'effetto.</td></tr>
<tr><td>Campioni avversari</td><td>Tutti i Campioni tranne il proprio.</td></tr>
<tr><td>Danni ad area</td><td>Colpiscono tutte le creature tranne chi attacca.</td></tr>
<tr><td>Danno base</td><td>L'attacco del Campione, con i modificatori permanenti.</td></tr>
<tr><td>Attacco</td><td>L'attacco base. Le abilità non sono attacchi, salvo diversa indicazione.</td></tr>
<tr><td>Fino al prossimo turno</td><td>Fino all'inizio del prossimo turno di chi ha usato l'effetto.</td></tr>
<tr><td>Fino alla fine del turno</td><td>Fino alla fine del turno in corso.</td></tr>
<tr><td>Reazione</td><td>Carta giocabile fuori dal proprio turno, in risposta a un evento.</td></tr>
<tr><td>Arrotondamenti</td><td>Sempre per difetto (50% di 9 = 4).</td></tr>
</table></div>
<p><b>Costi.</b> La fava verde vale 1 Fava, la fava dorata 1 Superfava; un'abilità senza icone è gratuita. Il numero accanto alla fava sulle carte dello Shop è il prezzo d'acquisto: giocare una Magia già in mano è gratis.</p>`,
  },
  {
    id: "preparazione",
    title: "Preparazione",
    html: `
<ul>
<li>Da 2 a 6 giocatori, nessun Master: il Boss lo gestisce il gioco.</li>
<li>Ogni giocatore sceglie un Campione allo stadio Baby Fava e parte con 5 Fave, nessun Equipaggiamento e 1 carta supporto pescata dal mazzo Shop.</li>
<li>L'ordine di turno viene sorteggiato.</li>
<li>Favus entra in gioco come Boss della Fase 1, con attacco 5 e PS in base al numero di giocatori (50 con 4 giocatori: vedi Progressione e premi).</li>
</ul>`,
  },
  {
    id: "fasi",
    title: "Le due fasi",
    html: `
<h4>Fase 1 – Ascesa</h4>
<ul>
<li>I giocatori affrontano Favus, ma possono sempre attaccarsi tra loro.</li>
<li>Dopo il turno di tutti i giocatori, Favus attacca il Campione con più PS attuali (pareggio: uno a caso).</li>
<li>Lancia dello Spirito scatta una volta al 50% dei PS di Favus e una volta al 25%.</li>
<li>Sconfitto Favus, diventa Guardiano il giocatore allo stadio Fava con più Fave (pareggio: 1d6, ripetuto finché serve).</li>
<li>Se nessuno è allo stadio Fava, tutti i Campioni evolvono a Fava e Favus torna con 10 PS.</li>
</ul>
<h4>Fase 2 – Dominio</h4>
<ul>
<li>Il Guardiano evolve allo stadio Fava Guardiana della sua linea, perde tutte le Fave e il suo giocatore lo controlla come sempre.</li>
<li>Il Guardiano gioca per primo in ogni giro e usa le Superfave per le abilità con la fava dorata.</li>
<li>Non riceve Fave a Fine Giro e non può spendere Superfave nello Shop.</li>
</ul>`,
  },
  {
    id: "turno",
    title: "Il turno e la Fine Giro",
    html: `
<ol>
<li><b>Inizio turno.</b> Si risolvono gli effetti di inizio turno (veleno, Emorragia…) e l'eventuale rientro dal KO. Se vai KO qui, il turno finisce.</li>
<li><b>Fase Azioni</b>, in qualsiasi ordine: acquisti, scambi, carte supporto e <b>una sola</b> azione tra attacco base e abilità del Campione, salvo carte che dicono altrimenti.</li>
<li><b>Fine turno.</b> Si risolvono gli effetti di fine turno e scadono quelli temporanei.</li>
</ol>
<h4>Fine Giro</h4>
<ol>
<li>Ogni giocatore ottiene 1 Fava, anche se è KO; il Guardiano ottiene 1 Superfava.</li>
<li>In Fase 1 gioca Favus.</li>
<li>Lo Shop viene reintegrato fino a 3 carte con 2-3 giocatori, 4 con 4, 5 con 5, 6 con 6.</li>
</ol>`,
  },
  {
    id: "shop",
    title: "Shop, mano e Area Magica",
    html: `
<h4>Mazzo Shop</h4>
<ul>
<li>Equipaggiamenti e Magie: 3 copie per carta Comune, 2 per Rara, 1 per Leggendaria (61 carte nel Set Base 1.0).</li>
<li>Lo mescola il server: nessuno conosce l'ordine. Finito il mazzo, si rimescolano gli scarti.</li>
<li>In un turno puoi comprare tutte le carte che ti puoi permettere.</li>
</ul>
<h4>Mano ed Equipaggiamenti</h4>
<ul>
<li>Massimo 5 carte in mano: oltre il limite devi prima scartarne una.</li>
<li>Massimo 2 Equipaggiamenti equipaggiati; nel tuo turno puoi sostituirne uno.</li>
<li>Le Magie si scartano dopo l'uso, salvo diversa indicazione.</li>
</ul>
<h4>Benedizioni e Maledizioni</h4>
<ul>
<li>Due mazzi, uno per tipo, con Minori e Maggiori mescolate insieme.</li>
<li>Si applicano subito e occupano uno dei 5 slot dell'Area Magica. Con l'Area piena, la nuova carta non si applica: così i malus sulla stessa persona hanno un limite e conviene piazzare Benedizioni e Magie con attenzione.</li>
<li>Si rimuovono solo con effetti specifici: non pagando Fave, non volontariamente. Una carta rimossa torna in fondo al suo mazzo.</li>
</ul>
<h4>Scambi e Reazioni</h4>
<ul>
<li>Nel tuo turno puoi proporre scambi di carte in mano, Equipaggiamenti e Fave; l'altro giocatore accetta o rifiuta. Benedizioni e Maledizioni attive non si scambiano.</li>
<li>Quando puoi reagire a un evento, il gioco ti apre una finestra di Reazione. La finestra compare solo a chi ha una Reazione giocabile.</li>
</ul>`,
  },
  {
    id: "veleno",
    title: "Veleno",
    html: `
<p>Ogni creatura può portare fino a 2 veleni; un terzo fallisce. Ogni veleno ricorda chi l'ha applicato, il suo valore (parte da 1) e se è grave.</p>
<ol>
<li>A inizio turno ogni veleno infligge il suo valore come danno. Poi si tira 1d6 per ogni veleno: ogni pari ne rimuove uno, partendo dal più vecchio.</li>
<li>Ogni veleno grave riduce di 1 i danni inflitti da chi lo porta (massimo −2).</li>
<li>Il veleno funziona su tutte le creature, Boss e Guardiano compresi.</li>
<li>Il valore resta sul bersaglio anche se la fonte evolve: i veleni di Gretolimp restano della sua linea quando diventa Demodena.</li>
<li>Se il KO arriva dal veleno, il colpo finale va a chi l'ha applicato.</li>
</ol>
<p>Getta fiele su un bersaglio che ha già un veleno della stessa linea infligge subito il suo valore e lo aumenta di 1, senza aggiungere un nuovo veleno. Velenrabbia conta le creature curate, non i veleni. Doppia dose vale solo per i veleni della linea di Satana.</p>`,
  },
  {
    id: "ko",
    title: "KO ed evoluzione",
    html: `
<h4>KO</h4>
<ul>
<li>A 0 PS il Campione va KO. Chi dà il colpo finale a un altro giocatore ottiene 1 Fava (non vale per il Guardiano).</li>
<li>Rientra all'inizio del suo primo turno utile con PS al massimo, metà delle Fave, stesso stadio, Equipaggiamenti e Area Magica.</li>
<li>Al rientro scarta 1d6 carte a sua scelta, al massimo metà della mano.</li>
</ul>
<h4>Evoluzione</h4>
<ul>
<li>Ogni Campione ha condizioni evolutive segrete. Quando si verificano evolve subito, con PS al massimo.</li>
<li>Linee: Apetta → Apetta regina → Ape Regina · Gretolimp → Demodena → Satana · Sferdino → Ferjoke → Giullare Grasso · Semino → Gemma → Fiore.</li>
</ul>
<h4>Evoluzione di riserva (fino allo stadio Fava)</h4>
<ol>
<li>Al terzo KO: il terzo rientro avviene allo stadio Fava.</li>
<li>Favus sconfitto senza nessuno allo stadio Fava: tutti evolvono e Favus torna con 10 PS.</li>
<li>Alla fine dell'ottavo giro completo, per chi non ha ancora evoluto.</li>
</ol>`,
  },
  {
    id: "vittoria",
    title: "Guardiano e vittoria",
    html: `
<h4>Guardiano sconfitto in Fase 2</h4>
<ul>
<li>Il suo Campione torna allo stadio Fava.</li>
<li>Metà delle sue Superfave (per difetto) diventa Fave, 1 Superfava = 2 Fave, ripartite in parti uguali tra gli altri giocatori. L'altra metà resta a lui.</li>
<li>Si assegna un nuovo Guardiano con le regole della Fase 1.</li>
<li>Una Superfava rubata diventa 2 Fave.</li>
</ul>
<h4>Vittoria</h4>
<ul>
<li>Vince il Guardiano che arriva a 5 Superfave (4 con 2-3 giocatori). La Superfava della vittoria arriva a Fine Giro, prima dell'inizio del suo turno.</li>
<li>Il vincitore ottiene uno Spirito Favoloso.</li>
</ul>`,
  },
  {
    id: "progressione",
    title: "Progressione e premi",
    html: `
<h4>Collezione</h4>
<ul>
<li>Al primo accesso scegli il tuo Campione di partenza e ricevi la sua linea completa.</li>
<li>Puoi usare in partita solo i Campioni di cui possiedi la linea completa (Baby, Fava, Guardiana).</li>
<li>Le altre linee si sbloccano con le buste: 3 Campioni a busta, 20% di probabilità di Rara per carta.</li>
<li>Ogni doppione diventa Frammenti (1 per una Comune, 2 per una Rara). Con 3 Frammenti costruisci una Comune che ti manca, con 6 una Rara.</li>
</ul>
<h4>Spiriti Favolosi</h4>
<ul>
<li>1 a ogni giocatore per ogni partita portata a termine, +1 al vincitore.</li>
<li>+1 per ciascuna impresa, una sola volta: prima evoluzione, primo colpo finale su Favus, prima volta Guardiano.</li>
</ul>
<h4>Premi in partita</h4>
<div class="tbl"><table>
<tr><th>Azione</th><th>Fave</th></tr>
<tr><td>Ogni 10 danni inflitti a Favus</td><td>1</td></tr>
<tr><td>Colpo finale su Favus</td><td>2</td></tr>
<tr><td>Ogni 15 danni inflitti ad altri giocatori</td><td>1</td></tr>
<tr><td>Colpo finale su un altro giocatore</td><td>1</td></tr>
</table></div>
<p>I danni si sommano per tutta la partita e il resto non si perde. Contano anche i danni da veleno e quelli intercettati da Gemma, attribuiti a chi li ha inflitti. Il Guardiano non riceve Fave.</p>
<h4>Adattamento al numero di giocatori</h4>
<div class="tbl"><table>
<tr><th>Giocatori</th><th>PS di Favus</th><th>Superfave per vincere</th><th>Carte nello Shop</th></tr>
<tr><td>2</td><td>30</td><td>4</td><td>3</td></tr>
<tr><td>3</td><td>40</td><td>4</td><td>3</td></tr>
<tr><td>4</td><td>50</td><td>5</td><td>4</td></tr>
<tr><td>5</td><td>60</td><td>5</td><td>5</td></tr>
<tr><td>6</td><td>70</td><td>5</td><td>6</td></tr>
</table></div>
<p class="mu">Premi in partita, Spiriti automatici e adattamento entrano in funzione con il tavolo di gioco (0.5.0). Fino ad allora gli Spiriti li assegna l'amministratore.</p>`,
  },
];
