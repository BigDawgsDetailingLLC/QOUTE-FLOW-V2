let A={},idx=0,fired=null;

/* ============================================================================
   HUBSPOT INTEGRATION
   The Forms API is the safe, public-endpoint way to post leads from a static
   HTML page — no auth token lives in the browser. To activate:

   1. In HubSpot: Marketing → Forms → Create form → "Embedded form"
      Name it "Big Dawgs Quote Flow" (or similar).
      Add these fields (use existing contact properties, or create custom ones
      as single-line text where noted):
        - firstname                 (contact prop)
        - lastname                  (contact prop)
        - phone                     (contact prop)
        - email                     (contact prop)
        - address                   (contact prop; or custom single-line text)
        - vehicle                   (custom single-line text)
        - package_selected          (custom single-line text)
        - estimated_price           (custom single-line text)
        - requested_date            (custom single-line text)
        - requested_time            (custom single-line text)
        - symptoms                  (custom multi-line text)
        - source                    (custom single-line text)
      Publish.

   2. Grab the form's GUID from the URL (looks like a UUID) and paste it into
      HUBSPOT_FORM_GUID below.

   3. To get the new-lead email to bigdawgsdetails@gmail.com:
      Automation → Workflows → Create workflow → "From scratch, Contact-based"
      Enrollment trigger: Form submission → the form you just made
      Action: Send internal email notification → to bigdawgsdetails@gmail.com
      Turn it on.

   Portal ID (245895086) is Logan's HubSpot account ID. The Forms API endpoint
   is public per-form and scoped to just creating submissions on that form ID.
   ============================================================================ */
const HUBSPOT_PORTAL_ID = '245895086';
const HUBSPOT_FORM_GUID = 'd86a43ad-c65d-48ca-818a-9b025d43347d'; // Big Dawgs Quote Flow form

/* ============================================================================
   ANALYTICS + PIXEL + CHAT — set the IDs to activate each. Empty = disabled.

   GA4_MEASUREMENT_ID:
     analytics.google.com → Admin → Create Property → Data Streams → Web
     Copy the "Measurement ID" (looks like G-XXXXXXXXXX). Paste below.
     Fires page_view on load + generate_lead on outcome screen.

   META_PIXEL_ID:
     business.facebook.com → Events Manager → Data Sources → Web
     Copy the 16-digit Pixel ID. Paste below.
     Fires PageView on load + Lead on outcome screen.
     Only wire this up if you'll actually run Meta ads or retarget.

   GEMINI_API_KEY:
     aistudio.google.com → Get API key → Create API key. Free tier.
     SECURITY: In Google Cloud Console → APIs & Credentials → this key →
     Application restrictions → HTTP referrers → allow only
     "bigdawgsdetailingllc.github.io/*". Then Set a quota/spend cap.
     Without those restrictions the key is scrape-able and abusable.
     Powers the "Ask a Detailer" chat bubble at bottom-right.
   ============================================================================ */
const GA4_MEASUREMENT_ID = ''; // e.g. 'G-XXXXXXXXXX'
const META_PIXEL_ID      = ''; // e.g. '1234567890123456'
const GEMINI_API_KEY     = ''; // paste from aistudio.google.com

const P=new URLSearchParams(location.search);
if(P.get('type'))A.type=P.get('type');
if(P.get('src'))A.src=P.get('src');

// INDEPENDENT PACKAGES: Nothing says "Includes everything in X". Each stands on its own.
const AUTO_PKG={
 exp   :{n:'Express Exterior',   p:{car:89,truck:99,van:109},   inc:['Foam wash and hand dry','Wheels and tires cleaned','Windows and door jambs cleaned','Tire dressing applied']},
 decon :{n:'Exterior Decon',     p:{car:149,truck:169,van:189},  inc:['Foam wash and hand dry','Wheels and tires cleaned', 'Decontamination wash to strip old wax and road film', '6-month protective paint sealant']},
 int   :{n:'Complete Interior',  p:{car:129,truck:149,van:169},  inc:['Full interior vacuum including seats and carpet','All hard surfaces wiped down and dressed','Interior windows cleaned','Door panels and center console detailed']},
 intdeep:{n:'Deep Interior Restore',p:{car:249,truck:279,van:309},inc:['Full interior vacuum including seats and carpet','All hard surfaces wiped down and dressed','Carpet and cloth seats shampooed and extracted','Leather cleaned and conditioned','Odor treatment']},
 extrest:{n:'Exterior Restore',p:{car:279,truck:319,van:359},inc:['Foam wash and hand dry', 'Chemical iron removal and clay bar treatment to pull embedded dirt', 'One-step polish for light swirls', 'Trim restoration', '6-month protective paint sealant']},
 std   :{n:'Standard',            p:{car:179,truck:219,van:249},  inc:['Foam wash, hand dry, and wheels cleaned','Full interior vacuum and surface wipe-down','Windows cleaned inside and out','Tire dressing applied']},
 sig   :{n:'Signature',          p:{car:249,truck:299,van:339},  inc:['Foam wash and hand dry', 'Decontamination wash to strip old wax and road film', '6-month protective paint sealant', 'Full interior vacuum and surface wipe-down', 'Interior deep clean and dressing application']},
 elite :{n:'Elite',              p:{car:379,truck:449,van:509},  inc:['Foam wash and hand dry', 'Chemical iron removal and clay bar treatment to pull embedded dirt', 'One-step polish for light swirls', 'Trim restoration', '6-month protective paint sealant', 'Carpet and cloth seats shampooed and extracted','Leather cleaned and conditioned','Engine bay cleaned and dressed']}
};

const CERAMIC_START={auto:399, boat:599, rv:599};

const MAINT_PLANS_BY_TYPE={
 auto:[
  {id:'biweekly', label:'Every 2 weeks',  price:120, note:'Highest freshness. Least buildup between visits.'},
  {id:'monthly',  label:'Monthly',        price:150, note:'The sweet spot for daily drivers.'},
  {id:'quarterly',label:'Every 3 months', price:170, note:'Reset it four times a year. More work per visit.'}
 ],
 boat:[
  {id:'biweekly', label:'Every 2 weeks',  price:250, note:'Highest freshness. Least buildup between trips.'},
  {id:'monthly',  label:'Monthly',        price:300, note:'The sweet spot for a boat that gets used.'},
  {id:'quarterly',label:'Every 3 months', price:450, note:'Reset it four times a year. More work per visit.'}
 ],
 rv:[
  {id:'biweekly', label:'Every 2 weeks',  price:250, note:'Highest freshness. Least buildup between trips.'},
  {id:'monthly',  label:'Monthly',        price:300, note:'The sweet spot for a rig that gets used.'},
  {id:'quarterly',label:'Every 3 months', price:450, note:'Reset it four times a year. More work per visit.'}
 ]
};

const AUTO_SYMPTOMS=[
 {id:'pets',   q:'Lots of pet hair or smells', desc: 'Takes extra brushing and vacuuming to pull out embedded hair.',  add:40, in:1, inc:'Pet hair removal and odor treatment'},
 {id:'trash',  q:'Lots of trash or clutter', desc: 'Takes extra time to bag up belongings and vacuum around things.', add:30, in:1, inc:'Trash and clutter clearing'},
 {id:'lights', q:'Foggy or yellow headlights', desc: 'Needs wet sanding and polishing to clear them up.', add:69, out:1, inc:'Headlight wet sanding and restoration'},
 {id:'trim',   q:'Faded grey plastic trim', desc: 'Needs permanent dye applied to bring back the black look.', add:39, out:1, inc:'Permanent plastic trim dye restoration'},
 {id:'spots',  q:'Water spots on paint or glass', desc: 'Needs an acid wash and light polish to get baked-on spots off.', add:59, out:1, inc:'Hard water spot removal'}
];
/* Marine matrix: exterior level × interior level, priced independently.
   Formula = (BOAT_EXT[e].r * type.e + BOAT_INT[i].r * type.i) * ft * access.mult
   Rates are $/ft, derived from Logan's real quoted jobs. */
