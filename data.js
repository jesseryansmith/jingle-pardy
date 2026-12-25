// Game content and settings. Edit freely — everything else reads from here.
window.JP = {
  title: "Jingle-pardy!",
  hostName: "Uncle Jesse",

  // Supabase project "jingle-pardy" (public publishable key — safe to ship in a web page)
  supabaseUrl: "https://euipwoxakquktiypwzxa.supabase.co",
  supabaseKey: "sb_publishable_sJComLf6pkjozxqv3CmCFQ_ZFggrFYT",

  values: [2, 4, 6, 8, 10], // 5 categories x $30 = $150 on the board
  finalSeconds: 30,

  players: [
    { id: "ava",   name: "Shane", color: "#e5484d" },
    { id: "aubry", name: "Rachel", color: "#2fb36d" },
    { id: "wyatt", name: "Aaron", color: "#3d9bff" },
  ],

  categories: [
    {
      name: "Christmas Movies", short: "Movies",
      clues: [
        { q: "Kevin is left behind when his family flies to Paris for Christmas in this 1990 film.", a: "Home Alone" },
        { q: "Will Ferrell plays Buddy, a human raised by elves, in this 2003 movie.", a: "Elf" },
        { q: "The Grinch's loyal dog, who gets dressed up as a reindeer, is named this.", a: "Max" },
        { q: "In The Polar Express, the first gift of Christmas is this small item from Santa's sleigh.", a: "A sleigh bell", note: "Accept “a bell”." },
        { q: "In Miracle on 34th Street, Kris Kringle works at this New York store, famous for its Thanksgiving parade.", a: "Macy's" },
      ],
    },
    {
      name: "Christmas Songs & Carols", short: "Songs",
      clues: [
        { q: "Gene Autry's 1949 hit is about this reindeer, teased for his glowing nose until he saves Christmas.", a: "Rudolph" },
        { q: "Mariah Carey's 1994 song that climbs back up the charts every December.", a: "“All I Want for Christmas Is You”" },
        { q: "In “The Twelve Days of Christmas,” this bird arrives in a pear tree on day one.", a: "A partridge" },
        { q: "Bing Crosby's 1942 hit, one of the best-selling singles ever, dreams of this kind of Christmas.", a: "“White Christmas”", note: "Accept “a white one”." },
        { q: "“Silent Night” was first sung in 1818 in this German-speaking country, home of Salzburg.", a: "Austria" },
      ],
    },
    {
      name: "Traditions Around the World", short: "World",
      clues: [
        { q: "At Mexican holiday parties, kids whack open this candy-filled figure.", a: "A piñata" },
        { q: "In England, Santa usually goes by this name.", a: "Father Christmas" },
        { q: "Hanging this plant in a doorway means someone might get kissed.", a: "Mistletoe" },
        { q: "In Japan, a hugely popular Christmas Eve dinner comes from this chicken chain started by a Colonel.", a: "KFC", note: "Accept “Kentucky Fried Chicken”." },
        { q: "Kids leave their shoes out for Sinterklaas in this country of windmills and tulips.", a: "The Netherlands", note: "Accept “Holland”." },
      ],
    },
    {
      name: "Santa, Reindeer & the North Pole", short: "Santa",
      clues: [
        { q: "Santa comes down this to deliver presents.", a: "The chimney" },
        { q: "Santa's famous list sorts kids into “nice” and this.", a: "Naughty" },
        { q: "Name any one of Santa's eight reindeer from “'Twas the Night Before Christmas.”", a: "Any one of the eight", note: "Dasher, Dancer, Prancer, Vixen, Comet, Cupid, Donner (Donder), Blitzen. Rudolph doesn't count!" },
        { q: "Santa is largely based on this 4th-century bishop, still nicknamed “Old Saint ___.”", a: "Saint Nicholas", note: "Accept “Saint Nick”." },
        { q: "The North Pole sits in the middle of this ocean, covered by floating ice.", a: "The Arctic Ocean" },
      ],
    },
    {
      name: "Christmas Treats & Sweets", short: "Treats",
      clues: [
        { q: "Kids leave Santa a glass of milk and a plate of these.", a: "Cookies" },
        { q: "This red-and-white striped candy is shaped like a hook.", a: "A candy cane" },
        { q: "These little cookie people are spiced with ginger and molasses.", a: "Gingerbread men", note: "Accept “gingerbread cookies/people”." },
        { q: "This thick, creamy holiday drink is made with milk, sugar and eggs.", a: "Eggnog" },
        { q: "The French “bûche de Noël” is a chocolate cake rolled up to look like this.", a: "A Yule log", note: "Accept “a log”." },
      ],
    },
  ],

  final: {
    category: "Christmas in Space",
    q: "In December 1965, two Gemini 6 astronauts surprised Mission Control by playing this song on a harmonica and bells. It was the first song ever played in space.",
    a: "“Jingle Bells”",
  },
};
