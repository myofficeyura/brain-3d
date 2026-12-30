// Which region a note lives in. A memory aid loosely based on what each region is known for, not neuroscience.
// The order matches the labels in anatomy.js, regions above 5 lie inside the brain.
const REGIONS=[
 ['Frontal lobe','Projects, plans, decisions'],
 ['Parietal lobe','Self, places, devices'],
 ['Temporal lobe','Language and music'],
 ['Occipital lobe','Design, images, video'],
 ['Cerebellum','Practised skills and code'],
 ['Brainstem','Food, health, daily life'],
 ['Hippocampus','Studying, journal, archive'],
 ['Amygdala','People'],
 ['Thalamus','Home, indexes, maps'],
 ['Striatum','Games, shopping, fun']
]
// Words are matched at their start, so "project" also finds "Projects". A $ marks the end of a name.
const HINTS=[
 'project plan$ plans planning goal work$ works job career business compan startup client task todo idea decision meeting area$ areas',
 'me$ self profile place travel trip map geograph home-lab device hardware tool setup gear',
 'language vocab word$ words music song podcast audio writing poem quote book reading literature',
 'design art$ arts image photo picture video film movie visual sketch draw ui$ template attachment',
 'code coding program dev software script snippet skill practice sport training math',
 'food recipe cook kitchen health medic fitness workout sleep habit daily-life routine household finance',
 'study school universit course lecture exam learn research science journal diary daily note history archive zettel inbox resource memor',
 'people person contact friend famil team crm',
 'index moc home$ dashboard start$ readme meta$ hub$',
 'game play$ shop wishlist fun$ hobby hobbies gift'
].map(words=>new RegExp('(?:^|[^a-z])(?:'+words.split(' ').join('|')+')'))
const hinted=name=>{const i=HINTS.findIndex(h=>h.test(name.toLowerCase()));return i<0?undefined:i}
// Unknown names spread over the five largest regions, always the same way.
const spread=name=>{let h=7;for(const c of name)h=(h*31+c.codePointAt(0))%99991;return h%5}
const regionKey=()=>'brain-3d regions '+vaultName
let chosen={}
const topicOf=()=>undefined,isIndex=()=>false
function regionOf(n){
 const path=n.id.split('/').slice(0,-1),top=path[0]
 if(Object.hasOwn(chosen,top))return chosen[top]
 for(const name of path.toReversed())if(hinted(name)!==undefined)return hinted(name)
 if(top)return spread(top)
 if(hinted(n.title)!==undefined)return hinted(n.title)
 // Loose notes follow the biggest note they link to.
 let hub=n
 for(let i=0;i<4;i++)hub=[...hub.adj].reduce((a,b)=>b.adj.size>a.adj.size?b:a,hub)
 return hinted(hub.title)??spread(hub.id)
}