const BOAT_EXT=[
 {k:0,n:'Skip it',          d:'Outside is fine.',r:[0,0]},
 {k:1,n:'Wash & Protect',   d:'Still shines fine. Just needs a wash, scum scrub, and spray wax.',r:[8,11]},
 {k:2,n:'Cleaner Wax',      d:'Looks a little dull or stopped beading water. Needs a quick one-step polish.',r:[18,23]},
 {k:3,n:'Polish & Seal',    d:'Dull and hazy on the sun sides. Needs to be polished out to bring the gloss back.',r:[29,35]},
 {k:4,n:'Heavy Oxidation',  d:'Chalk comes off on your hand. Needs heavy compounding to save the gelcoat.',r:[43,53]}
];
const BOAT_INT=[
 {k:0,n:'Skip it',      d:'Inside is fine or you handle it yourself.',r:[0,0]},
 {k:1,n:'Basic Wipe Down',d:'Mostly clean already. Just needs a quick wipe down and vacuum.',r:[6,8]},
 {k:2,n:'Normal Detail',d:'Normal season of use. Seats scrubbed and dressed, floors vacuumed, cupholders cleaned.',r:[12,15]},
 {k:3,n:'Deep Clean',   d:'Mildew spots or set-in stains. Needs heavy scrubbing on the seats or carpet extraction.',r:[20,26]},
 {k:4,n:'Full Restore', d:'Heavy mildew or neglect. Every compartment opened and deep cleaned.',r:[30,38]}
];
const BOAT_TYPES=[
 {id:'pontoon',l:'Pontoon or tritoon',        e:.85, i:1.15},
 {id:'bow',    l:'Bowrider or deck boat',     e:1,   i:1},
 {id:'console',l:'Center console or fishing', e:1,   i:.85},
 {id:'wake',   l:'Wake or surf boat',         e:1,   i:1.12},
 {id:'cuddy',  l:'Cuddy or walkaround',       e:1.05,i:1.22},
 {id:'cruiser',l:'Express or cabin cruiser',  e:1.05,i:1.45},
 {id:'alum',   l:'Aluminum fishing boat',     e:.7,  i:.75}
];
const BOAT_ACCESS=[
 {id:'trailer',l:'On a trailer at my place',     mult:1},
 {id:'lift',   l:'On a lift',                    mult:1.08},
 {id:'slip',   l:'In the water at a slip',      mult:1.10}
];
/* Add-ons render in the symptom-picker AND on the rec as itemized lines below the base package.
   Each is priced by ft, flat, or 'per panel' (charged as a flat range for form simplicity). */
const BOAT_ADDONS=[
 {id:'bimini',    q:'Bimini top needs cleaning', desc:'Scrubbed and sprayed with UV protectant.',         flat:[95,175]},
 {id:'cover',     q:'Boat cover needs cleaning', desc:'Scrubbed, rinsed, and dried out.',                flat:[85,150]},
 {id:'panels',    q:'Clear vinyl windows are cloudy', desc:'Polished out so you can see through them again.',           flat:[100,160]},
 {id:'aft',       q:'Swim platform needs heavy scrub', desc:'For extra algae or stained non-skid decking.',               flat:[75,150]},
 {id:'chrome',    q:'Chrome or stainless needs polish', desc:'Removes water spots and light rust from rails and cleats.', ft:[6,9]},
 {id:'scum',      q:'Heavy algae or scum line', desc:'Needs acid treatment to pull the brown stain off the hull.',            ft:[6,9]},
 {id:'logsAcid',  q:'Pontoons need acid washing', desc:'Strips the algae and leaves a clean, flat silver finish.',           ft:[14,18], onlyStyle:'pontoon'},
 {id:'logsMir',   q:'Pontoons need mirror polishing', desc:'Heavy machine polishing to make them look like chrome.',        ft:[48,72], onlyStyle:'pontoon'},
 {id:'trailerWash',q:'Trailer needs washing', desc:'Wash off road grime and brake dust. Tires dressed.',            flat:[85,150]},
 {id:'engine',    q:'Outboard/Outdrive needs cleaning', desc:'Degreased and dressed to look new.',  flat:[65,120]},
 {id:'ceramicInt',q:'Add ceramic coating to seats', desc:'Real ceramic bond to stop staining and UV fading.', ft:[10,14]}
];
const BOAT_MINIMUM=350;

const RV_BANDS=[{id:'u25',l:'Under 25 ft',ft:22},{id:'r32',l:'26 – 32 ft',ft:29},{id:'r38',l:'33 – 38 ft',ft:36},
 {id:'r45',l:'39 – 45 ft',ft:42},{id:'ro45',l:'Over 45 ft',ft:48,hand:1}];
const RV_TABLE={u25:{wash:[175,225],seal:[225,290],full:[450,600],ox:[650,850]},
 r32:{wash:[200,260],seal:[260,320],full:[560,720],ox:[850,1100]},
 r38:{wash:[240,300],seal:[300,370],full:[680,860],ox:[1050,1350]},
 r45:{wash:[280,340],seal:[350,420],full:[800,1000],ox:[1250,1600]}};
const RV_SYMPTOMS=[
 {id:'awning', q:'Awnings need cleaning', desc:'Rolled out, scrubbed top and bottom, and UV protected.',                   flat:[45,150]},
 {id:'windows',q:'Foggy windows or skylights', desc:'Machine polished to get rid of the haze.',              flat:[75,150]},
 {id:'seals',  q:'Slide-out seals need conditioning', desc:'Conditioning rubber seals so they do not dry rot and leak.',         flat:[75,150]}
];
const MARINAS=['Highport','Grandpappy Point','Catfish Bay','Alberta Creek','Buncombe Creek','Lil Mineral','Big Water','Somewhere else'];

const r5=n=>Math.round(n/5)*5, money=n=>'$'+n.toLocaleString();
const span=r=>r[0]===r[1]?money(r[0]):money(r[0])+' – '+money(r[1]);
const list=a=>a.length===1?a[0]:a.length===2?a[0]+' and '+a[1]:a.slice(0,-1).join(', ')+', and '+a.slice(-1);
const feet=()=>{if(A.type==='boat')return +A.ft||24;const b=RV_BANDS.find(x=>x.id===A.band);return b?b.ft:0;};
const bandObj=()=>A.type==='boat'?{ft:+A.ft||24,hand:(+A.ft||24)>45}:RV_BANDS.find(x=>x.id===A.band);
const sym=()=>A.type==='auto'?AUTO_SYMPTOMS:A.type==='boat'?BOAT_ADDONS.filter(c=>!c.onlyStyle||A.style===c.onlyStyle):RV_SYMPTOMS;
const chosen=()=>sym().filter(c=>A['s_'+c.id]);
function weight(rng,w){const sp=rng[1]-rng[0];return[r5(rng[0]+sp*w[0]),r5(rng[0]+sp*w[1])];}

