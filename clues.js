/* ======================= THE CLUES — edit freely =======================
   values: points per row. bonus: how many hidden "Christmas Bonus" (double) tiles.
   Each clue: q = the clue shown, a = the answer shown at reveal, alt = other accepted answers. */
const DEFAULT_GAME = {
  title: "Christmas Jeopardy",
  version: 4,   // bump when these defaults change, so the host screen picks them up
  practice: { cat: "Practice Question", q: "This reindeer with a glowing red nose guided Santa's sleigh one foggy Christmas Eve", a: "Rudolph", alt: ["rudolf", "rudolph the red nosed reindeer"] },
  rounds: [
    { name: "Round 1", values: [100,200,300,400,500], bonus: 1, cats: [
      { name: "Christmas Movies", clues: [
        { q: "In \"Home Alone,\" the McCallister family flies off to this city and leaves Kevin behind", a: "Paris", alt: ["paris france"] },
        { q: "Buddy the Elf leaves the North Pole for this city to find his dad", a: "New York City", alt: ["new york","nyc","manhattan"] },
        { q: "In \"It's a Wonderful Life,\" every time a bell rings, one of these gets its wings", a: "An angel", alt: ["angel","angels"] },
        { q: "The one gift Ralphie wants in \"A Christmas Story\"", a: "A Red Ryder BB gun", alt: ["bb gun","red ryder","air rifle","bb rifle"] },
        { q: "In \"Miracle on 34th Street,\" this organization wins Kris Kringle's case by delivering bags of letters to Santa", a: "The U.S. Post Office", alt: ["post office","postal service","usps","the mail","mailmen"] }
      ]},
      { name: "Christmas Songs", clues: [
        { q: "Frosty the Snowman came to life when the children put this on his head", a: "An old silk hat", alt: ["silk hat","hat","top hat","magic hat"] },
        { q: "Mariah Carey's 1994 hit says this is all she wants for Christmas", a: "You", alt: ["all i want for christmas is you"] },
        { q: "Bing Crosby's recording of this Irving Berlin song is often called the best-selling single of all time", a: "White Christmas", alt: [] },
        { q: "In \"The Twelve Days of Christmas,\" this many lords are a-leaping", a: "Ten", alt: ["10"] },
        { q: "Written in 1857 and first called \"One Horse Open Sleigh,\" this song never actually mentions Christmas", a: "Jingle Bells", alt: ["one horse open sleigh"] }
      ]},
      { name: "Finish the Carol", clues: [
        { q: "\"Joy to the world, the Lord is come! Let earth receive her ____\"", a: "King", alt: [] },
        { q: "\"Silent night, holy night, all is calm, all is ____\"", a: "Bright", alt: [] },
        { q: "\"Hark! the herald angels sing, glory to the ____ King\"", a: "Newborn", alt: ["new born"] },
        { q: "\"O little town of Bethlehem, how still we see thee ____\"", a: "Lie", alt: [] },
        { q: "\"God rest ye merry, gentlemen, let nothing you ____\"", a: "Dismay", alt: [] }
      ]},
      { name: "The First Christmas", clues: [
        { q: "The little town where Jesus was born", a: "Bethlehem", alt: [] },
        { q: "The angel who told Mary she would have a son", a: "Gabriel", alt: [] },
        { q: "Luke 2 says this Roman emperor's census sent Joseph and Mary to Bethlehem", a: "Caesar Augustus", alt: ["augustus","caesar"] },
        { q: "The three gifts the wise men brought", a: "Gold, frankincense & myrrh", alt: ["gold frankincense myrrh"] },
        { q: "This priest, the father of John the Baptist, couldn't speak until his son was named", a: "Zechariah", alt: ["zacharias","zachariah","zachary"] }
      ]},
      { name: "Deck the Halls", clues: [
        { q: "Hang this plant in a doorway and you might get kissed under it", a: "Mistletoe", alt: [] },
        { q: "This red holiday plant from Mexico is named for Joel Poinsett, the first U.S. ambassador there", a: "Poinsettia", alt: ["poinsettias"] },
        { q: "This German-born countdown calendar has a little door to open each day before Christmas", a: "An Advent calendar", alt: ["advent calendar","advent"] },
        { q: "Legend says whoever finds this glass ornament hidden in the tree gets an extra gift", a: "A pickle", alt: ["pickle","christmas pickle"] },
        { q: "In the UK, Canada and Australia, December 26 is this holiday", a: "Boxing Day", alt: [] }
      ]},
      { name: "Santa's Workshop", clues: [
        { q: "Dasher, Dancer, Prancer, Vixen, Comet, Cupid, Donner and this reindeer", a: "Blitzen", alt: ["donder and blitzen"] },
        { q: "Clement Clarke Moore's 1823 poem is best known by this opening line", a: "'Twas the Night Before Christmas", alt: ["the night before christmas","a visit from st nicholas"] },
        { q: "This 4th-century bishop of Myra was the real man behind Santa Claus", a: "Saint Nicholas", alt: ["st nicholas","nicholas","st nick"] },
        { q: "NORAD's Santa tracker began in 1955 after this store's newspaper ad misprinted a phone number", a: "Sears", alt: ["sears roebuck"] },
        { q: "This cartoonist's Harper's Weekly drawings in the 1860s gave us the jolly, round Santa we know", a: "Thomas Nast", alt: ["nast"] }
      ]}
    ]},
    { name: "Round 2 — double points", values: [200,400,600,800,1000], bonus: 2, cats: [
      { name: "Emoji Christmas", clues: [
        { q: "⛄ 🎩 ✨ 🏃", a: "Frosty the Snowman", alt: ["frosty"] },
        { q: "🏠 👦 😱 ✈️ 🪤", a: "Home Alone", alt: [] },
        { q: "🧝 🍝 🍬 🗽", a: "Elf", alt: [] },
        { q: "💚 😠 🎄 🛷 ❤️", a: "How the Grinch Stole Christmas", alt: ["the grinch","grinch"] },
        { q: "👴 💰 👻 👻 👻 🦃", a: "A Christmas Carol", alt: ["christmas carol","scrooge"] }
      ]},
      { name: "Finish the Carol, Too", clues: [
        { q: "\"Deck the halls with boughs of ____\"", a: "Holly", alt: [] },
        { q: "\"Away in a manger, no crib for a ____\"", a: "Bed", alt: [] },
        { q: "\"O come, all ye faithful, joyful and ____\"", a: "Triumphant", alt: [] },
        { q: "\"We three kings of Orient are; bearing gifts we traverse ____\"", a: "Afar", alt: [] },
        { q: "\"O holy night, the stars are brightly ____\"", a: "Shining", alt: [] }
      ]},
      { name: "Prophecy & Promise", clues: [
        { q: "Isaiah's name for the child, meaning \"God with us\"", a: "Immanuel", alt: ["emmanuel"] },
        { q: "This king ordered the killing of Bethlehem's baby boys", a: "King Herod", alt: ["herod","herod the great"] },
        { q: "Warned in a dream, Joseph fled with Mary and Jesus to this country", a: "Egypt", alt: [] },
        { q: "This prophet foretold a ruler would come from Bethlehem, \"small among the clans of Judah\"", a: "Micah", alt: [] },
        { q: "This righteous man in the temple was promised he wouldn't die before seeing the Messiah", a: "Simeon", alt: [] }
      ]},
      { name: "Around the World", clues: [
        { q: "In this country, a bucket of KFC is a beloved Christmas dinner tradition", a: "Japan", alt: [] },
        { q: "Italian children wait for this kindly witch to bring gifts on Epiphany", a: "La Befana", alt: ["befana"] },
        { q: "Prince Albert and Queen Victoria made this German tradition a hit in England", a: "The Christmas tree", alt: ["christmas tree","tree","tannenbaum"] },
        { q: "\"Joyeux Noël\" means Merry Christmas in this language", a: "French", alt: [] },
        { q: "Mexico's nine nights of reenacting Mary and Joseph's search for lodging", a: "Las Posadas", alt: ["posadas","posada"] }
      ]},
      { name: "Picture This", clues: [   // img = picture shown with the clue (files are in the pics folder)
        { img: "pics/wet_bandits.jpg", q: "Home Alone: What do these two burglars call themselves?", a: "The Wet Bandits (Harry & Marv)", alt: ["the wet bandits","wet bandits","sticky bandits","harry and marv"] },
        { img: "pics/bedford_falls.jpg", q: "What holiday classic takes place in this town?", a: "It's a Wonderful Life", alt: ["its a wonderful life","wonderful life"] },
        { img: "pics/santa_clause.jpg", q: "The Santa Clause: What is the name of the character Tim Allen plays?", a: "Scott Calvin", alt: ["scott"] },
        { img: "pics/duncans.jpg", q: "Home Alone 2: What is the name of this toy store, where Kevin goes shopping and Harry and Marv plan to rob?", a: "Duncan's Toy Chest", alt: ["duncans toy chest","duncan toy chest","duncans toys","duncans"] },
        { img: "pics/christmas_vacation.jpg", q: "Christmas Vacation: What are these two neighbors' first names?", a: "Todd and Margo", alt: ["todd & margo","margo and todd","todd margo"] }
      ]},
      { name: "Christmas Movies, Too", clues: [
        { q: "This green grump lives on Mount Crumpit, just north of Whoville", a: "The Grinch", alt: ["grinch"] },
        { q: "In \"The Polar Express,\" the boy's first gift of Christmas is one of these from Santa's sleigh", a: "A bell", alt: ["bell","sleigh bell","silver bell"] },
        { q: "Michael Caine plays Scrooge opposite Kermit and friends in this 1992 film", a: "The Muppet Christmas Carol", alt: ["muppet christmas carol","muppets christmas carol"] },
        { q: "Bill Murray plays a cranky TV executive visited by three ghosts in this 1988 comedy", a: "Scrooged", alt: [] },
        { q: "In \"Christmas Vacation,\" Clark Griswold's holiday bonus turns out to be a membership in this", a: "The Jelly of the Month Club", alt: ["jelly of the month club","jelly of the month","jelly club"] }
      ]}
    ]}
  ],
  final: { cat: "Gospel Writers", q: "His gospel gives the fullest account of Jesus' birth — the census, the manger, and the shepherds in the field", a: "Luke", alt: ["st luke","saint luke","gospel of luke"] }
};
