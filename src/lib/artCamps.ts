import type { Entry } from './catalog.ts'

// The archives have no camp ↔ artwork field. Record each reviewed pair once,
// by year and ID. A title, email or shared URL alone can point to unrelated work.
// Use 'support' only when the listing identifies a support role.
type Pair = [camp: string, artwork: string, role?: 'support']
export const artCamps: Record<number, Pair[]> = {
  2026: [
    ['a1XVI00000FLneb2AD', 'a2IVI000002e9wH2AQ', 'support'], // Above & Below → Above and Below
    ['a1XVI00000FIZjR2AX', 'a2IVI000002d9of2AA'], // Apotheneum → Apotheneum
    ['a1XVI00000FWBe12AH', 'a2IVI000002gJDB2A2', 'support'], // Arctic Court → Arctic Court 360
    ['a1XVI00000FchrK2AR', 'a2IVI000002h8Nl2AI', 'support'], // As Above So At Camp → As Above, So Within
    ['a1XVI00000FEphx2AD', 'a2IVI000002X2Uv2AK'], // Axis of Stillness → Axis of Stillness
    ['a1XVI00000FTD7h2AH', 'a2IVI000002uBnd2AE', 'support'], // Bat Haus → A Second Look
    ['a1XVI00000FFawz2AD', 'a2IVI000002vVkH2AU'], // BLACK ROCK ADVENTURES BUS STOP! → BLACK ROCK ADVENTURES BUS STOP!
    ['a1XVI00000FHYMP2A5', 'a2IVI000002jyi12AA'], // Black Rock Observatory Theme Camp → Black Rock Observatory
    ['a1XVI00000FLfVl2AL', 'a2IVI000002uGCD2A2'], // Burning Sky → This Blows
    ['a1XVI00000FM1WH2A1', 'a2IVI000002b4Y92AI'], // Camp Byte This → BYTE: Chip and Terra
    ['a1XVI00000FLqkX2AT', 'a2IVI000002dMCP2A2', 'support'], // Cinderbox → Resilience
    ['a1XVI00000FbACf2AN', 'a2IVI000002eFNN2A2'], // Coming Home → Coming Home
    ['a1XVI00000FW80D2AT', 'a2IVI000002dKov2AE'], // Disco Mushroom → Disco Mushroom
    ['a1XVI00000FHYPd2AP', 'a2IVI000002g19p2AA', 'support'], // DK50 Trash Fence Camp → Trash Fence Souvenirs
    ['a1XVI00000FMNwb2AH', 'a2IVI000002eHaT2AU', 'support'], // Do Baskets Dream → Do Baskets Dream of Shores or Sea
    ['a1XVI00000FI9SP2A1', 'a2IVI000002cp1x2AA', 'support'], // Do not confuse here → Beacon of Confusion
    ['a1XVI00000FYPg52AH', 'a2IVI000002o9yD2AQ', 'support'], // Dustmight → Voxelite
    ['a1XVI00000FT81Z2AT', 'a2IVI000002esjj2AA', 'support'], // Fat Panda → Jeremiah
    ['a1XVI00000FT81Z2AT', 'a2IVI000002hZe52AE', 'support'], // Fat Panda → Sunrise Sentinels
    ['a1XVI00000Fi00T2AR', 'a2IVI000002nCJp2AM', 'support'], // Hooter Tooterville → Teeny Weeny Hooter Tooter
    ['a1XVI00000FC7xx2AD', 'a2IVI000002XLvl2AG', 'support'], // Hug cabana camp → Hug Cabana
    ['a1XVI00000FTD2r2AH', 'a2IVI000002cpYD2AY'], // Iron Monkeys → El Diabla
    ['a1XVI00000FTD2r2AH', 'a2IVI000002urID2AY'], // Iron Monkeys → Back In 30 Minutes
    ['a1XVI00000FXSbB2AX', 'a2IVI000002eAXN2A2', 'support'], // Lookout! The Camp → LOOKOUT!
    ['a1XVI00000FMPoj2AH', 'a2IVI000002a6SL2AY', 'support'], // Moonlight Collective → Temple of the Moon
    ['a1XVI00000FMX4j2AH', 'a2IVI000002ezhx2AA', 'support'], // Mural Maze Support Camp → Mural Maze
    ['a1XVI00000FQOin2AH', 'a2IVI000002sfY52AI'], // Nova Heaven → Let There Be Light
    ['a1XVI00000FT2SP2A1', 'a2IVI000002drWL2AY'], // Our Own Devices → Our Own Devices
    ['a1XVI00000FM8Sv2AL', 'a2IVI000002f0Nt2AI', 'support'], // Paralunatics → Hahalua
    ['a1XVI00000FME252AH', 'a2IVI000002d3Cz2AI', 'support'], // Petaled Portal → Petaled Portal
    ['a1XVI00000FLLGv2AP', 'a2IVI000002eHiX2AU', 'support'], // Pinky Swears → Confessional Alter: Demoop du Soul
    ['a1XVI00000FLLGv2AP', 'a2IVI000003Cief2AC', 'support'], // Pinky Swears → Mushrooms of Sirsasana
    ['a1XVI00000FOboz2AD', 'a2IVI000002d6XR2AY', 'support'], // Playa Art Park Support → Playa Art Park
    ['a1XVI00000FaYKH2A3', 'a2IVI000002rXeD2AU', 'support'], // Playa Peace Project → PEACE
    ['a1XVI00000Fusl32AB', 'a2IVI000002j9lx2AA', 'support'], // Resonance → Resonance Tree
    ['a1XVI00000FDczh2AD', 'a2IVI000002cfnN2AQ'], // Shanty Town → Up Nort' Art Shanty
    ['a1XVI00000FBKFh2AP', 'a2IVI000002Wqwn2AC'], // Squeeze the Day → Serendipity Machine
    ['a1XVI00000FW7aP2AT', 'a2IVI000002gbGX2AY', 'support'], // Star Buds → Sanctuary of the Silent Star
    ['a1XVI00000FlbGP2AZ', 'a2IVI000002iEUL2A2'], // sunny side up → Sunny Side Up
    ['a1XVI00000FMPVN2A5', 'a2IVI000002a6SL2AY', 'support'], // Temple Camp → Temple of the Moon
    ['a1XVI00000FYANh2AP', 'a2IVI0000031wuf2AA'], // Tengri Camp → Tengri Oasis
    ['a1XVI00000FRhmb2AD', 'a2IVI000002dWTV2A2', 'support'], // the Garage → The Garage
    ['a1XVI00000FKGWD2A5', 'a2IVI000002dy3B2AQ', 'support'], // The Last Starfighters → The Solar Library Expansion
    ['a1XVI00000FMcxF2AT', 'a2IVI000002dbGH2AY'], // Titanic → TITANIC
    ['a1XVI00000FYAXN2A5', 'a2IVI000002dZeH2AU', 'support'], // Touch Glass → Kaleidoscope
    ['a1XVI00000FBf2P2AT', 'a2IVI000002boG12AI'], // Wild Free Spirit → wild free spirit
    ['a1XVI00000FTuSn2AL', 'a2IVI000002iKMr2AM', 'support'], // Yaass Daddy! → Canis Minor
    ['a1XVI00000FBJZl2AP', 'a2IVI000002c4EL2AY', 'support'], // Zeta zone → Wisdom Oasis
  ],
  2025: [
    ['a1XVI000009yLHb2AM', 'a2IVI0000015gqr2AA', 'support'], // Afterlife Art Support Camp → Afterlife Reincarnate
    ['a1XVI000009suHl2AI', 'a2IVI0000016tVt2AI'], // Altar of Awen → Altar of Awen
    ['a1XVI000009VBhx2AG', 'a2IVI0000018AXt2AM'], // Apotheneum → Apotheneum
    ['a1XVI00000A789Z2AR', 'a2IVI0000019mrF2AQ'], // BBBASS → ¡Feliz no cumpleaños!
    ['a1XVI00000AZ18L2AT', 'a2IVI000001Efyn2AC'], // BLACK ROCK ADVENTURES BUS STOP! → BUS STOP!
    ['a1XVI000009fcvN2AQ', 'a2IVI0000015HZ72AM'], // Black Rock Observatory Theme Camp → Black Rock Observatory
    ['a1XVI00000AFVvN2AX', 'a2IVI000001JzQb2AK'], // Chromosomatic → Chromosomatic
    ['a1XVI000009jB292AE', 'a2IVI0000015KFF2A2'], // Disco Snail → Disco Snail
    ['a1XVI000009OWrB2AW', 'a2IVI0000015UEb2AM'], // DROP → DROP
    ['a1XVI00000ANY012AH', 'a2IVI0000016tHN2AY', 'support'], // Dustmight → Voxelite
    ['a1XVI00000CGB982AH', 'a2IVI000001LJqH2AW', 'support'], // Icarus Camp → Ad Astra
    ['a1XVI000009cF8v2AE', 'a2IVI0000012goz2AA'], // Iron Monkeys → El Diabla
    ['a1XVI000009cF8v2AE', 'a2IVI0000016i2b2AA'], // Iron Monkeys → (RE)Routing
    ['a1XVI00000ALD7l2AH', 'a2IVI0000016ZCD2A2', 'support'], // Jukebox Acres → Jukebox Country
    ['a1XVI000009tnJ52AI', 'a2IVI0000017u3J2AQ'], // Luminary Love → Luminary Love
    ['a1XVI00000AN1NR2A1', 'a2IVI0000019Ti92AE'], // Mona camp → MONA DIE! DIE! DIE!
    ['a1XVI000009su1d2AA', 'a2IVI0000016zQ12AI', 'support'], // Moonlight Collective → The Moonlight Library
    ['a1XVI000009tEjV2AU', 'a2IVI000001LNkD2AW', 'support'], // Nova Heaven The Camp → Nova Heaven
    ['a1XVI000009srF32AI', 'a2IVI000001CIzt2AG'], // Now and Then Artist Collective → Now and Then
    ['a1XVI000009uZIr2AM', 'a2IVI0000017JoX2AU', 'support'], // Playa Art Park Support → Playa Art Park
    ['a1XVI000009qdJR2AY', 'a2IVI00000160Ub2AI', 'support'], // Samsara Art Support Camp → Saṃsāra
    ['a1XVI00000ALDpJ2AX', 'a2IVI000000yWeZ2AU', 'support'], // Temple Crew Camp → Temple of the Deep
    ['a1XVI00000A0KQn2AN', 'a2IVI000001A0ZF2A0'], // The Garden of Hairy Nipples → The Garden of Hairy Nipples
    ['a1XVI000009Wco92AC', 'a2IVI0000016BeX2AU', 'support'], // The Last Starfighters → The Solar Library First Branch
    ['a1XVI000009Zt7h2AC', 'a2IVI0000016UhB2AU'], // Vessels of Love → Vessels of Love
    ['a1XVI00000ANaUr2AL', 'a2IVI0000015jyP2AQ'], // WHIRL OF ART → Whirl of Art
  ],
  2024: [
    ['a1XVI000001vxSb2AI', 'a2IVI000000FWpB2AW'], // Agaric argileh → Agaric Argileh
    ['a1XVI000002Ks6L2AS', 'a2IVI000000IR1l2AG', 'support'], // Bat Haus → Am I Better Yet?
    ['a1XVI000001FpUf2AK', 'a2IVI000000O8Z72AK'], // BLACK ROCK ADVENTURES BUS STOP! → BLACK ROCK ADVENTURES BUS STOP!
    ['a1XVI000002DXxt2AG', 'a2IVI000000CZMz2AO'], // Black Rock City Chicken Ranch → Black Rock City Chicken Ranch
    ['a1XVI000001sepV2AQ', 'a2IVI000000GanV2AS'], // Black Rock Observatory Theme Camp → Black Rock Observatory
    ['a1XVI000002VDCj2AO', 'a2IVI000000GbOb2AK'], // Camp CataLÜN → HELIOS
    ['a1XVI000002T1nZ2AS', 'a2IVI000000GlW12AK'], // COOT: Crew Out of Time → Matter Out Of Time
    ['a1XVI0000025mvh2AA', 'a2IVI000000EKID2A4', 'support'], // DO THE ROBOT DANCE → DANCING BALLOON ROBOT
    ['a1XVI000002Iegz2AC', 'a2IVI000000DpCn2AK', 'support'], // Dusty Nation → Carried by the Wind
    ['a1XVI000002E2Ll2AK', 'a2IVI000000DaAX2A0', 'support'], // Hooter Tooterville → The Teetering Trail of Tooter
    ['a1XVI000002aaa52AA', 'a2IVI000000JZoT2AW', 'support'], // Illumicamp → Illumicone
    ['a1XVI0000029WvZ2AU', 'a2IVI000000Egc52AC'], // Monoceros → Monoceros
    ['a1XVI000001votx2AA', 'a2IVI000000EtUX2A0', 'support'], // Playa Art Park Support → Playa Art Park
    ['a1XVI000002idir2AA', 'a2IVI000000Jvoz2AC', 'support'], // Portal to the New Earth → 1:44 Tri-Sky Portal
    ['a1XVI00000227aJ2AQ', 'a2IVI000000E32r2AC', 'support'], // Radial Sonic Runway Art Support → Radial Sonic Runway
    ['a1XVI0000024TWv2AM', 'a2IVI000000ETJt2AO', 'support'], // Sky Gazing Art Support Camp → Sky Gazing
    ['a1XVI000002Xf012AC', 'a2IVI0000008m7V2AQ', 'support'], // Temple of Together Crew Camp → Temple of Together
    ['a1XVI000002UjMj2AK', 'a2IVI000000Ela92AC', 'support'], // The Last Starfighters → The Solar Library Phase 3, The Solaria
    ['a1XVI000002YHdB2AW', 'a2IVI000000EMOr2AO'], // The Middle Path Gang → The (Middle Path) Bridge (Between Heaven and Earth)
    ['a1XVI000001VadS2AS', 'a2IVI000000EWzJ2AW', 'support'], // The Salvage Yard → The (Re)Salvaged Spoon
    ['a1XVI000002ZQuX2AW', 'a2IVI000000Ep2f2AC', 'support'], // Tree Circle Art Support Camp → Tree Circle
  ],
  2023: [
    ['a1X8X00000lWu9KUAS', 'a2I8X00000hDBfHUAW'], // ANDAS → Andas
    ['a1X8X00000lWzfNUAS', 'a2I8X00000hDf3BUAS', 'support'], // Bat Haus → Duck Around And Find Out
    ['a1X8X00000koaWVUAY', 'a2I8X00000hDf1oUAC'], // BLACK ROCK ADVENTURES BUS STOP! → BLACK ROCK ADVENTURES BUS STOP!
    ['a1X8X00000k1TXDUA2', 'a2I8X00000hDPznUAG'], // Black Rock Observatory Theme Camp → Black Rock Observatory
    ['a1X8X00000lWWDrUAO', 'a2I8X00000hDFI8UAO', 'support'], // Buffalo Quarters → Burden of The Beast
    ['a1X8X00000lWzgfUAC', 'a2I8X00000hDIh6UAG'], // Butterfly Heart Tribe → Breaking Open
    ['a1X8X00000lWWlAUAW', 'a2I8X00000hDef1UAC', 'support'], // Camp BORING → BORiNG Sign
    ['a1X8X00000k2asKUAQ', 'a2I8X00000hDeMCUA0'], // Camp Byte This → BYTE
    ['a1X8X00000kpVnkUAE', 'a2I8X00000hDF2AUAW'], // Chromania → Touch the Sky
    ['a1X8X00000lXLF1UAO', 'a2I8X00000hDcUdUAK'], // Chromosomatic → Chromosomatic
    ['a1X8X00000lXh7nUAC', 'a2I8X00000hDEVfUAO'], // Clock Suckers → Burning Time
    ['a1X8X00000hLNjdUAG', 'a2I8X00000hDVZmUAO'], // Diver UP Camp → Wheel of Consciousness
    ['a1X8X00000k2zsnUAA', 'a2I8X00000hDIidUAG'], // Flaming Lotus Girls → Mutopia
    ['a1X8X00000knfQLUAY', 'a2I8X00000hDcjCUAS'], // Hivemind → Flutter
    ['a1X8X00000k2rGDUAY', 'a2I8X00000hDCfRUAW', 'support'], // Hooter Tooterville → Tower of Tooter
    ['a1X8X00000jIXSSUA4', 'a2I8X00000hDBx6UAG', 'support'], // I'm Croquet, You're Croquet → Sparkle Bonies
    ['a1X8X00000k4YgTUAU', 'a2I8X00000hDFcXUAW'], // Iron Monkeys → Barrel Oh' Monkeys "The Great Escape"
    ['a1X8X00000lXIgIUAW', 'a2I8X00000hDXhbUAG'], // Joya Camp → Joya
    ['a1X8X00000uaYW8UAM', 'a2I8X00000hDEohUAG'], // Magic Jelly → Magic Jelly
    ['a1X8X00000k2NO1UAM', 'a2I8X00000hDFUxUAO', 'support'], // Moonlight Collective → The Prairie of Possibilities
    ['a1X8X00000lWUiTUAW', 'a2I8X00000hDBDgUAO', 'support'], // Museum of No Spectators Support → Museum of No Spectators
    ['a1X8X00000lViT9UAK', 'a2I8X00000hD9EbUAK'], // Nyurmok → Nyurmok
    ['a1X8X00000lXl0TUAS', 'a2I8X00000hDDf3UAG'], // Rise Sanctuaria → Sanctuaria Oasis
    ['a1X8X00000lXIj7UAG', 'a2I8X00000hDVFGUA4', 'support'], // Shelter → Expanse
    ['a1X8X00000k3Mm4UAE', 'a2I8X00000hDLKzUAO', 'support'], // Space Jellies → The Dream Briefcase
    ['a1X8X00000hu98iUAA', 'a2I8X00000hD8bPUAS'], // Space Potatoes → Color Dance
    ['a1X8X00000lWt3JUAS', 'a2I8X00000gxEH4UAM', 'support'], // Temple Build Camp → Temple of the Heart
    ['a1X8X00000knBfQUAU', 'a2I8X00000hDLqbUAG'], // Temple of Floating Compression → Temple of Floating Compression
    ['a1X8X00000kp2sbUAA', 'a2I8X00000hDa8JUAS'], // The Alpaca Pakka Family → The Alpaca Pakka
    ['a1X8X00000koQLRUA2', 'a2I8X00000hDFiaUAG', 'support'], // The Last Starfighters → The Solar Library Phase 2
    ['a1X8X00000nzLnKUAU', 'a2I8X00000hDSzKUAW'], // The Phoenix Camp → Phoenix
    ['a1X8X00000knYdfUAE', 'a2I8X00000hDHbLUAW'], // The Unchanged Future → The Unchanged Future
    ['a1X8X00000tH1Q6UAK', 'a2I8X00000hDHSNUA4'], // Udon It!? → Udon It!?
    ['a1X8X00000k1tibUAA', 'a2I8X00000hDEdAUAW', 'support'], // Unfolding Humanity Art Support → Unfolding Humanity
    ['a1X8X00000k3gBgUAI', 'a2I8X00000gxL7aUAE', 'support'], // Whack-O-Support → Whack-O-Vision
    ['a1X8X00000klRiaUAE', 'a2I8X00000hDChcUAG', 'support'], // Wild Horses support camp → The Spirit of the Healing Siren
    ['a1X8X00000klRiaUAE', 'a2I8X00000hDJ68UAG', 'support'], // Wild Horses support camp → Wings of Glory - The Return
    ['a1X8X00000ko7Z3UAI', 'a2I8X00000hDR0eUAG', 'support'], // Yaass Daddy! → BAJ (Butt Activated Jellyfish)
  ],
  2022: [
    ['a1X8X00000RU4BHUA1', 'a2I8X00000h85JGUAY'], // Arising → Arising
    ['a1X8X00000RTqupUAD', 'a2I8X00000h9QDYUA2'], // Black Rock Observatory Theme Camp → Black Rock Observatory
    ['a1X8X00000RTooZUAT', 'a2I8X00000h8fjQUAQ'], // BRC Wheels On Meals → BRC Wheels on Meals
    ['a1X8X00000RTr4fUAD', 'a2I8X00000gwg4qUAA'], // BRCvr → Within the Window
    ['a1X8X00000RUDtRUAX', 'a2I8X00000hJP7pUAG', 'support'], // Camp BORING → BORiNG Sign
    ['a1X8X00000RU9szUAD', 'a2I8X00000h8nE0UAI'], // Camp Byte This → BYTE
    ['a1X8X00000RTp7gUAD', 'a2I8X00000h85KMUAY', 'support'], // Camp Connection → Awaken
    ['a1X8X00000RTp7gUAD', 'a2I8X00000h8YTxUAM', 'support'], // Camp Connection → Centered
    ['a1X8X00000RTnwIUAT', 'a2I8X00000h8SAlUAM', 'support'], // Camp Crasy → Last Bet Motel
    ['a1X8X00000RTo1SUAT', 'a2I8X00000h8SxzUAE'], // Carnage → Chronotron
    ['a1X8X00000RUEOUUA5', 'a2I8X00000h8Y45UAE', 'support'], // Catharsis Art Support Camp → Catharsis
    ['a1X8X00000RUESCUA5', 'a2I8X00000h85IPUAY', 'support'], // Chilopod Art Support Camp → Chilopod
    ['a1X8X00000RTzWKUA1', 'a2I8X00000h85K6UAI'], // Chromania → Seed of Dreams
    ['a1X8X00000RUBusUAH', 'a2I8X00000h85J1UAI'], // Daruma → Daruma
    ['a1X8X00000RUDrfUAH', 'a2I8X00000h85KeUAI'], // Desert Propaganda Collective → Consumption
    ['a1X8X00000RUDYnUAP', 'a2I8X00000h8Y40UAE'], // DIPTOWN → DIPTOWN
    ['a1X8X00000RTozrUAD', 'a2I8X00000h85IJUAY'], // Diver UP Camp → Diver UP
    ['a1X8X00000RU56SUAT', 'a2I8X00000h85IRUAY', 'support'], // Emergence Art Support Camp → Emergence
    ['a1X8X00000RUCkeUAH', 'a2I8X00000h863vUAA', 'support'], // Gilded. Golden Snake Art Support → Gilded
    ['a1X8X00000RTvgTUAT', 'a2I8X00000h9QLNUA2'], // Hivemind → No Flash Photography
    ['a1X8X00000RUDVjUAP', 'a2I8X00000h8efxUAA', 'support'], // IntraNurture Art Support Camp → IntraNurture
    ['a1X8X00000RU4osUAD', 'a2I8X00000h8Y3gUAE'], // Iron Monkeys → REM Cafe and Croquet
    ['a1X8X00000RTwISUA1', 'a2I8X00000h85IqUAI'], // Joya and its Mate → Joya and its Mate
    ['a1X8X00000RUEVQUA5', 'a2I8X00000h85JrUAI'], // Justice League of Weird Art → Facing the Fearbeast
    ['a1X8X00000RUC3BUAX', 'a2I8X00000hJOJVUA4'], // Kamp Kerfuffle → Fractaled Mind
    ['a1X8X00000RU0JlUAL', 'a2I8X00000h864BUAQ'], // Lux Lepus → Lux Lepus
    ['a1X8X00000RU05AUAT', 'a2I8X00000h8Y4XUAU'], // Múcaro Parliament Crew → ATABEY
    ['a1X8X00000RUIB1UAP', 'a2I8X00000h864FUAQ'], // Play With Your Food → Play With Your Food
    ['a1X8X00000RU0VNUA1', 'a2I8X00000h85IfUAI', 'support'], // Portal to the New Earth → 1:44 Inter-dimensional Space Time Portal
    ['a1X8X00000RU1eBUAT', 'a2I8X00000h8Y3aUAE', 'support'], // Re:Emergence Art Support Camp → Re:Emergence
    ['a1X8X00000RUBr0UAH', 'a2I8X00000h85J6UAI'], // Slippery Tentacles → Sunflowers
    ['a1X8X00000RUDqrUAH', 'a2I8X00000h8Y4qUAE'], // Strong Magic → Strong Magic
    ['a1X8X00000RU4duUAD', 'a2I8X00000h8Y3kUAE'], // sunrAize → The Solar Shrine
    ['a1X8X00000RTr2tUAD', 'a2I8X00000h85IIUAY', 'support'], // The Last Starfighters → The Solar Library
    ['a1X8X00000RTo1IUAT', 'a2I8X00000h8S8aUAE'], // The Tea Time Initiative → The Giant Suitcase
    ['a1X8X00000RUEDbUAP', 'a2I8X00000h8Y4QUAU'], // Todo Bien(ish) → Kukulkan's Portal
    ['a1X8X00000U0FPQUA3', 'a2I8X00000h85K4UAI', 'support'], // Wild Horses support camp → Wild Horses of the American West
  ],
  2019: [
    ['a1X0V0000049aFLUAY', 'a2I0V000001AYAFUA4', 'support'], // About Time Art Support → About Time
    ['a1X0V000003e7VxUAI', 'a2I0V000001AVwVUAW'], // Awful's Pit Crew → Awful's Gas & Snack
    ['a1X0V0000048X4WUAU', 'a2I0V000001AVu0UAG'], // Bee or Not to Bee art Information → Bee or Not to Bee
    ['a1X0V000003e9EAUAY', 'a2I0V000001AWjAUAW'], // BLACK ROCK ADVENTURES! → BLACK ROCK ADVENTURES BUS STOP!
    ['a1X0V000003e8sJUAQ', 'a2I0V000001T9KgUAK'], // Black Rock Observatory Theme Camp → Black Rock Observatory
    ['a1X0V0000046RFDUA2', 'a2I0V000001T9UlUAK', 'support'], // Camp BORING → BORiNG Sign
    ['a1X0V0000047LvSUAU', 'a2I0V000001AXQCUA4'], // Camp Catharsis → Catharsis
    ['a1X0V0000048WZiUAM', 'a2I0V000001AVpUUAW'], // Cosmo → Cosmo
    ['a1X0V0000047ry6UAA', 'a2I0V000001AXUEUA4'], // Dear Diary- Playa Connection Cafe → Playa Connection Cafe
    ['a1X0V0000048X7aUAE', 'a2I0V000001AVjHUAW'], // Diver UP Camp → Diver UP
    ['a1X0V000003e7IFUAY', 'a2I0V000001AW2JUAW'], // Fragments → Fragments, 2019
    ['a1X0V00000492f4UAA', 'a2I0V000001AXTGUA4'], // Illumicamp → Illumicone
    ['a1X0V00000493NzUAI', 'a2I0V000001AXiaUAG'], // InnerSun World → The InnerSun Project
    ['a1X0V0000048XGNUA2', 'a2I0V000001AW0IUAW'], // Iron Monkeys → Plaza of Introspectus
    ['a1X0V0000049Z13UAE', 'a2I0V000001T9rBUAS'], // JoyCat 2019 → JoyCat 2019
    ['a1X0V00000492vgUAA', 'a2I0V000001AVwQUAW'], // La Escuelita by MÚCARO → La Escuelita
    ['a1X0V0000048WHjUAM', 'a2I0V000001AVuKUAW', 'support'], // Meh de la Mer → Happy Birthday! (MEGA CAKE)
    ['a1X0V0000049a1EUAQ', 'a2I0V000001T9cBUAS'], // Mementomorium Project → Mementomorium
    ['a1X0V0000048XGcUAM', 'a2I0V000001AVmQUAW'], // Mission Control → O.A.S.I.S.C.A.F.E.
    ['a1X0V000003e85HUAQ', 'a2I0V000001AXhwUAG', 'support'], // MOAR → Cone Down
    ['a1X0V000003e9AIUAY', 'a2I0V000001AW0SUAW', 'support'], // Morphoscopia → Morphoscope
    ['a1X0V0000046pFjUAI', 'a2I0V000001AVobUAG'], // Namaste & Chill → Varanasi Sage
    ['a1X0V00000493FqUAI', 'a2I0V000001AXxfUAG'], // Not The Center of Attention Camp → The Center of Attention
    ['a1X0V000003e8diUAA', 'a2I0V000001T96KUAS'], // Parts Per Million → love, earth
    ['a1X0V000003e8rzUAA', 'a2I0V000001AVn4UAG', 'support'], // Resonant Arts Support Camp → The Shrine of Sympathetic Resonance
    ['a1X0V00000492wPUAQ', 'a2I0V000001AVsTUAW'], // Sailing Camp at Burning Man → Island of Lost Buoys
    ['a1X0V00000492S5UAI', 'a2I0V000001AVo2UAG'], // Swoon → Stone 27
    ['a1X0V0000048WuCUAU', 'a2I0V000001AW03UAG', 'support'], // Taos-Flybrary Camp → The Flybrary
    ['a1X0V00000493SaUAI', 'a2I0V000001AVkAUAW'], // The Folly Crew → The Folly
    ['a1X0V000003e99AUAQ', 'a2I0V000001AXhIUAW', 'support'], // The Pain Cave Art Support Camp → The Pain Cave
    ['a1X0V000003e7srUAA', 'a2I0V000001T8y6UAC', 'support'], // Welcome to the Jungle art support → Welcome to the Jungle
    ['a1X0V000004YCUtUAO', 'a2I0V000001AXjOUAW'], // Wing Portal → Wing Portal
  ],
  2018: [
    ['a1X0V000003WtbbUAC', 'a2I0V000001AE1MUAW'], // AmaZONE → The Altar of Intentions
    ['a1X0V000003WMsaUAG', 'a2I0V000001RMDiUAO'], // Art Car Bus Stop → Art Car Bus Stops
    ['a1X0V000003Wty6UAC', 'a2I0V000001RMUKUA4'], // BLACK ROCK ADVENTURES! → BLACK ROCK adventures BUS STOP!
    ['a1X0V000003L93lUAC', 'a2I0V000001ADxXUAW'], // Black Rock Observatory Theme Camp → Black Rock Observatory
    ['a1X0V000002jM7UUAU', 'a2I0V000001RKt8UAG'], // Boom Bots → Build A Bot
    ['a1X0V000003WMqPUAW', 'a2I0V000001RLszUAG'], // BRC Wheels On Meals → BRC Wheels on Meals
    ['a1X0V000003WtiNUAS', 'a2I0V000001ADyWUAW', 'support'], // Camera Lucida Camp → Camera Lucida
    ['a1X0V000003L92EUAS', 'a2I0V000001RMR1UAO', 'support'], // Camp BORING → BORING Sign
    ['a1X0V000003WtjBUAS', 'a2I0V000001RLBlUAO', 'support'], // Camp Byte This → B.Ÿ.T.E.
    ['a1X0V000003Wt2WUAS', 'a2I0V000001RLbeUAG', 'support'], // Chilopod Art Support Camp → Chilopod
    ['a1X0V000002jNwOUAU', 'a2I0V000001ADzKUAW'], // Chromania → Cosmic Voyager
    ['a1X0V000002jNwOUAU', 'a2I0V000001AE0oUAG'], // Chromania → RE-CYCLONE
    ['a1X0V000003XSwtUAG', 'a2I0V000001ADypUAG'], // Deep Orbit → Ei Robot
    ['a1X0V000003WLPDUA4', 'a2I0V000001RL96UAG'], // Disciples of the Dust → I Bouquet
    ['a1X0V000003Ws8TUAS', 'a2I0V000001ADzLUAW', 'support'], // Hexacamp → Hexatron
    ['a1X0V000003L9ufUAC', 'a2I0V000001ADzdUAG'], // Let U.S. Prey. Art Information → Let U.S. Prey
    ['a1X0V000003WNhdUAG', 'a2I0V000001AE14UAG', 'support'], // Space Paladin → Seesaw Wave Machine
    ['a1X0V000003WwQ7UAK', 'a2I0V000001ADzrUAG', 'support'], // The Arcognomies → Luna Flora
  ],
  2017: [
    ['a1X0V000003H9XpUAK', 'a2Id0000001IR1LEAW'], // Blacksmith Shop → Blacksmith Shop
    ['a1X0V000003H5fzUAC', 'a2I0V000001IRGnUAO', 'support'], // Camp BORING → BORING sign
    ['a1X0V000002rklAUAQ', 'a2Id0000001IR1HEAW'], // Desert Eyes → Desert Eyes
    ['a1X0V000003HESaUAO', 'a2Id0000001IR1cEAG', 'support'], // Dusty Daruma Dojo → Daruma
    ['a1X0V000002rr98UAA', 'a2Id0000001IQy1EAG'], // Elves of Ténéré → Tree of Ténéré
    ['a1X0V000003HBk2UAG', 'a2I0V0000015vERUAY'], // Firmament → Firmament
    ['a1X0V000003HG5xUAG', 'a2Id0000001IR1wEAG', 'support'], // Gummy Bear Pyramid Camp → Gummy Bear Pyramid
    ['a1X0V000003HBHjUAO', 'a2Id0000001IR20EAG'], // Iron Monkeys → Flight of Illumination
    ['a1X0V000002rkXhUAI', 'a2Id0000001IR1lEAG'], // La Victrola → La Victrola
    ['a1Xd0000002ririEAA', 'a2Id0000001IQopEAG', 'support'], // Lithic Altars support camp → Lithic Altars
    ['a1X0V000003HBRPUA4', 'a2Id0000001IR16EAG'], // Pulsefield → Pulsefield
    ['a1X0V000003HFrbUAG', 'a2Id0000001IR1GEAW', 'support'], // The Flower Tower Camp → The Flower Tower
    ['a1X0V000002sy6WUAQ', 'a2Id0000001IR0cEAG'], // The Journey → The Journey
    ['a1X0V000002rk6MUAQ', 'a2Id0000001IR23EAG', 'support'], // The Yurtnited Nations → The Dung Bug
    ['a1X0V000003H6dVUAS', 'a2Id0000001IR0zEAG', 'support'], // Thunderbirds\Totem Orchestra → THUNDERBIRDS
    ['a1X0V000003H6dVUAS', 'a2Id0000001IR1pEAG', 'support'], // Thunderbirds\Totem Orchestra → Totem Orchestra
    ['a1X0V000002rkYVUAY', 'a2Id0000001IQy4EAG'], // Transcendent Souls → Transcendent Souls - a journey within
  ],
  2016: [
    ['a1Xd0000001IXPqEAO', 'a2Id0000001DpWPEA0'], // Art Car Bus Stop → Art Car Bus Stops
    ['a1Xd0000001IXcyEAG', 'a2Id0000000cbY1EAI', 'support'], // Artists of Burntanical Garden → Burntanical Garden
    ['a1Xd0000001IWO1EAO', 'a2Id0000001DkQ4EAK'], // BERIMBAU → Berimbau
    ['a1Xd0000001IXl2EAG', 'a2Id0000001DoKpEAK'], // Black Rock Blind Tiger → Black Rock Blind Tiger
    ['a1Xd0000001IWVREA4', 'a2Id0000000dNNxEAM', 'support'], // Camp BORING → BORING Sign
    ['a1Xd0000001IVjgEAG', 'a2Id0000000dEUCEA2'], // Catacomb of Veils → Catacomb of Veils
    ['a1Xd0000001ITAiEAO', 'a2Id0000000cbX9EAI', 'support'], // Electric Renaissance Art-Support → Electric Renaissance (A Tribute to Cadillac Ranch)
    ['a1Xd0000001IOBJEA4', 'a2Id0000000cbSSEAY'], // Firmament → Firmament
    ['a1Xd0000002VWxEEAW', 'a2Id0000000d2m5EAA'], // Got Framed → Got Framed
    ['a1Xd0000001IXhKEAW', 'a2Id0000000d2kKEAQ'], // Guild of Mile Higher Knowledge → Guild of Mile Higher Knowledge
    ['a1Xd0000001IUYMEA4', 'a2Id0000000cbV7EAI'], // HYBYCOZO → HYBYCOZO - Heart of Gold
    ['a1Xd0000001IQMyEAO', 'a2Id0000000ckANEAY', 'support'], // Identity Awareness → Identity Awareness Union
    ['a1Xd0000001IQjPEAW', 'a2Id0000000cbWeEAI'], // Iron Monkeys → Piazza di Ferro
    ['a1Xd0000002yespEAA', 'a2Id0000000dTbzEAE'], // Lumenoctis → Lumenoctis
    ['a1Xd0000001IXHXEA4', 'a2Id0000001DoJ3EAK'], // Pit Stop → Pit Stop
    ['a1Xd0000001IXe1EAG', 'a2Id0000000cbP5EAI'], // Slippery Tentacle → Octavius
    ['a1Xd0000001IWlHEAW', 'a2Id0000000cbPOEAY'], // Sparkle Pop Kittens → Mechan 9
    ['a1Xd0000002ycoSEAQ', 'a2Id0000000cbNkEAI'], // The Harmoniscope Project → The Harmoniscope
    ['a1Xd0000001IRJYEA4', 'a2Id0000000cbOzEAI'], // The Space Whale Camp → The Space Whale
  ],
  2015: [
    ['a1Xd0000000N3OnEAK', 'a2Id0000000UqAJEA0'], // Arcadia → Hall of Mirrors Arcade
    ['a1Xd0000000N6ciEAC', 'a2Id0000000Use8EAC', 'support'], // Art Support Identity Awareness → Identity Awareness
    ['a1Xd0000000N7TDEA0', 'a2Id0000000UqD8EAK'], // Brickhead EARTH → Brickhead EARTH
    ['a1Xd0000000N8ygEAC', 'a2Id0000000UqbeEAC'], // Church Trap Revival Camp → Church Trap Organ
    ['a1Xd0000000N8snEAC', 'a2Id0000000UtAqEAK', 'support'], // Cock N Candy & Dionysus Art Car → Cock 'N Candy
    ['a1Xd0000000NG01EAG', 'a2Id0000000UswoEAC'], // Colorado Midway Camp → The DisCOmbobulator
    ['a1Xd0000000N9H4EAK', 'a2Id0000000UswKEAS'], // Creature Choir Camp → Lumiphonic Creature Choir
    ['a1Xd0000000N8mfEAC', 'a2Id0000000UqEfEAK', 'support'], // Disciples of the Dust → Pentamonium
    ['a1Xd0000000N88zEAC', 'a2Id0000000UqE6EAK'], // Dreamers Guild → Temple of Promise
    ['a1Xd0000000N5VxEAK', 'a2Id0000000UqLMEA0'], // Firebulb → Axayacoatl
    ['a1Xd0000000N7epEAC', 'a2Id0000000Ur1mEAC'], // HYBYCOZO → HYBYCOZO - Deep Thought
    ['a1Xd0000000N4osEAC', 'a2Id0000000UrAUEA0'], // Iron Monkey's - Well of Darkness → Well of Darkness
    ['a1Xd0000000N5ooEAC', 'a2Id0000000UqELEA0'], // Last Flamethrower → Last Flamethrower
    ['a1Xd0000000N8poEAC', 'a2Id0000000UqHUEA0'], // Life Cube Burning Man 2015 → Life Cube Project
    ['a1Xd0000000N84nEAC', 'a2Id0000000UuyVEAS'], // LOVE ILLUMINARIUM → LOVE ILLUMINARIUM
    ['a1Xd0000000N7x3EAC', 'a2Id0000000Ur47EAC'], // MIR camp → Own Way
    ['a1Xd0000000N7PuEAK', 'a2Id0000000UsdUEAS'], // Neverwas Haul → Neverwas Haul
    ['a1Xd0000000N911EAC', 'a2Id0000000UspuEAC'], // OraculTang Family → OraculTang
    ['a1Xd0000000N6jKEAS', 'a2Id0000000UtFyEAK'], // Philly Phreak Show → Philly Phreak Show
    ['a1Xd0000000MwMUEA0', 'a2Id0000000Uq17EAC'], // School of Safe Sex → Mutoscopes
    ['a1Xd0000000N7a4EAC', 'a2Id0000000Ur1cEAC', 'support'], // The Mine → Reflections of a Fire Sprite
    ['a1Xd0000000N0B2EAK', 'a2Id0000000Us1fEAC'], // Totem of Confessions → Totem of Confessions
    ['a1Xd0000000N8S1EAK', 'a2Id0000000UtrsEAC'], // Wonder Whoasis → Wonder Whoasis
    ['a1Xd0000000N8sdEAC', 'a2Id0000000UqImEAK'], // Zooplankton → Zooplankton
  ],
}

export function relatedPlaces(year: number, entry: Entry, entries: Map<string, Entry>) {
  const links: { place: Entry; label: string }[] = []
  if (entry.kind === 'event') return links
  for (const [camp, art, role] of artCamps[year] ?? []) {
    if (entry.kind === 'camp' && entry.id === camp) {
      const place = entries.get(art)
      if (place?.kind === 'art') links.push({ place, label: 'Related artwork' })
    } else if (entry.kind === 'art' && entry.id === art) {
      const place = entries.get(camp)
      if (place?.kind === 'camp')
        links.push({ place, label: role === 'support' ? 'Support camp' : 'Related camp' })
    }
  }
  return links
}