function recommend(){
  const S=chosen().map(c=>c.id);
  const has=id=>S.includes(id);

  if(A.type==='auto'){
    const cls=A.class||'car';
    const E=+A.ext, I=+A.int;                  
    if(!E&&!I) return {nothing:true};
    let key, why=[];

    if(!E)      key = I<=2 ? 'int' : 'intdeep';                       
    else if(!I) key = E===1?'exp' : E===2?'decon' : 'extrest';        
    else if(E>=3||I>=3) key='elite';
    else if(E===2||I===2) key='sig';
    else key='std';

    let goalMsg = '';
    if (A.goal === 'sale') {
      if (E && I && key !== 'elite') {
        key = 'elite';
        goalMsg = "You're preparing for sale, so we prescribed the Elite package. It includes an Engine Bay detail and machine polish to maximize your resale value.";
      } else if (E && !I && key !== 'extrest') {
        key = 'extrest';
        goalMsg = "You're preparing for sale, so we prescribed the Exterior Restore package to maximize the shine and resale value of your paint.";
      } else if (!E && I && key !== 'intdeep') {
        key = 'intdeep';
        goalMsg = "You're preparing for sale, so we prescribed the Deep Interior Restore to get the cabin looking as new as possible for buyers.";
      } else {
        goalMsg = "This package is perfectly suited to maximize resale value.";
      }
    } else if (A.goal === 'neglect') {
      if (E && I && key !== 'elite') {
        key = 'elite';
        goalMsg = "You mentioned heavy neglect, so we prescribed the full Elite reset to bring everything back to baseline.";
      } else if (E && !I && key !== 'extrest') {
        key = 'extrest';
        goalMsg = "You mentioned heavy neglect, so we prescribed the Exterior Restore to fully reset the paint.";
      } else if (!E && I && key !== 'intdeep') {
        key = 'intdeep';
        goalMsg = "You mentioned heavy neglect, so we prescribed the Deep Interior Restore to pull all the set-in dirt out.";
      } else {
        goalMsg = "This restorative package is exactly what it takes to reverse heavy neglect.";
      }
    } else if (A.goal === 'maint') {
       goalMsg = "Since you're just looking for routine maintenance, we're keeping it simple and cost-effective.";
    }

    let pkg=AUTO_PKG[key], base=pkg.p[cls];
    const addOn=chosen().reduce((a,c)=>a+(c.add||0),0);
    const covered=key==='elite'||key==='intdeep'||key==='extrest';
    let surcharge=covered?Math.round(addOn*0.4):addOn;

    const EW={1:"Paint's fine, just dirty. Straight wash gets it done.",
              2:"Water's not beading anymore, so the old sealant is gone. Wash, decon, sealant. Back to slick and it'll hold for months.",
              3:"Swirls you catch in the sun only come out with a machine polish. That's what bumps this up a tier.",
              4:"Chalky or sat-under-a-tree paint is a full reset. Compound, polish, then seal. No shortcuts."};
    const IW={1:"Inside's basically clean already. Quick refresh and it's set.",
              2:"Normal daily-driver interior. Full vacuum, every surface, windows.",
              3:"Kids-and-dogs interior. The dirt's in the carpet, so extraction is the only thing that pulls it.",
              4:"Something spilled or the smell's set in. Hot water extraction plus an odor treatment handles both, already priced in."};
    
    if (goalMsg) why.push(goalMsg);
    if(E) why.push(EW[E]); else why.push("Outside is fine, so nothing out there gets touched. Not charging for it.");
    if(I) why.push(IW[I]); else why.push("Inside is fine, so this is exterior only.");
    let finalInc = [...pkg.inc];
    const heavy=chosen().filter(c=>c.add>0);
    if(heavy.length) {
       heavy.forEach(c => {
         if (c.inc) finalInc.push(c.inc);
       });
    }

    const LADDER={exp:'decon',decon:'extrest',int:'intdeep',std:'sig',sig:'elite'};
    const altMap={std:{k:'sig'},sig:{k:'elite'},
                  int:{k:'intdeep'},
                  exp:{k:'decon'},decon:{k:'extrest'}};
    const UPGRADE_EXTRAS={
      std:['Decontamination wash to strip old wax and road film', '6-month protective paint sealant', 'Interior deep clean and dressing application'],
      sig:['Chemical iron removal and clay bar treatment to pull embedded dirt', 'One-step polish for light swirls', 'Trim restoration', 'Carpet and cloth seats shampooed and extracted','Leather cleaned and conditioned','Engine bay cleaned and dressed'],
      int:['Carpet and cloth seats shampooed and extracted','Leather cleaned and conditioned','Odor treatment'],
      exp:['Decontamination wash to strip old wax and road film', '6-month protective paint sealant'],
      decon:['Chemical iron removal and clay bar treatment to pull embedded dirt', 'One-step polish for light swirls', 'Trim restoration']
    };
    let total=base+surcharge, crossover=null;
    const up=LADDER[key];
    if(up&&total+60>=AUTO_PKG[up].p[cls]&&AUTO_PKG[up].p[cls]>total){
      crossover={from:pkg.n,was:total};
      key=up; pkg=AUTO_PKG[up]; base=pkg.p[cls]; surcharge=0; total=base;
    }
    const alt=altMap[key];
    return {key,name:pkg.n,inc:finalInc,exact:true,price:[total,total],base,surcharge,why,crossover,
      alt:alt?{k:alt.k, n:AUTO_PKG[alt.k].n, p:money(AUTO_PKG[alt.k].p[cls]), extras:UPGRADE_EXTRAS[key]||[]}:null,
      ceramic:(key==='elite'||key==='sig'||key==='extrest')&&E<4,
      ceramicUpsell:(key==='elite'||key==='intdeep'||key==='extrest'),
      correction:E===4, spread:0};
  }

  if(A.type==='boat'){
    const ft=feet(); if(ft>45) return {hand:'Over 45 feet is priced by hand every time. Too much variation to put a number on it from a form.'};
    const t = BOAT_TYPES.find(x=>x.id===A.style) || BOAT_TYPES[1];
    const ac= BOAT_ACCESS.find(x=>x.id===A.lives) || BOAT_ACCESS[0];
    const e = +A.hull|0;   // 0-4 exterior level
    const i = +A.bint|0;   // 0-4 interior level
    if(!e && !i) return {nothing:true};

    const baseLo = (BOAT_EXT[e].r[0]*t.e + BOAT_INT[i].r[0]*t.i) * ft * ac.mult;
    const baseHi = (BOAT_EXT[e].r[1]*t.e + BOAT_INT[i].r[1]*t.i) * ft * ac.mult;

    // Itemized add-ons — kept as a separate list for the receipt-style render, NOT folded into totals silently
    const picked = chosen();  // sym() filters BOAT_ADDONS by boat style
    const items = picked.map(c => {
      if(c.ft)   return {n:c.q, lo:r5(c.ft[0]*ft),   hi:r5(c.ft[1]*ft)};
      if(c.flat) return {n:c.q, lo:c.flat[0],        hi:c.flat[1]};
      return {n:c.q, lo:0, hi:0};
    });
    const addLo = items.reduce((s,x)=>s+x.lo,0);
    const addHi = items.reduce((s,x)=>s+x.hi,0);
    let lo = Math.max(BOAT_MINIMUM, r5(baseLo)+addLo);
    let hi = Math.max(BOAT_MINIMUM, r5(baseHi)+addHi);

    const name = (e ? BOAT_EXT[e].n : '') + (e && i ? ' + ' : '') + (i ? BOAT_INT[i].n : '');
    const why = [];
    if(e) why.push(BOAT_EXT[e].d); else why.push("Outside is fine. Not touching it, not charging for it.");
    if(i) why.push(BOAT_INT[i].d); else why.push("Inside is fine, so this one is exterior only.");
    if(A.lives==='slip') why.push("Working it in the slip means everything happens off the dock. Slower than a trailer, and it's priced in — no day-of surprises.");

    const inc = [];
    if(e) inc.push(BOAT_EXT[e].n+' — exterior treatment at $'+BOAT_EXT[e].r[0]+'–$'+BOAT_EXT[e].r[1]+'/ft');
    if(i) inc.push(BOAT_INT[i].n+' — interior treatment at $'+BOAT_INT[i].r[0]+'–$'+BOAT_INT[i].r[1]+'/ft');

    // Upgrade card: bump exterior first (bigger dollar delta), then interior; null = top of ladder → ceramic
    let alt=null;
    if(e && e<4){
      const eu=e+1;
      const uLo=r5((BOAT_EXT[eu].r[0]*t.e + BOAT_INT[i].r[0]*t.i)*ft*ac.mult)+addLo;
      const uHi=r5((BOAT_EXT[eu].r[1]*t.e + BOAT_INT[i].r[1]*t.i)*ft*ac.mult)+addHi;
      alt={k:'e'+eu, n:BOAT_EXT[eu].n+(i?' + '+BOAT_INT[i].n:''), p:span([Math.max(BOAT_MINIMUM,uLo),Math.max(BOAT_MINIMUM,uHi)]),
           extras:[BOAT_EXT[eu].n+' — '+BOAT_EXT[eu].d]};
    } else if(i && i<4){
      const iu=i+1;
      const uLo=r5((BOAT_EXT[e].r[0]*t.e + BOAT_INT[iu].r[0]*t.i)*ft*ac.mult)+addLo;
      const uHi=r5((BOAT_EXT[e].r[1]*t.e + BOAT_INT[iu].r[1]*t.i)*ft*ac.mult)+addHi;
      alt={k:'i'+iu, n:(e?BOAT_EXT[e].n+' + ':'')+BOAT_INT[iu].n, p:span([Math.max(BOAT_MINIMUM,uLo),Math.max(BOAT_MINIMUM,uHi)]),
           extras:[BOAT_INT[iu].n+' — '+BOAT_INT[iu].d]};
    }

    const topOfLadder = (e===4 && (i===0||i===4)) || (e===0 && i===4);

    return {
      key:'boatE'+e+'I'+i, name, inc, why,
      exact:false, price:[lo,hi],
      items, baseLo:r5(baseLo), baseHi:r5(baseHi),
      alt,
      ceramic: e===4,
      ceramicUpsell: topOfLadder,
      ft,
      spread: baseHi>0 ? Math.round((baseHi/baseLo-1)*100) : 0,
      whyRange: e===4 ? "Some hulls come back in two passes. Some take four. That's the whole spread."
              : e===3 ? "Where it lands depends on how the gelcoat responds to the first pass."
              : i>=3  ? "Depends what's set into the vinyl vs. what's sitting on top of it."
              :         "The spread just covers how much is actually on it."
    };
  }

  if(A.type==='rv'){
    const b=bandObj(); if(b&&b.hand) return {hand:'Over 45 feet is priced by hand. Too much variation to put a number on it from a form.'};
    const row=RV_TABLE[A.band], cond=A.cond;
    const key = cond==='film'?'seal':cond==='flat'?'full':cond==='chalk'?'ox':'seal';
    const name={seal:'Wash and Seal',full:'Full Exterior Detail',ox:'Oxidation Removal'}[key];
    let r=[...row[key]];
    const roof = A.roof!=='recent';
    if(roof){const p=feet()>30?225:175;r=[r[0]+p,r[1]+p];}
    chosen().forEach(c=>{ if(c.ft)r=[r[0]+r5(c.ft[0]*feet()),r[1]+r5(c.ft[1]*feet())];
                          else if(c.flat)r=[r[0]+c.flat[0],r[1]+c.flat[1]]; });
    const why=[];
    if(key==='seal')why.push("Sidewalls are carrying road film and bugs. Wash and seal so the next one comes off easier — that's the whole job.");
    if(key==='full')why.push("Sidewalls have gone flat. Wash, decon, machine polish, then seal. This is the stage where the gloss still comes back easy.");
    if(key==='ox')  why.push("Chalky sidewalls means the clear coat is oxidized. Compound, polish, then seal — multi-step machine work. Over 35 feet it stretches to two days.");
    if(A.roof==='streaks') why.push("Those streaks are coming off the roof, not the sidewalls. Doing the sides without the roof means they're back by fall — so the roof is in the price.");
    else if(A.roof==='old')why.push("A year or more without a roof cleaning is where the streaks and the seal problems start. Roof is in the price, and I'll tell you what the seals look like while I'm up there.");
    else if(A.roof==='idk')why.push("Most people never get up there. I will — it's in the price, and you'll get told straight what the seals look like.");
    else                   why.push("Roof was done recently, so it's left off and left off the bill.");
    const flagged=chosen().map(c=>c.q.toLowerCase());
    if(flagged.length) why.push("You flagged "+list(flagged)+". Priced in.");
    const RV_ALT={seal:'full', full:'ox'};
    const RV_EXTRAS={
      seal:['Full decontamination pass before polish','Machine polish on the sidewalls to bring back gloss','Wheels and wells cleaned'],
      full:['Full compound + polish + seal, not single-pass','Oxidation cut off the clear coat']
    };
    const rAltKey=RV_ALT[key];
    let rAlt=null;
    if(rAltKey){
      const rAltRng=[...row[rAltKey]];
      if(roof){const p=feet()>30?225:175; rAltRng[0]+=p; rAltRng[1]+=p;}
      chosen().forEach(c=>{ if(c.ft){rAltRng[0]+=r5(c.ft[0]*feet());rAltRng[1]+=r5(c.ft[1]*feet());}
                            else if(c.flat){rAltRng[0]+=c.flat[0];rAltRng[1]+=c.flat[1];}});
      const rAltName={seal:'Wash and Seal', full:'Full Exterior Detail', ox:'Oxidation Removal'}[rAltKey];
      rAlt={k:rAltKey, n:rAltName, p:span([r5(rAltRng[0]),r5(rAltRng[1])]), extras:RV_EXTRAS[key]||[]};
    }
    return {key,name,inc:rvInc(key,roof),exact:false,price:[r5(r[0]),r5(r[1])],why,
      alt:rAlt,
      ceramic:(key==='full'||key==='ox'),
      ceramicUpsell:(key==='ox'),
      spread:Math.round((r[1]/r[0]-1)*100),
      whyRange: key==='ox'?"Some sidewalls come back in two passes. Some take four.":
                key==='full'?"Depends how much gloss is left to bring back.":
                             "The spread covers road film and bug load."};
  }
  return {hand:'Multiple vehicles get a real proposal, not a form price.'};
}

