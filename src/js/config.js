const API='https://umbralmarket.com/api/forever/v1',TK='https://auctionhouse.tk.gg',AHL='https://api.ahledger.com/v1',COUNTS='https://raw.githubusercontent.com/Jikkles/wow-gold-desk/data/sales';
const PROFS={cooking:{label:'Cooking',mc:true,ico:'inv_misc_food_15'},first_aid:{label:'First Aid',ico:'spell_holy_sealofsacrifice'},leatherworking:{label:'Leatherworking',ico:'inv_misc_armorkit_17'},alchemy:{label:'Alchemy',ico:'trade_alchemy'},tailoring:{label:'Tailoring',ico:'trade_tailoring'},blacksmithing:{label:'Blacksmithing',ico:'trade_blacksmithing'},engineering:{label:'Engineering',ico:'trade_engineering'},enchanting:{label:'Enchanting',ico:'trade_engraving'}};
// recipe id -> cooldown hours (Wowhead Forever spell data)
const CDH={10487:95,9943:23,9945:23,9944:23,9946:23,9950:23,9947:23,9948:23,9949:23,9840:47,59405:47,13146:1/6,6020:1,6021:1};
const fmtH=hh=>hh>=24?(Math.round(hh/24*10)/10)+' days':hh>=1?hh+' hrs':Math.round(hh*60)+' min';
// recipes Master Chef never procs on (food cooked in an Iron Oven still gets it): 57033 Iron Oven, 57021 Cookie's Feast, 57200 Journeyman Campfire, 58290 Expert Campfire
const NO_MC=new Set([57033,57021,57200,58290]);
const OVEN=new Set([10246,10247,10249,10250,10251,10252,13056,13343,54491,54492,54493,54494,54495,54496,54497,54500,54506,55023,58426]);
const COOK={"Smoked Desert Dumplings":['20 Strength','str'],"Bear Bruscitti":['20 Strength','str'],"Steaming Stag Steak":['20 Strength','str'],"Prowler Steak":['25 Strength, 10 Stamina','str'],
"Flank au Poivre":['20 Agility','agi'],"Swiftstrike Steak":['20 Agility','agi'],"Filet o' Flank":['25 Agility, 10 Stamina','agi'],"Tender Wolf Steak":['15 Agility (level 35)','agi'],
"Dirge's Kickin' Chimaerok Chops":['25 Stamina','sta'],"Clam Linguine":['20 Stamina','sta'],"Savory Turtle Stew":['20 Stamina','sta'],
"Bat Hachee":['20 Intellect','int'],"Prehistoric Pulled Raptor":['20 Intellect','int'],"Soaring Pamplona":['20 Intellect','int'],"Wicked Smoothie":['20 Spirit','spi'],
"Mightfish Steak":['40 Attack Power','ap'],"Poached Sunscale Salmon":['40 Attack Power','ap'],"Grilled Squid":['1% Crit','crit'],"Hot Smoked Bass":['1% Crit','crit'],
"Baked Salmon":['28 Spell Damage','sd'],"Lobster Stew":['28 Spell Damage','sd'],"Nightfin Soup":['22 Spell Damage','sd'],"Sunrise Omelette":['25 Spell Damage, 55 Healing, 10 Stamina','sd'],
"Sage's Tea":['44 Healing Power','heal'],"Grand Lobster Banquet":['Raid feast: 20 AP, 23 SD, 44 Healing, 10 Sta (45 min)','feast'],"Specklefin Feast":['Raid feast: 20 AP, 23 SD, 44 Healing, 10 Sta (45 min)','feast'],"Briny Seafood Stew":['Quest item (Riverglades)','other'],
"Filet of Redgill":['+18 Fishing','other'],"Dragonbreath Chili":['Belches fire at melee targets (10 min)','other'],"Savory Deviate Delight":['Novelty','other']};
const STATS={str:'Strength',agi:'Agility',sta:'Stamina',int:'Intellect',spi:'Spirit',ap:'Attack Power',crit:'Crit',sd:'Spell Damage',heal:'Healing',feast:'Feasts',other:'Other'};
const BUFF={20452:'20 Strength',250072:'20 Agility',13932:'40 Attack Power',13935:'28 Spell Damage',250067:'20 Intellect',250070:'20 Strength',250071:'20 Strength',250068:'20 Stamina',249870:'44 Healing Power',13931:'22 Spell Damage',18045:'15 Agility',13930:'+18 Fishing',274971:'Raid feast',6657:'Novelty',13934:'40 Attack Power',13928:'1% Crit',13933:'28 Spell Damage',18254:'1% Crit',21023:'25 Stamina',18045:'15 Agility'};
// per single item (water and Morning Glory Dew are sold in stacks of 5)
// Vendor price for ONE item. These are sold in stacks of 5, so the vendor/Wowhead price is for 5 and is divided here:
// water 25c, Ice Cold Milk 1s25c, Mild Spices 10c, Empty Vial 20c, Leaded Vial 2s, Crystal Vial 25s, Imbued Vial 3g, Holiday Spices 10c, Morning Glory Dew 40s (all per 5)
// Flagon of Dwarven Honeymead (2594): 15s each from innkeepers and bartenders (Wowhead Forever), set here so it is always costed as a vendor item
const VOVR={3713:160,2692:40,159:5,1179:25,2678:2,3371:4,3372:40,8925:500,18256:6000,17194:2,8766:800,2594:1500};
const FAV={cooking:["Smoked Desert Dumplings", "Baked Salmon", "Lobster Stew", "Nightfin Soup", "Poached Sunscale Salmon", "Grilled Squid", "Bat Hachee", "Bear Bruscitti", "Clam Linguine", "Savory Turtle Stew", "Steaming Stag Steak", "Swiftstrike Steak", "Filet of Redgill", "Tender Wolf Steak", "Iron Oven", "Sage's Tea", "Dragonbreath Chili", "Wicked Smoothie", "Briny Seafood Stew", "Savory Deviate Delight", "Savory Whimsyfin Delight", "Flank au Poivre", "Prehistoric Pulled Raptor"],
 alchemy:[],
 leatherworking:["Living Crown","Devilsaur Leggings","Sewing Machine","Warbear Woolies","Frostsaber Boots","Warbear Harness","Forceful Rugged Armor Kit","Mystic Rugged Armor Kit","Rugged Armor Kit","Turtle Scale Helm","Cured Rugged Hide","Rugged Leather","Turtle Scale Breastplate","Tanning Rack"]};
