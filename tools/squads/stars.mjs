// Hand-set values for well-known players. TOUCHLINE ESTIMATES, not taken from any published ratings.
// name | ability now (0-100) | potential | signature attributes (1-20)
// Ability 0 keeps the value from the Premier League pack and only adds the attributes.
export const STARS = `
Thibaut Courtois|89|89|ref18 cmd19 han18
Éder Militão|86|87|pac16 jum17
Dean Huijsen|84|89|pas16 com16
Jude Bellingham|90|92|sta18 off17 str16 wor18
Eduardo Camavinga|84|88|sta17 tac16 dri16
Vinícius Júnior|90|91|pac19 dri19 agi18 fin15 hea7
Federico Valverde|89|89|sta20 pac17 lon18 wor19
Endrick|81|89|fin16 pac17 str16 hea12
Kylian Mbappé|92|92|pac20 fin19 dri18 off18 tac4 wor10 hea11 str14
Rodrygo|85|86|dri17 pac17 tec17
Trent Alexander-Arnold|85|86|cro20 pas19 vis18 set18 tac12
Andriy Lunin|79|81|
Aurélien Tchouaméni|86|88|tac17 pos17 str17
Arda Güler|85|90|tec18 vis18 lon17 set17 pac12
Ibrahima Konaté|85|86|pac16 str18 hea17
Marc Cucurella|85|85|tac17 wor18 sta17 agg16
Álvaro Carreras|82|86|pac16
Bernardo Silva|85|85|tec18 pas18 wor17 agi17 pac11
Brahim Díaz|82|82|dri17 agi18
Antonio Rüdiger|83|83|pac15 agg18 str17
Ferland Mendy|79|79|pac16 tac16
Denzel Dumfries|83|83|pac17 jum17 str16 off15
Yan Diomande|84|90|pac18 dri18
Thiago Pitarch|74|86|
Joan Garcia|87|89|ref18 one17
João Cancelo|82|82|tec17 cro16 dri16
Alejandro Balde|84|87|pac19 dri16
Pau Cubarsí|85|91|pas17 com17 pos16
Gavi|82|86|agg18 wor18 tec17
Fermín López|85|87|fin16 lon17 off17
Pedri|90|91|pas19 tec19 vis19 com18 pac12
Gabriel Jesus|78|78|wor16 dri15 hea13
Lamine Yamal|92|95|dri19 tec19 vis18 pac17 cro17 tac5
Raphinha|88|88|wor18 fin16 pac17 cro17 sta17
Wojciech Szczęsny|79|79|
Karim Adeyemi|81|83|pac19 dri16
Andreas Christensen|79|79|
Rodri|88|88|pas18 dec19 pos18 tac17 pac9
Anthony Gordon|85|86|pac18 wor17 dri16
Gerard Martín|78|80|
Roony Bardghji|78|86|dri16
Dani Olmo|85|85|tec17 fin16 vis17
Frenkie de Jong|86|86|pas18 dri17 com18
Marc Bernal|81|89|pas16 dec16
Jules Koundé|86|86|pac16 tac17 pos17
Eric Garcia|83|84|pas16 pos16
Dominik Livaković|80|80|
Jan Oblak|85|85|ref18 one18 han17
Johnny Cardoso|81|83|
Koke|79|79|pas17 dec18 lea18 pac8
Lee Kang-in|82|83|tec17 dri16 set16
Pablo Barrios|85|88|sta17 pas17
Alexander Sørloth|82|82|str18 hea17 fin16
Álex Baena|84|85|set17 vis17 cro16
Ademola Lookman|84|84|pac18 dri17 fin16
Marcos Llorente|82|82|sta18 pac18
Jonathan David|82|83|fin17 off17 hea13 str13
Dávid Hancko|83|84|tac16 hea16
Marc Pubill|82|86|pac17
Julián Alvarez|89|89|fin18 wor19 off18 sta18 hea13 str14
Giuliano Simeone|82|84|wor19 sta18 pac17
Cristian Romero|86|86|tac18 agg19 hea17
Alejandro Grimaldo|84|84|set18 cro18 lon16
Morten Hjulmand|84|85|tac17 pos17 lea17
Robin Le Normand|82|82|
Luiz Júnior|79|82|
Gerard Moreno|78|78|fin16 tec16 pac10
Georges Mikautadze|81|83|fin16 dri16 hea11
Alberto Moleiro|83|87|dri17 tec17
Renato Veiga|81|84|
Pape Gueye|82|82|str17
Nicolas Pépé|80|80|dri16
Ayoze Pérez|80|80|fin16
Álvaro Valles|80|81|
Antony|83|83|dri16 cro15 lon16
Pablo Fornals|82|82|sta16 vis16
Cucho Hernández|81|81|
Abde Ezzalzouli|82|84|pac17 dri18
Isco|82|82|tec19 vis18 pac7 sta11
Giovanni Lo Celso|80|80|vis16 tec16
Dani Ceballos|80|80|pas17
Unai Simón|84|84|ref17
Dani Vivian|82|83|tac16
Aymeric Laporte|82|82|pas16 com16
Oihan Sancet|82|84|off17 fin15
Iñaki Williams|81|81|pac18 sta18
Nico Williams|86|88|pac19 dri18 agi18
Mikel Jauregizar|81|86|
Álex Remiro|82|82|
Mikel Oyarzabal|85|85|fin17 com18 set17 hea12 str12
Takefusa Kubo|82|84|dri17 agi18 tec17
Carlos Soler|80|80|
Manuel Neuer|80|80|cmd18 kic18 ref15
Dayot Upamecano|86|87|pac16 str17 tac17
Kim Min-jae|83|83|pac15 str17 hea17
Jonathan Tah|85|85|str18 hea17
Joshua Kimmich|88|88|pas19 cro18 vis18 sta18 set17 pac11
Serge Gnabry|82|82|fin15 pac16
Tom Bischof|81|87|pas16
Harry Kane|91|91|fin20 com19 pas17 vis17 lon18 set17 hea17 pac10 sta14
Jamal Musiala|89|92|dri20 agi19 tec19 com17
Nathaniel Brown|82|87|pac17
Luis Díaz|87|87|pac18 dri18 wor18 sta17
Michael Olise|90|92|dri18 tec19 cro18 vis18 set17
Alphonso Davies|85|87|pac20 dri16 sta17
Hiroki Itō|79|80|
Konrad Laimer|84|84|sta19 wor19 tac16
Ismael Saibari|83|86|str16 dri16
Jonas Urbig|80|87|
Lennart Karl|80|91|dri17 tec17
Josip Stanišić|82|84|
Aleksandar Pavlović|86|90|pas18 dec17
Gregor Kobel|85|86|ref18
Waldemar Anton|82|82|
Nico Schlotterbeck|86|87|pas17 tac17
Jobe Bellingham|80|86|
Felix Nmecha|83|85|
Serhou Guirassy|85|85|fin18 hea17 str17
Maximilian Beier|81|84|pac18 hea11
Ethan Nwaneri|79|89|dri17 tec17
Konstantinos Karetsas|79|89|dri17 tec17
Marcel Sabitzer|80|80|
Daniel Svensson|81|84|sta17
Giannis Konstantelias|81|85|dri17
Joey Veerman|82|82|pas18 vis18 lon16
Mark Flekken|80|80|
Miguel Gutiérrez|81|84|
Jarell Quansah|82|86|
Loïc Badé|81|83|
Robert Andrich|80|80|agg17 lon16
Malik Tillman|82|85|
Edmond Tapsoba|83|85|pac16
Patrik Schick|83|83|fin18 hea17 pac12
Moussa Diaby|81|81|pac19
Victor Boniface|78|81|str17
Aleix García|82|82|pas18 lon17
Ibrahim Maza|81|87|dri17
Christian Kofane|77|87|
Willi Orbán|81|81|hea17
Antonio Nusa|82|88|pac18 dri18
Assan Ouédraogo|79|88|
Christoph Baumgartner|82|82|off17
David Raum|83|83|cro18 sta17
Castello Lukeba|83|88|pac17
Christopher Nkunku|82|83|fin16 tec17 hea12 str12
Angelo Stiller|84|87|pas18 dec17
Maximilian Mittelstädt|81|81|
Ermedin Demirović|81|81|
Bilal El Khannouss|82|87|tec17 dri17
Jamie Leweling|82|84|str16
Deniz Undav|84|84|fin18 off17
Jeff Chabot|81|81|
Noah Atubolu|81|86|
Robin Koch|81|81|
Jonathan Burkardt|82|83|fin17
Can Uzun|81|88|fin16 lon16
Ritsu Dōan|81|81|
Mario Götze|78|78|tec17 vis17
Josep Martínez|81|82|
John Stones|81|81|pas17 com17
Piotr Zieliński|82|82|tec17 pas17
Petar Sučić|83|87|
Marcus Thuram|86|87|pac17 str17
Lautaro Martínez|89|89|fin19 off18 com17 agg16
Hakan Çalhanoğlu|85|85|set19 pas18 lon18 pac9
Curtis Jones|82|83|
Henrikh Mkhitaryan|77|77|dec17
Nicolò Barella|87|87|sta19 wor18 pas17
Manuel Akanji|84|84|pac15
Benjamin Pavard|81|81|
Yann Bisseck|83|85|pac16 str17
Federico Dimarco|87|87|cro19 set18 lon17
Pio Esposito|82|88|str17 hea16 fin16
Alessandro Bastoni|88|89|pas18 pos18 tac17
Ange-Yoan Bonny|80|85|
Alex Meret|82|82|
Vanja Milinković-Savić|82|82|kic18
Alessandro Buongiorno|84|85|tac17
Billy Gilmour|80|82|pas17
David Neres|82|82|dri17
Scott McTominay|86|86|off18 hea17 str17 sta17
Kevin De Bruyne|84|84|vis20 pas19 cro19 lon18 pac9 sta11
Amir Rrahmani|83|83|
Rasmus Højlund|83|86|pac17 str16
Matteo Politano|81|81|
Giovanni Di Lorenzo|81|81|sta17
Sam Beukema|82|83|
Stanislav Lobotka|84|84|pas18 dri17 agi17
Frank Anguissa|84|84|str17 sta17
Noa Lang|80|81|
Bremer|86|87|tac18 str18 pac16
Federico Gatti|81|82|
Manuel Locatelli|83|83|pas17
Francisco Conceição|83|86|dri18 agi18 pac17
Teun Koopmeiners|80|81|
Randal Kolo Muani|81|82|pac17
Kenan Yıldız|87|92|dri18 tec18 lon17
Pierre Kalulu|83|84|pac17
Khéphren Thuram|84|86|str17 sta17
Andrea Cambiaso|83|84|tec16
Weston McKennie|83|83|sta18 hea16
Guglielmo Vicario|83|83|ref18
Nick Woltemade|83|88|tec16 fin16 pac11
Nico González|80|80|
Jhon Lucumí|82|82|
Mike Maignan|87|87|ref18 kic17 cmd17
Christian Pulisic|85|85|dri17 fin16 pac16
Adrien Rabiot|84|84|sta17 str16
Luka Modrić|82|82|pas19 vis19 tec19 com19 pac7 sta11
Gonçalo Ramos|83|85|fin17 off17
Ruben Loftus-Cheek|79|79|str17
Fikayo Tomori|82|82|pac17
Strahinja Pavlović|83|85|str18 agg17
Matteo Gabbia|81|82|
Alexis Saelemaekers|82|82|
Ardon Jashari|80|85|
Mario Gila|82|84|
Mile Svilar|87|88|ref19
Evan Ndicka|83|84|
Gianluca Mancini|83|83|agg18 hea17
Bryan Cristante|80|80|
Lorenzo Pellegrini|80|80|
Donyell Malen|84|84|pac18 fin17 hea10 str13
Manu Koné|85|87|tac17 dri16
Matías Soulé|82|87|dri17 tec17
Paulo Dybala|81|81|tec18 vis17 fin16 sta9 pac10 hea7 str8
Wesley|82|85|pac18
Santiago Castro|81|86|
Marco Carnesecchi|84|87|ref18
Isak Hien|82|83|pac17 str17
Éderson|84|85|sta17 tac16
Charles De Ketelaere|84|85|tec17 vis17
Gianluca Scamacca|82|82|fin16 str17
Giorgio Scalvini|81|86|
Raoul Bellanova|81|82|pac18
Mario Pašalić|79|79|
Jean Butez|81|81|
Nico Paz|87|92|tec18 vis18 lon18 dri17
Maxence Caqueret|80|82|
Lucas Da Cunha|81|82|
Martin Baturina|82|87|
Jacobo Ramón|81|87|
Jesús Rodríguez|81|88|dri17 pac17
Assane Diao|80|86|pac17
Moise Kean|83|84|fin17 pac17 str17
Anastasios Douvikas|80|80|
Achraf Hakimi|90|90|pac19 sta19 cro17 off17
Marquinhos|87|87|pos19 dec18 com18 lea18
Willian Pacho|88|90|pac17 tac18 pos17
Illia Zabarnyi|83|87|
Khvicha Kvaratskhelia|90|90|dri19 tec18 pac17 fin16
Fabián Ruiz|86|86|pas18 lon17 tec17
Ousmane Dembélé|91|91|dri19 pac18 tec18 fin17
Désiré Doué|89|93|dri19 tec18 agi18
Vitinha|91|92|pas19 dec18 tec19 dri18 com18
Nuno Mendes|90|91|pac19 tac17 dri17 sta17
João Neves|89|92|wor19 pas18 tac17 hea15 sta18
Warren Zaïre-Emery|85|90|sta18
Lucas Chevalier|83|86|
Matvey Safonov|82|83|
Ferran Torres|83|83|fin16 hea13
Maghnes Akliouche|83|87|tec17 dri17
Senny Mayulu|81|89|
Mika Godts|80|86|dri18
Lucas Hernandez|80|80|
Dro Fernández|76|88|
Amine Gouiri|81|82|hea11
Pierre-Emile Højbjerg|82|82|tac16
Igor Paixão|82|82|pac17
Nayef Aguerd|81|81|
Lamine Camara|82|87|sta17
Folarin Balogun|82|84|fin16 pac17
Denis Zakaria|82|82|str17
Aleksandr Golovin|80|80|
Ansu Fati|78|80|fin16
Vanderson|80|82|
Corentin Tolisso|82|82|
Pavel Šulc|81|83|
Loïs Openda|79|81|pac18 hea11
Moussa Niakhaté|81|81|
Benjamin André|79|79|
Hákon Haraldsson|81|84|
Olivier Giroud|72|72|hea18 pac6
Robin Risser|80|86|
Florian Thauvin|80|80|
Joaquín Panichelli|80|84|
Brice Samba|82|82|
Diogo Costa|87|88|ref18 kic17
Victor Froholdt|84|89|sta18 wor18
Samu Aghehowa|82|87|str18 pac17
Alan Varela|82|84|tac16
Gabri Veiga|80|83|
Jan Bednarek|80|80|
Jakub Kiwior|81|82|
Luis Suárez|82|82|
Gonçalo Inácio|84|86|pas17
Maximiliano Araújo|82|83|pac17
Geny Catamo|80|82|
Zeno Debast|80|84|
Anatoliy Trubin|84|87|ref17
João Palhinha|82|82|tac19 agg17 str17
Vangelis Pavlidis|83|83|fin17
Fredrik Aursnes|81|81|sta18 wor18
Heorhiy Sudakov|81|84|
Andreas Schjelderup|81|85|dri17
Tomás Araújo|81|85|
Jhon Durán|80|84|str17 lon17
Jerdy Schouten|80|80|
Ricardo Pepi|80|82|fin17
Guus Til|79|79|
Ivan Perišić|76|76|cro17
Lutsharel Geertruida|80|81|
Marc-André ter Stegen|80|80|kic18
Steven Berghuis|74|74|
Julian Brandt|80|80|pas17 vis17
Viktor Tsyhankov|79|79|
Yves Bissouma|78|78|
Victor Osimhen|88|88|fin18 pac18 jum19 hea17 str17
Leroy Sané|82|82|pac18 dri17
Rafael Leão|86|87|pac19 dri18 str16 wor10
İlkay Gündoğan|80|80|pas18 dec18 pac8
Gabriel Sara|81|81|
Lucas Torreira|80|80|tac17 wor18
Davinson Sánchez|80|80|
Uğurcan Çakır|82|82|
Barış Yılmaz|82|82|pac18 str17
Yunus Akgün|80|80|
Wilfried Singo|82|84|pac17 str17
Ederson|84|84|kic20 one17
N'Golo Kanté|77|77|tac18 wor18 pos18
Romelu Lukaku|79|79|str19 fin16 pac11
Marco Asensio|81|81|lon17 tec17
Mason Greenwood|83|84|fin17 lon17
Mattéo Guendouzi|82|82|sta18 agg16
Milan Škriniar|80|80|
Kerem Aktürkoğlu|80|80|
Nathan Aké|78|78|
Vedat Muriqi|79|79|hea18 str18
Dušan Vlahović|82|83|fin17 str17
Leandro Trossard|82|82|fin16 tec17
Orkun Kökçü|81|81|pas17 lon16
Wilfred Ndidi|79|79|tac17
Alexander Nübel|79|79|
Yassine Bounou|84|84|ref18 one18
Kalidou Koulibaly|79|79|str18
Théo Hernandez|83|83|pac18 sta17 lon16
Rúben Neves|82|82|pas18 lon18
Sergej Milinković-Savić|82|82|hea17 str17
Salem Al-Dawsari|79|79|dri16
Ollie Watkins|83|83|pac17 off17
Gabriel Martinelli|83|84|pac18 wor17
Crysencio Summerville|82|83|dri17 pac17
Cristiano Ronaldo|79|79|fin18 hea18 com18 jum17 pac10 sta9
João Félix|82|82|tec18
Sadio Mané|80|80|
Kingsley Coman|81|81|pac17 dri18
Mohamed Simakan|80|81|
Iñigo Martínez|79|79|
Bento|78|80|
Ivan Toney|82|82|fin17 set17 hea17
Édouard Mendy|80|80|
Galeno|80|80|
Roger Ibañez|80|80|
Merih Demiral|79|79|
Francisco Trincão|82|82|
Georginio Wijnaldum|75|75|
Houssem Aouar|78|78|
Youssef En-Nesyri|79|79|jum18 hea18
Lionel Messi|85|85|tec20 vis20 pas19 dri18 set19 fin18 pac8 sta7 wor5 hea6 str9
Rodrigo De Paul|80|80|wor18
Casemiro|79|79|tac17 hea16
Sergio Reguilón|73|73|
Son Heung-min|80|80|fin18 pac15
Giorgian de Arrascaeta|82|82|vis18 tec18
Lucas Paquetá|83|83|tec18
Pedro|81|81|fin18
Jorginho|76|76|pas17 dec17
Saúl Ñíguez|74|74|
Léo Ortiz|79|79|
Vitor Roque|81|86|
Jhon Arias|80|80|
Gustavo Gómez|77|77|hea17
Jarrod Bowen|84|84|wor17 fin16
Tomáš Souček|77|77|hea17 str17
Edson Álvarez|79|79|
Jamie Vardy|70|70|fin16 pac12 sta10
Kyle Walker|74|74|pac15
James Ward-Prowse|74|74|set20 pas16
Erling Haaland|0|0|fin20 pac18 str19 hea17 off19 dri12 tec14 pas12 cro9
Bukayo Saka|0|0|dri18 cro17 tec18 pac16
Declan Rice|0|0|sta19 tac18 set17 dri14 hea13 fin11
William Saliba|0|0|pac16 com18 pos18
Gabriel Magalhães|0|0|hea19 str18 jum18
Martin Ødegaard|0|0|vis19 pas18 tec18 pac12 hea6
Viktor Gyökeres|0|0|str18 pac17 fin17
David Raya|0|0|kic18 ref18
Virgil van Dijk|0|0|hea19 str18 com19 lea19
Mohamed Salah|0|0|fin18 pac17 vis17 dri17
Florian Wirtz|0|0|tec19 vis19 dri18
Alexander Isak|0|0|fin18 pac17 dri16 hea14
Hugo Ekitike|0|0|dri16 pac17 hea15
Dominik Szoboszlai|0|0|sta19 lon19 set18 wor18
Ryan Gravenberch|0|0|dri17 str16
Cole Palmer|0|0|vis18 com19 fin17 tec18 pac13
Moisés Caicedo|0|0|tac19 sta19 wor18
Enzo Fernández|0|0|pas18 vis18
Reece James|0|0|cro18 set17
Bruno Fernandes|0|0|vis19 set18 lon17 pas18 sta18
Phil Foden|0|0|tec18 dri18 fin16
Gianluigi Donnarumma|0|0|ref20 one18 cmd17 kic11
Rayan Cherki|0|0|tec20 dri19 vis18 wor8
Jérémy Doku|0|0|dri20 pac19 agi19 fin11
Antoine Semenyo|0|0|str17 pac17
Bruno Guimarães|0|0|pas17 tac17 agg16
Sandro Tonali|0|0|sta18 wor18 pac15
Morgan Rogers|0|0|str17 dri17
Emiliano Martínez|0|0|one18 ref18
Micky van de Ven|0|0|pac20
Eberechi Eze|0|0|dri18 tec18 lon17
Adam Wharton|0|0|pas18 vis18 pac10
Elliot Anderson|0|0|sta18 wor18 tac17
Jordan Pickford|0|0|kic18 ref18
`.trim().split('\n').map((l) => {
  const [name, abi, pot, tr] = l.split('|')
  return [name, +abi, +pot, tr ? Object.fromEntries(tr.split(' ').map((t) => [t.slice(0, 3), +t.slice(3)])) : null]
})
// Positions for players whose article only gives a broad one, and for well-known players who fill several.
// The first is where he plays most. Premier League players keep the main position of the supplied pack.
export const PLACES = Object.fromEntries(
  `Raphinha LW/RW, Jules Koundé RB/CB, Renato Veiga CB/LB, Alphonso Davies LB/LW, Michael Olise RW/AM, Daniel Svensson LB, Lennart Karl AM/RW, Manuel Akanji CB/RB, Ismael Saibari AM/CM, David Raum LB/LW, Serge Gnabry RW/AM, Maximilian Beier ST/LW, Christian Pulisic RW/LW, Adrien Rabiot CM/DM, Ruben Loftus-Cheek CM/AM, Alexis Saelemaekers RW/RB, Charles De Ketelaere AM/ST, Senny Mayulu CM/AM, Marcos Llorente RB/CM, João Félix AM/ST, Kenan Yıldız LW/AM, Antonio Nusa LW/RW, Kalidou Koulibaly CB, Théo Hernandez LB, Sergej Milinković-Savić CM/AM, Salem Al-Dawsari LW/AM, Gabriel Martinelli LW/RW, Crysencio Summerville LW/RW, Mohamed Simakan CB/RB, Iñigo Martínez CB, Sadio Mané LW/ST, Galeno LW, Roger Ibañez CB, Merih Demiral CB, Francisco Trincão RW/AM, Lionel Messi RW/AM, Jorginho CM/DM, Casemiro DM, Georginio Wijnaldum CM/AM, Arda Güler CM/AM, Son Heung-min ST/LW, Pierre Kalulu RB/CB, Jude Bellingham CM/AM, Ferran Torres ST/RW, Désiré Doué RW/AM, Joshua Kimmich CM/DM/RB, Federico Valverde CM/RB/RW, Eduardo Camavinga CM/DM/LB, Frenkie de Jong CM/DM/CB, Dani Olmo AM/LW/ST, Eric Garcia CB/RB/DM, Konrad Laimer CM/RB/DM/LB, Josip Stanišić RB/CB/LB, Ademola Lookman LW/ST/RW, Julián Alvarez ST/AM/RW, Ousmane Dembélé RW/ST/LW, Warren Zaïre-Emery CM/RB/DM, João Neves CM/DM, Emre Can DM/CB/CM, Marcel Sabitzer CM/LW/AM, Jamal Musiala AM/LW/CM, Kylian Mbappé ST/LW, Aurélien Tchouaméni DM/CB/CM, Gavi CM/LW/AM, Rodri DM/CM, John Stones CB/DM/RB, Benjamin Pavard CB/RB, Carlos Augusto LB/CB/LW, Andrea Cambiaso LB/RB/CM/RW, Weston McKennie CM/RB/RW/AM, Teun Koopmeiners CM/AM/DM, Giovanni Di Lorenzo RB/CB, Matteo Politano RW/RB, Scott McTominay CM/AM/ST, Bernardo Silva CM/RW/AM, Jurriën Timber RB/CB/LB, Ben White RB/CB, Riccardo Calafiori LB/CB, Piero Hincapié CB/LB, Declan Rice CM/DM, Mikel Merino CM/ST/DM, Kai Havertz ST/AM/CM, Leandro Trossard LW/ST/AM, Eberechi Eze AM/LW/CM, Nico O'Reilly LB/CM/AM, Joško Gvardiol CB/LB, Phil Foden AM/RW/LW, Matheus Nunes RB/CM, Dominik Szoboszlai CM/RB/AM/RW, Curtis Jones CM/DM/RB, Reece James RB/DM/CM, Marc Cucurella LB/CB, Levi Colwill CB/LB, Anthony Gordon LW/ST/RW, Joelinton CM/LW/ST, Dan Burn CB/LB, Lewis Hall LB/CM, Bruno Fernandes AM/CM, Matheus Cunha AM/ST/LW, Amad Diallo RW/RB/AM, Noussair Mazraoui RB/LB/CB, Patrick Dorgu LB/LW, Lisandro Martínez CB/LB, Destiny Udogie LB, Djed Spence RB/LB, Rodrigo Bentancur CM/DM, Brennan Johnson RW/ST/LW, James Milner CM/RB/LB/DM, Jack Hinshelwood CM/RB/DM, Alex Iwobi CM/LW/RW/AM, Daniel Muñoz RB/RW, James Garner CM/DM/RB, Iliman Ndiaye LW/RW/AM/ST, Morgan Rogers AM/LW/RW, John McGinn CM/AM/RW, Ezri Konsa CB/RB, Lutsharel Geertruida RB/CB/DM, Thilo Kehrer CB/RB/LB, Sergi Roberto CM/RB, Lucas Vázquez RB/RW, Daley Blind CB/LB/DM, Matteo Darmian RB/CB/LB, Kyle Walker RB/CB, Lucas Hernandez CB/LB, Nathan Aké CB/LB, Ainsley Maitland-Niles RB/CM/LB, Fredrik Aursnes CM/RB/LB/RW, Pablo Rosario DM/CB/RB, Benjamin Henrichs RB/LB, Lukas Klostermann RB/CB`
    .split(', ')
    .map((x) => [x.slice(0, x.lastIndexOf(' ')), x.slice(x.lastIndexOf(' ') + 1).split('/')]),
)