function boatInc(k,want){
  const base={wash:['Full wash, hull and topside','Waterline scrub','Vinyl wiped down','Spray sealant on the gelcoat'],
   L1:['Wash and decontamination','Cleaner wax by machine','Metal polished','Vinyl cleaned and conditioned'],
   L2:['Wash and decontamination','Machine polish, single stage','Gelcoat sealed','Metal polished','Vinyl cleaned and conditioned'],
   L3:['Wash and decontamination','Compound, then polish, then seal','Oxidation removed to bare gloss','Metal polished','Vinyl cleaned and conditioned'],
   int:['Every surface vacuumed and wiped','Vinyl cleaned and conditioned','Carpet or snap-in flooring cleaned','Lockers, helm, and cupholders']}[k]||[];
  return want==='both'&&k!=='int'?base.concat(['Full interior detail included']):base;
}
function rvInc(k,roof){
  const base={seal:['Sidewalls, front cap, and rear washed','Bugs removed from the cap','Windows cleaned','Spray sealant on the sidewalls'],
   full:['Wash and decontamination','Machine polish on the sidewalls','Sealant applied','Wheels and wells cleaned'],
   ox:['Wash and decontamination','Compound, then polish, then seal','Oxidation removed','Wheels and wells cleaned']}[k]||[];
  return roof?base.concat(['Roof washed and conditioned','Seal condition reported back to you']):base;
}

function outcome(){
  const R=recommend();
  const rule=(n,t,r)=>{fired={n,t,r};return r;};
  if(A.type==='fleet')            return rule(1,'Fleet — always a real proposal','quote');
  if(R.hand)                      return rule(2,'Over max length','quote');
  if(A.type==='auto'&&R.correction)return rule(3,'Paint correction — needs eyes on the panel','quote');
  if(A.type==='auto')             return rule(4,'Auto — price is exact','book');
  if(A.type==='boat'&&R.key==='wash'&&feet()<31&&A.lives==='trailer')
                                  return rule(5,'Boat wash, '+feet()+' ft, on a trailer','book');
  if(A.type==='rv'&&R.key==='seal'&&feet()<33)
                                  return rule(6,'RV wash and seal, '+feet()+' ft','book');
  return rule(7,'Range is wide enough that it needs eyes on it','quote');
}

function buildSteps(){
  if(!A.type) return ['type'];
  if(A.type==='fleet') return ['type','f_count','f_kind','f_freq','contact','outcome'];
  if(A.type==='auto')  return ['type','a_class','a_goal','a_ext','a_int','symptoms','rec','contact','outcome'];
  const over=()=>{const b=bandObj();return b&&b.hand;};
  if(A.type==='boat'){
    const s=['type','b_len'];
    if(over()) return s.concat(['rec','contact','outcome']);   
    return s.concat(['b_style','b_lives','b_hull','b_int','symptoms','rec','contact','outcome']);
  }
  if(A.type==='rv'){
    const s=['type','r_len'];
    if(over()) return s.concat(['rec','contact','outcome']);
    return s.concat(['r_rig','r_cond','r_roof','symptoms','rec','contact','outcome']);
  }
  return ['type'];
}

const T={
type:{h:'What are we working on?',k:'type',o:[
  {v:'auto',l:'Car, truck, or SUV'},{v:'boat',l:'Boat or pontoon'},
  {v:'rv',l:'RV, camper, or travel trailer'},{v:'fleet',l:'More than one vehicle'}]},

a_class:{h:'Which one?',k:'class',o:[
  {v:'car',l:'Car or small SUV'},{v:'truck',l:'Truck or large SUV'},{v:'van',l:'Van or three-row'}]},
a_goal:{h:'What is your primary goal?',sub:'This helps me prescribe the exact package you actually need.',k:'goal',o:[
  {v:'maint',l:'Routine Maintenance',s:'Just needs a good clean to keep it looking sharp'},
  {v:'sale',l:'Preparing for Sale',s:'I want to maximize resale value'},
  {v:'neglect',l:'Restoring Heavy Neglect',s:'It has been a while and needs a major reset'}
]},
a_ext:{h:'How does the paint look?',sub:'Walk out to it dry and look down the side. Whichever is closest.',k:'ext',o:[
  {v:'1',l:'Looks good. Just dirty.',s:'Still glossy, water beads when it rains'},
  {v:'2',l:'Clean, but water stopped beading',s:'Protection has worn off'},
  {v:'3',l:'Light swirls and scratches',s:'You mostly see them in direct sun'},
  {v:'4',l:'Dull, faded, or been sitting under a tree',s:'Lost its gloss, maybe sap or spots baked in'},
  {v:'0',l:'Nothing wrong with it',s:'Leave the outside alone'}]},
a_int:{h:'How does the inside look?',sub:'Same idea. Straight answer, straight price.',k:'int',o:[
  {v:'1',l:'Clean. Just needs a refresh.',s:'Kept up, wiped down regularly'},
  {v:'2',l:'Normal lived-in',s:'Crumbs, dust, a few spots'},
  {v:'3',l:'It gets used hard',s:'Kids, dogs, or a work truck'},
  {v:'4',l:'Something spilled and set in',s:'Stains, or it smells'},
  {v:'0',l:'Nothing wrong with it',s:'Leave the inside alone'}]},

b_len:{h:'How long is it?',sub:'Slide to the closest foot. Over 45 ft is priced by hand — call for anything bigger.',k:'ft',slider:true},
b_style:{h:'What kind of boat?',k:'style',o:BOAT_TYPES.map(b=>({v:b.id,l:b.l}))},
b_lives:{h:'Where does it live?',k:'lives',o:BOAT_ACCESS.map(a=>({v:a.id,l:a.l}))},
b_hull:{h:'Walk up to it dry. How does the hull look?',
 sub:'This is the answer that moves the price the most, so take a second on it.',k:'hull',o:[
  {v:'1',l:'It shines. It is just dirty.',s:'Water still beads when it rains'},
  {v:'2',l:'Shines, but water stopped beading',s:'Protection has worn off'},
  {v:'3',l:'Dull and hazy on the sunny sides',s:'Lost its depth but still smooth'},
  {v:'4',l:'Chalky. It comes off on my hand.',s:'Faded and no longer glossy'},
  {v:'0',l:'Nothing wrong with it',s:'Leave the outside alone'}]},
b_int:{h:'How does the inside look?',k:'bint',o:[
  {v:'1',l:'Just needs wiped down',s:'Kept covered, used lightly'},
  {v:'2',l:'Been out on it all season',s:'Dirty, sunscreen, lake water, drinks'},
  {v:'3',l:'Mildew spots or stains in the vinyl',s:'Set in, not wiping off'},
  {v:'4',l:'Everything opens — restore level',s:'Cubbies, lockers, head, galley, vinyl sealed'},
  {v:'0',l:'Nothing wrong with it',s:'Leave the inside alone'}]},

r_len:{h:'How long is it?',k:'band',o:RV_BANDS.map(b=>({v:b.id,l:b.l}))},
r_rig:{h:'What kind of rig?',k:'rig',o:[
  {v:'tt',l:'Travel trailer'},{v:'fw',l:'Fifth wheel'},{v:'a',l:'Class A motorhome'},
  {v:'c',l:'Class C motorhome'},{v:'b',l:'Class B or camper van'},{v:'th',l:'Toy hauler'}]},
r_cond:{h:'How do the sidewalls look?',sub:'This is the answer that sets the price.',k:'cond',o:[
  {v:'film', l:'Fine. Road film and bugs.',s:'Still glossy underneath'},
  {v:'flat', l:'Flat. Lost the shine.',s:'Clean but no depth left'},
  {v:'chalk',l:'Chalky. It comes off on my hand.',s:'Oxidized'}]},
r_roof:{h:'What is going on with the roof?',
 sub:'Streaks down the sides almost always start up top.',k:'roof',o:[
  {v:'streaks',l:'Black streaks running down the sides'},
  {v:'old',l:'Have not been up there in over a year'},
  {v:'idk',l:'No idea. I do not get up there.'},
  {v:'recent',l:'It was cleaned not long ago'}]},

f_count:{h:'How many vehicles?',k:'fcount',o:[
  {v:'2-5',l:'2 – 5'},{v:'6-15',l:'6 – 15'},{v:'16-40',l:'16 – 40'},{v:'40+',l:'40 or more'}]},
f_kind:{h:'What kind?',k:'fkind',o:[
  {v:'pickups',l:'Pickups and vans'},{v:'box',l:'Box trucks'},{v:'heavy',l:'Heavy equipment'},
  {v:'dealer',l:'Dealership inventory'},{v:'mixed',l:'Mixed'}]},
f_freq:{h:'How often?',k:'ffreq',o:[
  {v:'once',l:'One time'},{v:'month',l:'Monthly'},{v:'2wk',l:'Every two weeks'},{v:'wk',l:'Weekly'}]}
};

