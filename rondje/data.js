/* rondje: what the app knows about the weeks. [Dutch, English] */

/* The baby per completed week: [week, length in cm, weight in g, title nl, title en, text nl, text en].
   Averages from perinatology.com. Up to week 13 the length is head to bottom, from week 14 head to heel.
   Early weights differ a lot between sources, so they start at week 14.
   Development from perinatology.com and MedlinePlus. General information, the same for everyone. */
const WEEKS = [
  [0, 0, 0, 'Het begin', 'The beginning', 'De weken tellen vanaf de eerste dag van je laatste menstruatie. De bevruchting is ongeveer twee weken later.', 'Weeks are counted from the first day of your last period. Conception is about two weeks later.'],
  [4, 0, 0, 'Innesteling', 'Settling in', 'Het bolletje cellen nestelt zich in je baarmoeder en krijgt voeding uit jouw bloed. Het is nog maar een stipje.', 'The ball of cells settles into your womb and is fed by your blood. It is still only a speck.'],
  [5, 0, 0, 'Hart en hersenen beginnen', 'Heart and brain begin', 'De eerste aanleg van hersenen, ruggenmerg en hart ontstaat. Het embryo is een paar millimeter.', 'The brain, spinal cord and heart start to form. The embryo is a few millimetres long.'],
  [6, 0.5, 0, 'Het hart klopt', 'The heart is beating', 'Het hart klopt ongeveer 110 keer per minuut. Er zijn knopjes waar de armen en benen komen.', 'The heart beats about 110 times a minute. Small buds show where the arms and legs will be.'],
  [7, 0.95, 0, 'Een gezicht begint', 'A face begins', 'Handen, voeten, mond en gezicht krijgen vorm. Ook de luchtwegen worden aangelegd.', 'Hands, feet, mouth and face take shape. The airways are forming too.'],
  [8, 1.6, 0, 'Vingers en tenen', 'Fingers and toes', 'Vingers en tenen ontwikkelen zich. De armen en benen worden langer.', 'Fingers and toes are developing. The arms and legs grow longer.'],
  [9, 2.3, 0, 'Alle organen in aanleg', 'All organs have started', 'Alle belangrijke organen zijn begonnen met groeien. Je kunt de ellebogen en tenen zien.', 'All essential organs have started to grow. Elbows and toes can be seen.'],
  [10, 3.1, 0, 'Van embryo naar foetus', 'From embryo to fetus', 'Je baby heet nu een foetus. Kraakbeen verandert langzaam in bot en de oren krijgen vorm.', 'Your baby is now called a fetus. Cartilage slowly turns into bone and the ears take shape.'],
  [11, 4.1, 0, 'Slikken en oefenen', 'Swallowing and practising', 'Je baby kan slikken en maakt de eerste ademhalingsbewegingen. Het hoofd is ongeveer de helft van het lijf.', 'Your baby can swallow and makes the first breathing movements. The head is about half of the body.'],
  [12, 5.4, 0, 'Je baby beweegt', 'Your baby is moving', 'Je baby beweegt, maar dat voel je nog niet. De nieren maken al urine.', 'Your baby moves, but you can’t feel it yet. The kidneys already make urine.'],
  [13, 6.7, 0, 'Alle grote organen zijn er', 'All major organs are there', 'De grote organen zijn gevormd. Ze moeten nog wel groeien en rijpen.', 'The major organs are formed. They still have to grow and mature.'],
  [14, 14.7, 93, 'Een vuistje maken', 'Making a fist', 'Je baby kan een vuistje maken en krijgt teennagels. De ogen zijn dicht.', 'Your baby can make a fist and is growing toenails. The eyes are closed.'],
  [15, 16.7, 117, 'Dunne huid, zacht haar', 'Thin skin, soft hair', 'De huid is nog bijna doorzichtig. Op het hoofd groeien fijne haartjes.', 'The skin is still almost see-through. Fine hair is growing on the head.'],
  [16, 18.6, 146, 'Sterkere botten', 'Stronger bones', 'Spieren en botten ontwikkelen zich en de botten worden harder. Je baby strekt zich uit.', 'Muscles and bones develop and the bones get harder. Your baby stretches.'],
  [17, 20.4, 181, 'Zuigbewegingen', 'Sucking', 'Je baby maakt zuigbewegingen met de mond.', 'Your baby makes sucking movements with the mouth.'],
  [18, 22.2, 223, 'Geluiden horen', 'Hearing sounds', 'De oren staan nu goed zichtbaar aan het hoofd. Je baby kan op geluid reageren.', 'The ears now stand out from the head. Your baby can respond to sound.'],
  [19, 24, 273, 'Een herkenbaar gezicht', 'A clear face', 'Oren, neus en lippen zijn goed te herkennen. Je baby wordt actiever.', 'Ears, nose and lips are easy to recognise. Your baby is getting more active.'],
  [20, 25.7, 331, 'Op de helft', 'Halfway', 'Je baby heeft hoofdhaar en zachte donshaartjes op het lijf. Veel vrouwen voelen rond nu de eerste bewegingen.', 'Your baby has hair on the head and soft down on the body. Many women feel the first movements around now.'],
  [21, 27.4, 399, 'Zuigen, grijpen, hikken', 'Sucking, grasping, hiccups', 'Je baby kan zuigen en grijpen, en heeft soms de hik.', 'Your baby can suck and grasp, and sometimes has hiccups.'],
  [22, 29, 478, 'Wenkbrauwen en wimpers', 'Eyebrows and lashes', 'Er groeien wenkbrauwen en wimpers. De nagels komen tot de vingertoppen.', 'Eyebrows and eyelashes appear. The nails reach the fingertips.'],
  [23, 30.6, 568, 'Slapen', 'Sleeping', 'Tijdens de slaap bewegen de ogen van je baby snel heen en weer.', 'Your baby’s eyes move quickly back and forth during sleep.'],
  [24, 32.2, 670, 'De longen groeien verder', 'The lungs keep growing', 'In de longen beginnen zich kleine luchtzakjes te vormen. Ze zijn nog niet rijp.', 'Small air sacs start to form in the lungs. They are not mature yet.'],
  [25, 33.7, 785, 'Eerste vet', 'First fat', 'Je baby slaat het eerste vet op. Het beenmerg maakt bloedcellen.', 'Your baby stores the first fat. The bone marrow makes blood cells.'],
  [26, 35.1, 913, 'Schrikken van geluid', 'Startled by noise', 'Je baby kan schrikken van een hard geluid. Er zijn vinger- en voetafdrukken.', 'Your baby can startle at a loud noise. There are fingerprints and footprints.'],
  [27, 36.6, 1055, 'De ogen gaan open', 'The eyes open', 'De oogleden kunnen open en dicht. De hersenen groeien snel.', 'The eyelids can open and close. The brain is growing fast.'],
  [28, 37.9, 1210, 'Een beschermend laagje', 'A protective layer', 'Op de huid zit huidsmeer, een wit laagje dat de huid beschermt.', 'The skin is covered in vernix, a white layer that protects it.'],
  [29, 39.2, 1379, 'De hersenen nemen het over', 'The brain takes over', 'Het zenuwstelsel begint een deel van het lichaam zelf te regelen.', 'The nervous system starts to control some body functions.'],
  [30, 40.5, 1559, 'De longen bereiden zich voor', 'The lungs get ready', 'De longen maken een stof die de luchtzakjes na de geboorte openhoudt.', 'The lungs make a substance that keeps the air sacs open after birth.'],
  [31, 41.8, 1751, 'Snel aankomen', 'Gaining weight fast', 'Je baby groeit nu snel en krijgt meer vet.', 'Your baby is growing fast and putting on more fat.'],
  [32, 43, 1953, 'Spieren en vet', 'Muscle and fat', 'Er komen spieren en vet bij. Je baby krijgt minder ruimte, maar je blijft hem gewoon voelen bewegen.', 'Muscle and fat are building up. There is less room, but you should still feel movements as usual.'],
  [33, 44, 2162, 'Zachte botten', 'Soft bones', 'De botten zijn gevormd, maar nog zacht.', 'The bones are formed, but still soft.'],
  [34, 45.2, 2377, 'Ademhaling oefenen', 'Breathing practice', 'Je baby oefent de ademhaling in een ritme. De longen zijn nog niet helemaal rijp.', 'Your baby practises breathing in a rhythm. The lungs are not fully mature yet.'],
  [35, 46.3, 2595, 'Een gladdere huid', 'Smoother skin', 'De huid wordt minder rimpelig door het vet eronder.', 'The skin gets less wrinkled because of the fat underneath.'],
  [36, 47.3, 2813, 'Een vast slaapritme', 'A sleep pattern', 'Je baby heeft een eigen ritme van slapen en wakker zijn. De meeste baby’s liggen nu met het hoofd naar beneden.', 'Your baby has its own rhythm of sleeping and waking. Most babies now lie head down.'],
  [37, 48.3, 3028, 'Bijna zover', 'Almost there', 'Het hart, de bloedvaten, de spieren en de botten zijn klaar. De meeste baby’s worden geboren tussen 37 en 42 weken.', 'Heart, blood vessels, muscles and bones are ready. Most babies are born between 37 and 42 weeks.'],
  [38, 49.2, 3236, 'Het donshaar verdwijnt', 'The soft down goes', 'Het donshaar is bijna overal weg, alleen op de schouders en bovenarmen zit vaak nog wat.', 'The soft down is almost gone, except often on the shoulders and upper arms.'],
  [39, 50.1, 3435, 'Klaar voor de geboorte', 'Ready to be born', 'Het hoofdhaar wordt dikker en de nagels kunnen voorbij de vingertoppen komen.', 'The hair on the head gets thicker and the nails may reach past the fingertips.'],
  [40, 51, 3619, 'Uitgerekend', 'Due', 'Je baby kan nu elk moment komen. Maar weinig baby’s komen precies op de uitgerekende dag.', 'Your baby can come any moment now. Few babies arrive exactly on the due date.'],
  [41, 0, 0, 'Over de datum', 'Past the due date', 'Je verloskundige bespreekt met je wat er nu gebeurt. Blijf op de bewegingen letten.', 'Your midwife will discuss what happens next. Keep an eye on the movements.'],
];
/* [id, from week, until week, title nl, title en, when nl, when en] */
const TODO = [
  ['midwife', 5, 9, 'Afspraak bij de verloskundige', 'Appointment with the midwife', 'Eerste controle rond 8 tot 9 weken', 'First check around 8 to 9 weeks'],
  ['nipt', 10, 18, 'NIPT: wil je die?', 'NIPT: do you want it?', 'Mag vanaf 10 weken, hoeft niet', 'Optional, from 10 weeks'],
  ['scan13', 12, 14, '13 wekenecho: wil je die?', '13-week scan: do you want it?', 'Rond 13 weken, hoeft niet', 'Optional, around 13 weeks'],
  ['kraamzorg', 8, 16, 'Kraamzorg aanmelden', 'Register for maternity care', 'Liefst voor week 16', 'Preferably before week 16'],
  ['scan20', 18, 21, '20 wekenecho: wil je die?', '20-week scan: do you want it?', 'Rond 20 weken, hoeft niet', 'Optional, around 20 weeks'],
  ['shot22', 22, 30, '22 wekenprik: wil je die?', '22-week vaccination: do you want it?', 'Tegen kinkhoest, vanaf 22 weken', 'Against whooping cough, from 22 weeks'],
  ['leave', 24, 32, 'Verlof doorgeven op je werk', 'Tell your employer about your leave', '', ''],
  ['plan', 30, 36, 'Bevalwensen bespreken', 'Discuss your birth wishes', 'Met je verloskundige, voor week 36', 'With your midwife, before week 36'],
  ['bag', 34, 37, 'Tas voor de bevalling inpakken', 'Pack your bag for the birth', 'Voor week 37', 'Before week 37'],
];
/* The bag for the birth: [Dutch, English] per group. A start that you can change; put together from Dutch checklists for parents. */
const BAG_CATS = [['papers', 'Papieren en spullen', 'Papers and things'], ['you', 'Voor jezelf', 'For yourself'], ['baby', 'Voor je baby', 'For your baby'], ['partner', 'Voor je partner', 'For your partner']];
const BAG = {
  papers: [['Identiteitsbewijs', 'ID'], ['Zorgpas', 'Health insurance card'], ['Zwangerschapskaart', 'Pregnancy record'], ['Geboorteplan', 'Birth plan'], ['Telefoon en oplader', 'Phone and charger'], ['Pinpas en geld voor parkeren', 'Bank card and parking money']],
  you: [['Groot T-shirt of nachthemd', 'Large T-shirt or nightdress'], ['Makkelijke kleding voor naar huis', 'Comfortable clothes to go home in'], ['Ruime onderbroeken', 'Loose underwear'], ['Kraamverband', 'Maternity pads'], ['Voedingsbeha', 'Nursing bra'], ['Warme sokken en slippers', 'Warm socks and slippers'], ['Toilettas', 'Toiletries'], ['Medicijnen die je gebruikt', 'Medicines you use'], ['Iets te eten en te drinken', 'Something to eat and drink']],
  baby: [['2 rompers', '2 bodysuits'], ['2 setjes kleding', '2 sets of clothes'], ['2 mutsjes', '2 hats'], ['2 paar sokjes', '2 pairs of socks'], ['Jasje of vestje', 'Jacket or cardigan'], ['Luiers', 'Nappies'], ['Dekentje of omslagdoek', 'Blanket or wrap'], ['Autostoeltje', 'Car seat']],
  partner: [['Schone kleding', 'Clean clothes'], ['Tandenborstel en tandpasta', 'Toothbrush and toothpaste'], ['Warme trui of vest', 'Warm jumper or cardigan'], ['Iets te eten en te drinken', 'Something to eat and drink']],
};
/* When to call straight away. Source: brochure Zwanger! (midwives, GPs, gynaecologists, maternity care), May 2026. */
const CALL = [
  ['Je verliest bloed uit je vagina. Bewaar je ondergoed of maandverband.', 'You are bleeding from your vagina. Keep your underwear or pad.'],
  ['Je verliest vruchtwater. Vang wat op en kijk welke kleur het heeft.', 'Your waters are leaking. Catch some and check the colour.'],
  ['Je bent langer dan 26 weken zwanger en voelt je baby minder bewegen dan normaal.', 'You are more than 26 weeks pregnant and feel your baby move less than usual.'],
  ['Je bent nog geen 37 weken zwanger en hebt pijn in je buik of rug die steeds komt en gaat.', 'You are less than 37 weeks pregnant and have belly or back pain that keeps coming and going.'],
  ['Je bent langer dan 20 weken zwanger en hebt een van deze klachten: hoofdpijn, sterretjes zien, misselijk zijn of overgeven, pijn boven in je buik of tussen je schouderbladen, een strakke band om je bovenbuik, een grieperig gevoel zonder koorts, of plotseling een dik gezicht, dikke handen of voeten.', 'You are more than 20 weeks pregnant and have any of these: headache, seeing spots, nausea or vomiting, pain high in your belly or between your shoulder blades, a tight band around your upper belly, a flu-like feeling without fever, or sudden swelling of your face, hands or feet.'],
  ['Je maakt je zorgen over jezelf of je baby.', 'You are worried about yourself or your baby.'],
];
