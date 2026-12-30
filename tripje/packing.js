/* tripje: what goes on a new packing list. Each line: Dutch, English, how many.
   'day' is one for every day (at most 8), 'few' is one for every three days. */
const PACK_CATS = [['docs', 'Papieren en geld', 'Documents and money'], ['clothes', 'Kleding', 'Clothes'], ['wash', 'Toilettas', 'Toiletries'], ['tech', 'Elektronica', 'Electronics'], ['extra', 'Verder', 'Other']];
const PACK = {
  all: {
    docs: [['Paspoort of ID-kaart', 'Passport or ID card'], ['Bankpas', 'Bank card'], ['Zorgpas', 'Health insurance card'], ['Tickets en reserveringen', 'Tickets and bookings']],
    clothes: [['Ondergoed', 'Underwear', 'day'], ['Sokken', 'Socks', 'day'], ['Shirts', 'Tops', 'day'], ['Broeken', 'Trousers', 'few'], ['Trui of vest', 'Jumper or cardigan'], ['Slaapkleding', 'Sleepwear']],
    wash: [['Tandenborstel en tandpasta', 'Toothbrush and toothpaste'], ['Deodorant', 'Deodorant'], ['Shampoo en zeep', 'Shampoo and soap'], ['Medicijnen die je gebruikt', 'Medicines you use'], ['Pleisters', 'Plasters']],
    tech: [['Telefoonlader', 'Phone charger'], ['Powerbank', 'Power bank'], ['Oordopjes', 'Earphones']],
    extra: [['Lege waterfles', 'Empty water bottle']],
  },
  sun: { clothes: [['Zwemkleding', 'Swimwear'], ['Slippers', 'Flip-flops'], ['Pet of hoed', 'Cap or hat']], wash: [['Zonnebrand', 'Sunscreen'], ['Aftersun', 'After sun']], extra: [['Zonnebril', 'Sunglasses'], ['Strandlaken', 'Beach towel']] },
  city: { clothes: [['Schoenen die lekker lopen', 'Comfortable walking shoes']], extra: [['Kleine rugtas', 'Small backpack'], ['Paraplu', 'Umbrella']] },
  nature: { clothes: [['Wandelschoenen', 'Hiking boots'], ['Regenjas', 'Rain jacket']], wash: [['Muggenspray', 'Insect repellent']], extra: [['Rugzak', 'Backpack'], ['Zaklamp', 'Torch']] },
  snow: { clothes: [['Warme jas', 'Warm coat'], ['Thermokleding', 'Thermal wear'], ['Muts, sjaal en handschoenen', 'Hat, scarf and gloves'], ['Waterdichte schoenen', 'Waterproof boots']], wash: [['Lippenbalsem', 'Lip balm'], ['Zonnebrand', 'Sunscreen']] },
};