function render(preserveScroll){
  saveState();
  const steps=buildSteps(); if(idx>=steps.length)idx=steps.length-1;
  const id=steps[idx]; let h='<div class="step">';
  const scrollY = preserveScroll ? window.scrollY : 0;
  const nav = document.getElementById('bottomNav');
  const backArrow = document.getElementById('backArrow');

  if(id !== 'outcome') {
    const checkSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6L9 17l-5-5"/></svg>';
    h+=`<div class="trust-strip" style="flex-wrap: wrap; justify-content: center; gap: 12px; margin-bottom: 24px; text-align: center;">
      <div class="trust-item">${checkSvg} 5.0 Rated</div>
      <div class="trust-item">${checkSvg} Licensed & Insured</div>
      <div class="trust-item">${checkSvg} Southern Oklahoma & North Texas</div>
    </div>`;
  }

  if(id==='symptoms')      h+=scrSymptoms();
  else if(id==='rec')      h+=scrRec();
  else if(id==='contact')  h+=scrContact();
  else if(id==='outcome')  h+=scrOutcome();
  else{
    const c=T[id];
    h+=`<h1>${c.h}</h1>`+(c.sub?`<div class="sub">${c.sub}</div>`:'');
    if(c.slider){
      if(A[c.k]==null) A[c.k]=24;
      const v=+A[c.k];
      h+=`<div class="slider-wrap">
            <div class="slider-val">${v} ft</div>
            <input type="range" min="16" max="46" value="${v}" oninput="setFt(this.value)" class="slider">
            <div class="slider-marks"><span>16 ft</span><span>30 ft</span><span>45+ ft</span></div>
          </div>`;
    } else {
      c.o.forEach(o=>{h+=`<button class="opt${A[c.k]===o.v?' sel':''}" onclick="pick('${c.k}','${o.v}')">
        ${o.l}${o.s?`<small>${o.s}</small>`:''}</button>`;});
    }
    if (idx === 0) {
      h += `<div style="margin-top: 40px; padding: 20px; background: var(--panel); border: 1px solid var(--line); border-radius: 8px;">
        <h3 style="font-family:'Big Shoulders Display'; font-size:22px; color:var(--ink); margin-bottom:8px;">Need assistance instead?</h3>
        <p style="color:var(--dim); font-size:14px; margin-bottom:16px;">Skip the test. Leave your info and we'll reach out directly.</p>
        <input type="text" id="assistName" placeholder="Name" style="width:100%; margin-bottom:10px; padding:12px; border-radius:6px; border:1px solid var(--line); background:var(--bg); color:var(--cream); font-family:inherit; font-size:16px;">
        <input type="tel" id="assistPhone" placeholder="Phone" style="width:100%; margin-bottom:12px; padding:12px; border-radius:6px; border:1px solid var(--line); background:var(--bg); color:var(--cream); font-family:inherit; font-size:16px;">
        <button onclick="submitAssist()" style="width:100%; background:var(--gold); color:var(--ink); padding:14px; border:none; border-radius:6px; font-weight:700; font-family:'Big Shoulders Display'; font-size:20px; letter-spacing:0.5px; cursor:pointer; transition:.15s ease;">Request Assistance</button>
      </div>`;
    }
  }
  h+='</div>';
  document.getElementById('screen').innerHTML=h;
  const pct = Math.min(100, Math.round(((idx + 1) / steps.length) * 100));
  let barPct = pct;
  if (id === 'outcome') barPct = 100;
  else if (id === 'contact') barPct = 95;
  else if (id === 'rec') barPct = 90;
  else barPct = Math.min(88, Math.max(15, pct));

  document.getElementById('bar').style.width = barPct + '%';

  let crumbHtml = '';
  if (id === 'outcome') {
    crumbHtml = `<div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
      <span><strong style="color:#22c55e;letter-spacing:0.5px;">BOOKING CONFIRMED</strong></span>
      <span style="background:rgba(34,197,94,0.18);color:#22c55e;padding:2px 8px;border-radius:10px;font-weight:700;font-size:11px;letter-spacing:0.5px;">100% COMPLETE</span>
    </div>`;
  } else {
    crumbHtml = `<div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
      <span><strong style="color:var(--gold);letter-spacing:0.5px;">YOU'RE THIS CLOSE TO GREATNESS!</strong></span>
      <span style="background:rgba(234,179,8,0.18);color:var(--gold);padding:2px 8px;border-radius:10px;font-weight:700;font-size:11px;letter-spacing:0.5px;">${barPct}%</span>
    </div>`;
  }
  document.getElementById('crumb').innerHTML = crumbHtml;
  
  if (backArrow) {
    backArrow.style.display = (idx > 0 && id !== 'outcome') ? 'flex' : 'none';
  }
  
  const nx=document.getElementById('next');
  nx.disabled=!canAdvance(id);
  
  const ct = document.getElementById('chatToggle');
  const cw = document.getElementById('chatWidget');

  // Only show the bottom navigation on screens that require multi-selection or typing.
  // Single-choice questions (and the rec/outcome screens) hide the nav bar for auto-advance.
  if(id === 'symptoms' || id === 'contact' || (T[id] && T[id].slider)) {
      nav.style.display = 'block';
      if(ct) ct.style.bottom = '140px';
      if(cw) cw.style.bottom = '185px';
  } else {
      nav.style.display = 'none';
      if(ct) ct.style.bottom = '24px';
      if(cw) cw.style.bottom = '70px';
  }

  nx.textContent = id==='symptoms'?(chosen().length?'Continue':'None of these apply')
    : id==='contact'?'Submit Booking Request':'Continue';
    
  if(preserveScroll) window.scrollTo(0, scrollY); else window.scrollTo(0,0);
}

function prev(){
  if(idx > 0) {
    idx--;
    saveState();
    render();
  }
}

function handlePhotos(input) {
    if(input.files && input.files.length > 0) {
        A.photosCount = (A.photosCount || 0) + input.files.length;
        const el = document.getElementById('photoStatus');
        if(el) el.textContent = A.photosCount + ' photo(s) attached ✓';
        saveState();
    }
}

function scrSymptoms(){
  const L=sym();
  let h=`<h1>Anything on this list?</h1>
   <div class="sub">Check whatever applies. These options dictate the exact chemical and equipment setup required for your service, so letting us know now ensures a flawless result.</div>`;
  L.forEach(c=>{const on=A['s_'+c.id];
    h+=`<button class="opt${on?' sel':''}" onclick="tog('${c.id}')" style="padding-top:14px; padding-bottom:14px;">
      <span class="chk"><span class="box">${on?'✓':''}</span>
      <span style="display:block; margin-top:-2px; text-align:left;">
        <span style="display:block; font-weight:700; font-size:16px; letter-spacing:-0.1px;">${c.q}</span>
        ${c.desc ? `<small style="display:block; margin-top:4px;">${c.desc}</small>` : ''}
      </span></span></button>`;});

  h+=`<div style="margin-top:20px; text-align:center;">
    <label style="cursor:pointer; display:inline-flex; align-items:center; gap:8px; color:var(--dim); font-size:14px; transition:.15s ease;">
      <div style="width:32px; height:32px; border-radius:50%; background:var(--panel); border:1px solid var(--line); display:flex; align-items:center; justify-content:center; color:var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,0.04);">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14m-7-7h14"/></svg>
      </div>
      <span style="font-weight:600;">Add photos (optional)</span>
      <input type="file" accept="image/*" multiple style="display:none;" onchange="handlePhotos(this)">
    </label>
    <div id="photoStatus" style="font-size:12px; color:var(--gold); font-family:'IBM Plex Mono'; margin-top:8px; font-weight:600;">${A.photosCount ? A.photosCount + ' photo(s) attached' : ''}</div>
  </div>`;

  return h;
}

