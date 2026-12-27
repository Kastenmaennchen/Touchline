// Preferred roles of well-known players, best first. TOUCHLINE ESTIMATES from how they usually play.
const LIST = `
Alisson Becker|Sweeper keeper,Goalkeeper
Thibaut Courtois|Goalkeeper
Ederson|Sweeper keeper
Manuel Neuer|Sweeper keeper
David Raya|Sweeper keeper,Goalkeeper
Marc-André ter Stegen|Sweeper keeper
Jan Oblak|Goalkeeper
Gianluigi Donnarumma|Goalkeeper
Mike Maignan|Sweeper keeper,Goalkeeper
Joan Garcia|Goalkeeper,Sweeper keeper
Jordan Pickford|Sweeper keeper,Goalkeeper
Emiliano Martínez Romero|Goalkeeper,Sweeper keeper
Virgil van Dijk|Ball-playing defender,Central defender
William Saliba|Ball-playing defender,Central defender
Gabriel Magalhães|Stopper,Central defender
Rúben Dias|Central defender,Stopper
Josko Gvardiol|Ball-playing defender,Central defender
John Stones|Ball-playing defender
Marc Guéhi|Central defender,Ball-playing defender
Ibrahima Konaté|Stopper,Central defender
Cristian Romero|Stopper,Ball-playing defender
Micky van de Ven|Central defender,Ball-playing defender
Pau Cubarsí|Ball-playing defender,Central defender
Dean Huijsen|Ball-playing defender,Central defender
Éder Militão|Stopper,Central defender
Antonio Rüdiger|Stopper,Central defender
Alessandro Bastoni|Ball-playing defender,Central defender
Dayot Upamecano|Stopper,Ball-playing defender
Jonathan Tah|Central defender,Stopper
Kim Min-jae|Stopper,Central defender
Willian Pacho|Central defender,Stopper
Marquinhos|Central defender,Ball-playing defender
Nico Schlotterbeck|Ball-playing defender,Stopper
Levi Samuels Colwill|Ball-playing defender,Central defender
Ezri Konsa|Central defender,Ball-playing defender
Murillo Costa dos Santos|Ball-playing defender,Stopper
Lisandro Martínez|Ball-playing defender,Stopper
Matthijs de Ligt|Central defender,Stopper
Harry Maguire|Stopper,Ball-playing defender
James Tarkowski|Stopper
Jarrad Branthwaite|Central defender,Ball-playing defender
Cristhian Mosquera|Central defender,Stopper
Trent Alexander-Arnold|Inverted full-back,Wing-back
Achraf Hakimi|Wing-back,Inverted full-back
Nuno Mendes|Wing-back,Full-back
Alejandro Balde|Wing-back
Jules Koundé|Full-back,Inverted full-back
Jurriën Timber|Inverted full-back,Full-back
Ben White|Full-back,Inverted full-back
Riccardo Calafiori|Inverted full-back,Full-back
Piero Hincapié|Full-back,Inverted full-back
Reece James|Inverted full-back,Wing-back,Full-back
Marc Cucurella|Full-back,Inverted full-back
Milos Kerkez|Wing-back,Full-back
Jeremie Frimpong|Wing-back
Andrew Robertson|Wing-back,Full-back
Rico Lewis|Inverted full-back
Nico O'Reilly|Inverted full-back,Wing-back
Federico Dimarco|Wing-back,Inverted full-back
Alphonso Davies|Wing-back
Pedro Porro Sauceda|Wing-back,Inverted full-back
Destiny Udogie|Wing-back,Inverted full-back
Tino Livramento|Wing-back,Full-back
Lewis Hall|Wing-back,Inverted full-back
Kieran Trippier|Full-back,Wing-back
Diogo Dalot Teixeira|Full-back,Inverted full-back
João Cancelo|Inverted full-back,Wing-back
Denzel Dumfries|Wing-back
Antonee Robinson|Wing-back,Full-back
Daniel Muñoz Mejía|Wing-back
Rodri|Deep playmaker,Anchor
Martín Zubimendi|Deep playmaker,Anchor
Declan Rice|Box-to-box,Ball winner
Moisés Caicedo Corozo|Ball winner,Anchor,Box-to-box
Aurélien Tchouaméni|Anchor,Ball winner
Joshua Kimmich|Playmaker,Deep playmaker
Casemiro|Anchor,Ball winner
Ryan Gravenberch|Deep playmaker,Ball winner,Box-to-box
João Palhinha|Ball winner,Anchor
Vitinha|Playmaker,Deep playmaker
Frenkie de Jong|Playmaker,Deep playmaker
Carlos Baleba|Ball winner,Box-to-box
Elliot Anderson|Box-to-box,Ball winner,Deep playmaker
Adam Wharton|Deep playmaker,Playmaker
Sandro Tonali|Box-to-box,Ball winner,Deep playmaker
Christian Nørgaard|Anchor,Ball winner
Aleksandar Pavlović|Deep playmaker,Anchor
Granit Xhaka|Deep playmaker,Playmaker
Pedri|Playmaker,Mezzala
Jude Bellingham|Shadow striker,Box-to-box,Mezzala
Federico Valverde|Box-to-box,Mezzala
Bruno Guimarães|Playmaker,Box-to-box,Deep playmaker
Martin Ødegaard|Playmaker,Advanced playmaker,Mezzala
Dominik Szoboszlai|Box-to-box,Mezzala,Shadow striker
Alexis Mac Allister|Playmaker,Box-to-box
Enzo Fernández|Playmaker,Mezzala,Advanced playmaker
Mikel Merino|Box-to-box,Mezzala
Eduardo Camavinga|Ball winner,Box-to-box
Gavi|Ball winner,Mezzala
Fermín López|Shadow striker,Advanced playmaker
Nicolò Barella|Box-to-box,Mezzala
João Neves|Ball winner,Box-to-box
Fabián Ruiz|Playmaker,Mezzala
Warren Zaïre-Emery|Box-to-box,Mezzala
Kobbie Mainoo|Playmaker,Mezzala
Bernardo Silva|Playmaker,Mezzala,Wide playmaker
Joelinton Cássio Apolinário de Lira|Ball winner,Box-to-box
Luka Modrić|Playmaker,Deep playmaker
Youri Tielemans|Playmaker,Deep playmaker
John McGinn|Box-to-box,Ball winner
Scott McTominay|Box-to-box,Mezzala,Shadow striker
Leon Goretzka|Box-to-box,Mezzala
Konrad Laimer|Ball winner,Box-to-box,Full-back
Kevin De Bruyne|Advanced playmaker,Playmaker,Mezzala
Bruno Borges Fernandes|Advanced playmaker,Shadow striker,Playmaker
Cole Palmer|Advanced playmaker,Trequartista,Inside forward
Florian Wirtz|Advanced playmaker,Trequartista
Jamal Musiala|Trequartista,Shadow striker,Mezzala
Morgan Rogers|Shadow striker,Trequartista
Eberechi Eze|Trequartista,Advanced playmaker,Mezzala
Dani Olmo|Shadow striker,Advanced playmaker
Arda Güler|Advanced playmaker,Playmaker
Paulo Dybala|Trequartista,Advanced playmaker,False nine
Rayan Cherki|Trequartista,Advanced playmaker,Wide playmaker
Julian Brandt|Advanced playmaker,Wide playmaker
Lucas Paquetá|Advanced playmaker,Mezzala
Morgan Gibbs-White|Advanced playmaker,Shadow striker
James Maddison|Advanced playmaker,Playmaker
Phil Foden|Inside forward,Advanced playmaker,Shadow striker
Lamine Yamal|Inside forward,Wide playmaker,Winger
Vinícius Júnior|Inside forward,Winger
Raphinha|Inside forward,Winger
Bukayo Saka|Inside forward,Winger
Mohamed Salah|Inside forward
Khvicha Kvaratskhelia|Inside forward,Winger
Ousmane Dembélé|Winger,False nine,Inside forward
Michael Olise|Wide playmaker,Inside forward
Luis Díaz|Inside forward,Winger
Jérémy Doku|Winger,Inside forward
Sávio Moreira de Oliveira|Winger,Inside forward
Omar Marmoush|Advanced forward,False nine
Anthony Gordon|Inside forward,Winger
Pedro Lomba Neto|Winger,Inside forward
Noni Madueke|Inside forward,Winger
Gabriel Martinelli|Inside forward,Winger
Leandro Trossard|Inside forward,Wide playmaker
Christos Tzolis|Inside forward,Winger
Cody Gakpo|Inside forward
Kingsley Coman|Winger
Serge Gnabry|Inside forward,Shadow striker
Leroy Sané|Inside forward,Winger
Nico Williams|Winger,Inside forward
Bradley Barcola|Winger,Inside forward
Désiré Doué|Inside forward,Winger,Trequartista
Rafael Leão|Winger,Inside forward
Bryan Mbeumo|Inside forward,Winger
Jarrod Bowen|Inside forward,Winger
Antoine Semenyo|Inside forward,Winger
Marcus Rashford|Inside forward,Winger
Jack Grealish|Wide playmaker,Winger
Mitoma Kaoru|Winger,Inside forward
Rodrygo|Inside forward,Winger
Erling Haaland|Advanced forward,Target forward
Kylian Mbappé|Advanced forward,Inside forward
Harry Kane|False nine,Advanced forward,Target forward
Viktor Gyökeres|Advanced forward,Pressing forward,Target forward
Alexander Isak|Advanced forward,False nine
Hugo Ekitiké|Advanced forward,False nine
Julián Alvarez|Pressing forward,False nine,Advanced forward
Lautaro Martínez|Pressing forward,Advanced forward
Victor Osimhen|Advanced forward,Target forward,Pressing forward
Ollie Watkins|Advanced forward,Pressing forward
Dominic Solanke-Mitchell|Pressing forward,Target forward
Benjamin Sesko|Advanced forward,Target forward
Nick Woltemade|False nine,Target forward
João Pedro Junqueira de Jesus|False nine,Advanced forward
Liam Delap|Target forward,Advanced forward
Dominic Calvert-Lewin|Target forward,Pressing forward
Jean-Philippe Mateta|Target forward,Advanced forward
Chris Wood|Target forward
Alexander Sørloth|Target forward,Advanced forward
Romelu Lukaku|Target forward,Advanced forward
Marcus Thuram|Advanced forward,Pressing forward,Target forward
Serhou Guirassy|Target forward,Advanced forward
Kai Havertz|False nine,Pressing forward,Target forward
Gabriel Jesus|Pressing forward,False nine
Matheus Cunha|False nine,Pressing forward,Trequartista
Joshua Zirkzee|False nine
Rasmus Højlund|Advanced forward,Pressing forward
Ferran Torres|Pressing forward,Advanced forward,Inside forward
Gonçalo Ramos|Pressing forward,Advanced forward
Artem Dovbyk|Target forward,Advanced forward
Igor Thiago Nascimento Rodrigues|Target forward,Advanced forward
Danny Welbeck|Pressing forward,False nine
`
export const HAND = Object.fromEntries(
  LIST.trim()
    .split('\n')
    .map((l) => l.split('|'))
    .map(([name, list]) => [name, list.split(',')]),
)