function pickPkg(pkgName, pkgPrice) {
    A.finalPkgName = pkgName;
    A.originalPrice = pkgPrice;
    A.finalPrice = A.maint ? discountedPrice(pkgPrice) : pkgPrice;
    A.maintDiscount = A.maint ? 0.10 : 0;
    next();
}

function toggleMaint(on) {
    A.maint = on;
    if(on && !A.maintPlan) {
        const plans = MAINT_PLANS_BY_TYPE[A.type] || MAINT_PLANS_BY_TYPE.auto;
        if(plans && plans.length > 0) A.maintPlan = plans[0].id;
    }
    if(!on) A.maintPlan = null;
    render(true);
}

function pickMaint(id) {
    A.maintPlan = id;
    render(true);
}

function formatRecPrice(priceStr, isMaint){
  if(!isMaint || !priceStr || priceStr === 'TBD' || String(priceStr).toLowerCase().includes('quoted')) {
    return priceStr;
  }
  const discounted = discountedPrice(priceStr);
  if(discounted === priceStr) return priceStr;
  return `<span style="text-decoration:line-through;opacity:0.5;font-size:0.75em;margin-right:6px;">${priceStr}</span><span style="color:var(--gold);font-weight:700;">${discounted}</span> <span style="font-size:12px;color:var(--gold);font-weight:700;display:inline-block;margin-left:4px;background:rgba(234,179,8,0.15);padding:2px 6px;border-radius:4px;vertical-align:middle;letter-spacing:0.3px;">10% OFF APPLIED</span>`;
}

function scrRec(){
  const R=recommend();
  if(R.nothing) return `<h1>Then you don't need me yet</h1>
    <div class="sub">You told me nothing's wrong inside or out. I'm not going to invent a reason to take your money.</div>
    <div class="flag"><b>Refresh the page to start over</b> if something actually is bugging you — pick the closest option and I'll price it.</div>`;
  if(R.hand) return `<h1>This one I price by hand</h1><div class="sub">${R.hand}</div>
    <div class="flag"><b>Why no number</b>Putting a made-up range on this would waste your time and mine. Give me your details on the next screen and I'll get you a real number in writing today.</div>
    <button class="btn-book" onclick="pickPkg('Custom Hand Quote', 'TBD')">Continue to Details</button>`;
    
  let h=`<div class="rec"><div class="top">
    <div class="eyebrow">Pro's Recommendation</div>
    <div class="name">${R.name.toUpperCase()}</div>
    <div style="font-family:'IBM Plex Mono'; font-size:11px; color:var(--dim); text-transform:uppercase; font-weight:600; letter-spacing:1px; margin-top:20px; margin-bottom:-4px;">Estimated Price</div>
    <div class="price">${formatRecPrice(span(R.price), A.maint)}</div>
   </div><div class="body">`;
   
  R.why.forEach(p=>h+=`<p>${p}</p>`);
  h+=`<ul class="inc">`+R.inc.map(i=>`<li>${i}</li>`).join('')+`</ul>`;

  // Boat: receipt-style breakdown when add-ons are stacked on top of the base package
  if(A.type==='boat' && R.items && R.items.length) {
    h+=`<div class="line-items">
          <div class="li-row"><span>${R.name||'Base package'}</span><span>${span([R.baseLo,R.baseHi])}</span></div>`;
    R.items.forEach(x => {
      const p = x.hi===x.lo ? money(x.lo) : money(x.lo)+' – '+money(x.hi);
      h+=`<div class="li-row"><span>+ ${x.n}</span><span>+${p}</span></div>`;
    });
    h+=`  <div class="li-row total"><span>Estimated Price</span><span>${formatRecPrice(span(R.price), A.maint)}</span></div>
        </div>`;
  }

  // Main Book Button
  const bookPriceDisplay = A.maint ? discountedPrice(span(R.price)) : span(R.price);
  h+=`<button class="btn-book" style="margin-top:20px;" onclick="pickPkg('${R.name}', '${span(R.price)}')">Book ${R.name} Now (${bookPriceDisplay})</button>`;
  h+=`</div></div>`;
  
  if(R.correction) h+=`<div class="flag"><b>One thing</b>
    Scratches and swirls are the one thing I won't price off a form. How much comes out depends on how thick the clear coat is, and I can't see that from here. I'll look at it in person and tell you straight what will and won't come out.</div>`;
    
  // Second card: upgrade path (mid-ladder) OR ceramic upsell (top of ladder). Never both.
  if(R.alt) {
      const altBookDisplay = A.maint ? discountedPrice(R.alt.p) : R.alt.p;
      h+=`<div class="alt">
            <b>Level Up</b>
            <div class="alt-name">${R.alt.n}</div>
            <span class="r">${formatRecPrice(R.alt.p, A.maint)}</span>
            <p style="color:var(--cream);font-size:14px;margin-bottom:12px">
              Want the whole thing? Step up to ${R.alt.n} — everything above, plus more.
            </p>
            <p style="color:var(--ink);font-weight:600;font-size:14px;margin-top:16px;">Everything in ${R.name}:</p>
            <ul class="inc" style="margin-top:6px; margin-bottom:12px;">`;
      R.inc.forEach(i => { h+= `<li>${i}</li>`; });
      h+=`</ul>`;

      if(R.alt.extras && R.alt.extras.length > 0) {
          h+= `<p style="color:var(--gold);font-weight:600;font-size:14px;margin-top:14px;">You also get:</p>
               <ul class="extras-list">`;
          R.alt.extras.forEach(i => { h+= `<li>${i}</li>`; });
          h+= `</ul>`;
      }

      h+=`<button class="btn-book alt-book" onclick="pickPkg('${R.alt.n}', '${R.alt.p}')">Upgrade to ${R.alt.n} (${altBookDisplay})</button>
          </div>`;
  } else if(R.ceramicUpsell) {
      const priceLabel = A.type==='boat'
        ? ('Starting at '+span([r5(45*R.ft), r5(65*R.ft)]))
        : ('Starting at '+money(CERAMIC_START[A.type]));
      const pitch = A.type==='boat'
        ? "Already going top tier — might as well protect the gelcoat while I'm on it. Ceramic keeps it slick and beading for seasons, not weeks. Final price depends on the gelcoat, so I'll quote it in person."
        : "Already going top tier — might as well lock in the paint while I'm on it. Ceramic keeps it slick and beading for years, not weeks. Final price depends on the paint, so I'll quote it in person.";
      h+=`<div class="alt">
            <b>Lock It In</b>
            <div class="alt-name">Ceramic Coating</div>
            <span class="r">${priceLabel}</span>
            <p style="color:var(--cream);font-size:14px;margin-bottom:12px">
              ${pitch}
            </p>
            <ul class="extras-list">
              <li>Real protection that lasts years, not weeks like a spray sealant</li>
              <li>Water and dirt slide off — washes take half the time</li>
              <li>Blocks UV and chemicals so the color holds</li>
            </ul>
            <button class="btn-book alt-book" onclick="pickPkg('${R.name} + Ceramic Coating', 'Quoted in person')">Add Ceramic Coating</button>
          </div>`;
  }

  // Maintenance plan checkbox — every rec, all vehicle types
  h+=`<div class="maint" style="${A.maint?'border-color:var(--gold);background:rgba(234,179,8,0.06);':''}">
        <label class="maint-toggle" style="cursor:pointer;display:flex;align-items:center;gap:10px;">
          <input type="checkbox" ${A.maint?'checked':''} onchange="toggleMaint(this.checked)" style="width:20px;height:20px;accent-color:var(--gold);">
          <span>Want me to keep it this clean? <b style="color:var(--gold);">Save 10% today</b> when you set up a maintenance plan.</span>
        </label>`;
  if(A.maint) {
      h+=`<div class="maint-body" style="margin-top:12px;">
            <div style="color:var(--gold);font-weight:700;font-size:13px;margin-bottom:10px;padding:6px 10px;background:rgba(234,179,8,0.12);border-radius:6px;display:inline-block;">
              ✓ 10% maintenance discount applied to your detail price above!
            </div>
            <p>Pick how often. Less often = more buildup between visits, so per-visit price steps up.</p>`;
      (MAINT_PLANS_BY_TYPE[A.type]||MAINT_PLANS_BY_TYPE.auto).forEach(p => {
          h+=`<label class="maint-opt ${A.maintPlan===p.id?'sel':''}">
                <input type="radio" name="maintPlan" value="${p.id}" ${A.maintPlan===p.id?'checked':''} onchange="pickMaint('${p.id}')">
                <span class="maint-opt-body">
                  <span class="maint-opt-top"><b>${p.label}</b><span class="maint-opt-price">${money(p.price)} per visit</span></span>
                  <span class="maint-opt-note">${p.note}</span>
                </span>
              </label>`;
      });
      h+=`</div>`;
  }
  h+=`</div>`;

  return h;
}

function scrContact(){
  const o=outcome();
  let h=`<h1>Where and when</h1>
   <div class="sub">Lock in your day, time, and where the vehicle sits.</div>
   
   <div class="two">
       <div>
           <label class="fl">Preferred Date</label>
           <input type="date" value="${A.date||''}" onchange="A.date=this.value;paint()" required>
       </div>
       <div>
           <label class="fl">Preferred Time</label>
           <input type="time" value="${A.time||''}" onchange="A.time=this.value;paint()" required>
       </div>
   </div>

   <div class="two">
       <div>
           <label class="fl">First Name</label>
           <input type="text" value="${A.firstname||''}" oninput="A.firstname=this.value;A.name=(A.firstname||'')+' '+(A.lastname||'');paint()">
       </div>
       <div>
           <label class="fl">Last Name</label>
           <input type="text" value="${A.lastname||''}" oninput="A.lastname=this.value;A.name=(A.firstname||'')+' '+(A.lastname||'');paint()">
       </div>
   </div>
   <label class="fl">Phone</label><input type="tel" value="${A.phone||''}" oninput="A.phone=this.value;paint()">
   <label class="fl">Email</label><input type="email" value="${A.email||''}" oninput="A.email=this.value;paint()">
   <label class="fl">${A.type==='boat'&&A.lives==='slip'?'Marina':'Address where it sits'}</label>`;
   
  if(A.type==='boat'&&A.lives==='slip'){
    h+=`<select onchange="A.marina=this.value;paint()"><option value="">Pick one</option>
      ${MARINAS.map(m=>`<option${A.marina===m?' selected':''}>${m}</option>`).join('')}</select>
      <label class="fl">Slip number</label><input type="text" value="${A.slip||''}" oninput="A.slip=this.value;paint()">`;
  } else h+=`<input type="text" value="${A.addr||''}" oninput="A.addr=this.value;paint()">`;
  
  h+=`<label class="fl">Year, make, model</label>
    <input type="text" placeholder="${A.type==='boat'?'2015 Bennington 22 SSX':A.type==='rv'?'2019 Jayco North Point':'2021 Silverado'}"
     value="${A.desc||''}" oninput="A.desc=this.value;paint()">
    <label class="fl">How did you hear about us</label>
    <select onchange="A.src=this.value;paint()"><option value="">Pick one</option>
     ${['Google','Facebook','Someone told me','Saw the truck','A marina or dealer','Other']
       .map(s=>`<option${A.src===s?' selected':''}>${s}</option>`).join('')}</select>`;
  return h;
}

// Debug toast — only appears when the URL has ?debug=1. Used to surface HubSpot
// success/error visually on mobile where DevTools isn't available.
function showDebugToast(message, kind){
    if(!P.get('debug')) return;
    let el = document.getElementById('debugToast');
    if(!el){
        el = document.createElement('div');
        el.id = 'debugToast';
        el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;padding:14px 16px;border-radius:10px;font-family:monospace;font-size:13px;line-height:1.35;z-index:9999;box-shadow:0 8px 20px rgba(0,0,0,.2);word-break:break-word;';
        document.body.appendChild(el);
    }
    el.style.background = kind==='ok' ? '#dcfce7' : '#fee2e2';
    el.style.color = kind==='ok' ? '#166534' : '#991b1b';
    el.style.border = '1px solid '+(kind==='ok'?'#16a34a':'#dc2626');
    el.textContent = message;
}

function initTracking(){
    // GA4
    if(GA4_MEASUREMENT_ID){
        const s=document.createElement('script');
        s.async=true;
        s.src='https://www.googletagmanager.com/gtag/js?id='+GA4_MEASUREMENT_ID;
        document.head.appendChild(s);
        window.dataLayer=window.dataLayer||[];
        window.gtag=function(){dataLayer.push(arguments);};
        gtag('js', new Date());
        gtag('config', GA4_MEASUREMENT_ID, {anonymize_ip:true});
    }
    // Meta Pixel
    if(META_PIXEL_ID){
        !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
        fbq('init', META_PIXEL_ID);
        fbq('track', 'PageView');
    }
}

function fireLeadConversion(){
    const value = parseFloat(String(A.finalPrice||'').replace(/[^0-9.]/g,'')) || 0;
    if(typeof gtag === 'function'){
        gtag('event', 'generate_lead', {
            currency:'USD',
            value:value,
            lead_type:A.type,
            package_selected:A.finalPkgName||''
        });
    }
    if(typeof fbq === 'function'){
        fbq('track', 'Lead', {
            currency:'USD',
            value:value,
            content_name:A.finalPkgName||'',
            content_category:A.type||''
        });
    }
}

function submitAssist() {
    const name = document.getElementById('assistName').value;
    const phone = document.getElementById('assistPhone').value;
    if (!name || !phone) {
        alert('Please enter your name and phone number.');
        return;
    }
    A.name = name;
    A.phone = phone;
    A.type = A.type || 'Assistance Request';
    A.finalPkgName = 'Assistance Request';
    A.finalPrice = 'TBD';
    
    // Simulate advancing to the outcome screen
    const steps = buildSteps();
    idx = steps.indexOf('outcome');
    if (idx === -1) idx = steps.length;
    submitLead();
}

function submitLead() {
    // Prefer explicit firstname/lastname fields (new). Fall back to splitting A.name
    // (for backwards compat if any old cached form was still using single-name).
    const nameParts = (A.name||'').trim().split(/\s+/);
    const firstname = A.firstname || nameParts[0] || '';
    const lastname  = A.lastname  || nameParts.slice(1).join(' ');
    if(!A.name) A.name = (firstname+' '+lastname).trim();
    const address   = A.addr || [A.marina, A.slip].filter(Boolean).join(' ');
    const symptoms  = chosen().map(c=>c.q).join(', ');

    // Post to Setmore via server proxy (keeps API key hidden on server)
    fetch('/api/setmore/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            firstname,
            lastname,
            phone: A.phone || '',
            email: A.email || '',
            address: address,
            vehicle: A.desc || '',
            package: A.finalPkgName || '',
            price: String(A.finalPrice || ''),
            date: A.date || '',
            time: A.time || ''
        })
    }).then(r => r.json()).then(res => {
        console.log('Setmore server proxy response:', res);
    }).catch(err => console.error('Setmore call error:', err));

    // Post to HubSpot Forms API — public endpoint, no secret token needed.
    // Skips silently if the form GUID isn't set yet (see setup block near the top of this script).
    if(HUBSPOT_FORM_GUID) {
        const fields = [
            {name:'firstname',        value:firstname},
            {name:'lastname',         value:lastname},
            {name:'phone',            value:A.phone||''},
            {name:'email',            value:A.email||''},
            {name:'address',          value:address},
            {name:'vehicle',          value:A.desc||''},
            {name:'package_selected', value:A.finalPkgName||''},
            {name:'estimated_price',  value:String(A.finalPrice||'')},
            {name:'requested_date',   value:A.date||''},
            {name:'requested_time',   value:A.time||''},
            {name:'symptoms',         value:symptoms},
            {name:'source',           value:A.src||''}
        ];
        // Pull the HubSpot tracking cookie so the submission is trusted (not spam-filtered).
        const hutk = (document.cookie.match(/(?:^|; )hubspotutk=([^;]+)/)||[])[1] || '';
        const payloadBody = JSON.stringify({
            fields,
            context: {
                hutk: hutk,
                pageUri: location.href,
                pageName: document.title
            }
        });
        fetch(`https://api.hsforms.com/submissions/v3/integration/submit/${HUBSPOT_PORTAL_ID}/${HUBSPOT_FORM_GUID}`, {
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:payloadBody
        })
        .then(async r => {
            const bodyText = await r.text();
            let bodyJson=null; try{bodyJson=JSON.parse(bodyText);}catch(e){}
            if(r.ok) {
                console.log('HubSpot submit OK:', r.status, bodyJson||bodyText);
                showDebugToast('OK — HubSpot accepted the submission (HTTP '+r.status+')', 'ok');
            } else {
                console.error('HubSpot submit REJECTED:', r.status, bodyJson||bodyText);
                console.error('Sent payload:', payloadBody);
                let msg = 'HubSpot rejected (HTTP '+r.status+'): ';
                if(bodyJson && bodyJson.errors && bodyJson.errors.length) {
                    msg += bodyJson.errors.map(e=>e.message||e.errorType).join(' | ');
                } else if(bodyJson && bodyJson.message) {
                    msg += bodyJson.message;
                } else {
                    msg += (bodyText||'unknown').slice(0,300);
                }
                showDebugToast(msg, 'err');
            }
        })
        .catch(err => {
            console.error('HubSpot submit network error:', err);
            showDebugToast('Network error hitting HubSpot: '+(err.message||err), 'err');
        });
    } else {
        console.warn('HUBSPOT_FORM_GUID is not set — lead not posted. See setup block at top of script.');
        showDebugToast('HUBSPOT_FORM_GUID is empty in the code — nothing was sent to HubSpot.', 'err');
    }

    // Direct email backup — always fires an email to bigdawgsdetails@gmail.com via
    // FormSubmit (free, no signup, no API key). This is the guaranteed notification path
    // — HubSpot still runs above for CRM records, but Logan gets the actual email from
    // here. FIRST submission after wiring this up triggers a one-time confirmation email
    // from FormSubmit — click the link inside to activate the address, then every
    // future submission emails Logan directly with the full lead info.
    fetch('https://formsubmit.co/ajax/bigdawgsdetails@gmail.com', {
        method:'POST',
        headers:{'Content-Type':'application/json','Accept':'application/json'},
        body:JSON.stringify({
            _subject: 'New Big Dawgs lead — ' + (A.name||'someone') + ' (' + (A.type||'').toUpperCase() + ')',
            _template: 'table',
            _captcha: 'false',
            Name: A.name||'',
            Phone: A.phone||'',
            Email: A.email||'',
            Address: address,
            'Vehicle Type': A.type||'',
            'Year/Make/Model': A.desc||'',
            'Package Selected': A.finalPkgName||'',
            'Estimated Price': A.finalPrice||'',
            'Requested Date': A.date||'',
            'Requested Time': A.time||'',
            Symptoms: symptoms||'(none)',
            'Heard About Us Via': A.src||''
        })
    })
    .then(async r => {
        const bodyText = await r.text();
        if(r.ok) {
            console.log('FormSubmit email OK:', r.status);
            showDebugToast('OK — email notification fired to bigdawgsdetails@gmail.com', 'ok');
        } else {
            console.error('FormSubmit failed:', r.status, bodyText);
            showDebugToast('Email backup failed (HTTP '+r.status+'): '+bodyText.slice(0,200), 'err');
        }
    })
    .catch(err => {
        console.error('FormSubmit network error:', err);
        showDebugToast('Email network error: '+(err.message||err), 'err');
    });

    // Fire GA4 + Meta Pixel conversion events (only fire if their IDs are configured)
    fireLeadConversion();

    // Advance to final visual screen (fires even if HubSpot call fails, so the customer
    // still sees confirmation — network hiccups shouldn't break the booking flow).
    idx++;
    render();
}

function scrOutcome(){
  // Final Success Screen presented to the customer.
  const plan = (A.maint && A.maintPlan) ? (MAINT_PLANS_BY_TYPE[A.type]||MAINT_PLANS_BY_TYPE.auto).find(p=>p.id===A.maintPlan) : null;
  const orig = A.originalPrice || A.finalPrice;
  const disc = discountedPrice(orig);
  const priceLine = plan
    ? `<p style="margin-top:10px;">Package: <b>${A.finalPkgName}</b> <span style="text-decoration:line-through;color:rgba(0,0,0,.5);">${orig}</span> <b>${disc}</b> <span style="font-size:14px;color:var(--gold);font-weight:600;">(10% off with maintenance)</span></p>
       <p style="margin-top:6px;font-size:15px;">Maintenance plan: <b>${plan.label}</b> at ${money(plan.price)} per visit — kicks in after your first detail.</p>`
    : `<p style="margin-top:10px;">We have received your request for the <b>${A.finalPkgName}</b> package (${A.finalPrice}).</p>`;

  return `<div class="out book">
    <h2>YOU'RE ON THE BOOK</h2>
    ${priceLine}
    <p style="margin-top: 10px;">See you on <b>${formatDate(A.date)}</b> at <b>${formatTime(A.time)}</b>.</p>
    </div>
    <div class="sub">Any questions or need to send photos, text or call <a href="tel:+15809165189">580-916-5189</a>.</div>`;
}

function discountedPrice(priceStr){
  if(!priceStr) return priceStr;
  const str = String(priceStr).trim();
  if(str.includes('–') || str.includes('-')) {
    const parts = str.split(/–|-/).map(p=>p.trim());
    if(parts.length === 2 && parts[0].startsWith('$') && parts[1].startsWith('$')) {
      const n1 = parseInt(parts[0].replace(/[^0-9]/g,''), 10);
      const n2 = parseInt(parts[1].replace(/[^0-9]/g,''), 10);
      if(!isNaN(n1) && !isNaN(n2)) {
        return '$'+Math.round(n1*0.9).toLocaleString()+' – $'+Math.round(n2*0.9).toLocaleString();
      }
    }
  }
  const m = str.match(/^\$([0-9,]+)$/);
  if(m) {
    const n = parseInt(m[1].replace(/,/g,''), 10);
    return '$'+Math.round(n*0.9).toLocaleString();
  }
  return priceStr;
}

// Utility to make date look nice (e.g. 2024-10-15 -> Oct 15, 2024)
function formatDate(dateStr) {
    if(!dateStr) return "your requested date";
    const [y, m, d] = dateStr.split('-');
    return new Date(y, m-1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
// Utility to make time look nice (e.g. 14:30 -> 2:30 PM)
function formatTime(timeStr) {
    if(!timeStr) return "your requested time";
    const [h, m] = timeStr.split(':');
    let hours = parseInt(h);
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; 
    return hours + ':' + m + ' ' + ampm;
}

function canAdvance(id){
  if(id==='rec') return !recommend().nothing;   
  if(id==='symptoms'||id==='outcome')return true;
  if(id==='contact'){
    if(!(A.firstname&&A.lastname&&A.phone&&A.email&&A.date&&A.time))return false;
    if(A.type==='boat'&&A.lives==='slip')return !!A.marina;
    return !!A.addr;
  }
  return !!A[T[id].k];
}

function pick(k,v){
    A[k]=v;
    render(); // Re-render immediately to show the golden selected state
    
    // Auto-advance after a tiny delay for visual confirmation on mobile
    setTimeout(() => {
        next();
    }, 250);
}

function tog(id){A['s_'+id]=!A['s_'+id];render();}
function setFt(v){A.ft=+v;const el=document.querySelector('.slider-val');if(el)el.textContent=v+' ft';paint();}
function paint(){document.getElementById('next').disabled=!canAdvance(buildSteps()[idx]);}

function next(){
    const s=buildSteps();
    if(s[idx]==='contact') {
        submitLead(); // Intercepts the move to Outcome to fire webhooks
        return;
    }
    if(s[idx]==='outcome') return restart();
    if(idx<s.length-1){
        idx++;
        render();
    }
}
function saveState(){
    try{ localStorage.setItem('bdd_quote_state', JSON.stringify({A, idx})); }catch(e){}
}
function loadState(){
    try{
        const saved = localStorage.getItem('bdd_quote_state');
        if(saved){
            const data = JSON.parse(saved);
            if(data && data.A && data.A.type){
                A = data.A;
                if(typeof data.idx === 'number') idx = data.idx;
            }
        }
    }catch(e){}
}

function restart(){
    A={};
    try{ localStorage.removeItem('bdd_quote_state'); }catch(e){}
    if(P.get('type'))A.type=P.get('type');
    idx=0;
    render();
}

let chatHistory = [];
let isChatOpen = false;

function toggleChat() {
    isChatOpen = !isChatOpen;
    document.getElementById('chatWidget').classList.toggle('open', isChatOpen);
    document.getElementById('chatToggle').style.display = isChatOpen ? 'none' : 'flex';
}

function appendChatMessage(text, sender, id = null) {
    const body = document.getElementById('chatBody');
    const msg = document.createElement('div');
    msg.className = `chat-msg ${sender}`;
    if(id) msg.id = id;
    msg.innerHTML = text.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
    body.appendChild(msg);
    body.scrollTop = body.scrollHeight;
}

async function sendChatMessage() {
    const input = document.getElementById('chatInput');
    const text = input.value.trim();
    if(!text) return;

    appendChatMessage(text, 'user');
    input.value = '';
    document.getElementById('chatSend').disabled = true;

    let R = {}; if (A.type) R = recommend() || {};
    const context = {
        type: A.type || '',
        pkg: R.name || '',
        price: A.finalPrice || ''
    };

    const loadingId = 'load-' + Date.now();
    appendChatMessage("Typing...", 'bot', loadingId);

    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                text: text,
                history: chatHistory,
                context: context
            })
        });

        const loadEl = document.getElementById(loadingId);
        if(loadEl) loadEl.remove();

        if (response.ok) {
             const result = await response.json();
             if (result.text) {
                 appendChatMessage(result.text, 'bot');
                 chatHistory.push({ role: "user", parts: [{ text: text }] });
                 chatHistory.push({ role: "model", parts: [{ text: result.text }] });
             }
        } else {
             appendChatMessage("Chat is offline right now — text or call Logan at 580-916-5189 and he'll answer straight.", 'bot');
        }
    } catch (error) {
        console.error("Chat error:", error);
        const loadEl = document.getElementById(loadingId);
        if(loadEl) loadEl.remove();
        appendChatMessage("Chat is offline right now — text or call Logan at 580-916-5189 and he'll answer straight.", 'bot');
    } finally {
        document.getElementById('chatSend').disabled = false;
    }
}

initTracking();
loadState();
render();
