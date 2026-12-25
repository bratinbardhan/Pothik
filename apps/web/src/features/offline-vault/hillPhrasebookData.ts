/**
 * Verified 100% offline regional hill phrasebook mirrored from
 * backend/data/hill_phrasebook.json (schema_version 3.0, season 2026-2027).
 *
 * The backend source dataset stores phonetic transliterations and context notes
 * (without native Devanagari/Bengali script fields), so `script` mirrors each
 * verified phonetic entry verbatim rather than fabricating unverified spellings.
 */

export type PhraseLanguageId = "nepali" | "bengali" | "hindi";

export type PhraseCategoryId =
  | "cab_and_transport"
  | "stay_and_homestay"
  | "food_and_diet"
  | "road_and_weather"
  | "medical_and_emergency";

export interface PhraseTranslation {
  readonly script: string;
  readonly phonetic: string;
  readonly contextNote: string;
  readonly speechLocale: string;
}

export interface HillPhraseEntry {
  readonly id: string;
  readonly category: PhraseCategoryId;
  readonly categoryLabel: string;
  readonly english: string;
  readonly contextTip?: string;
  readonly urgent?: boolean;
  readonly translations: Readonly<Record<PhraseLanguageId, PhraseTranslation>>;
}

export interface PhraseLanguageMeta {
  readonly id: PhraseLanguageId;
  readonly label: string;
  readonly speechLocale: string;
}

export const PHRASE_LANGUAGES: readonly PhraseLanguageMeta[] = [
  { id: "nepali", label: "Nepali", speechLocale: "ne-NP" },
  { id: "bengali", label: "Bengali", speechLocale: "bn-IN" },
  { id: "hindi", label: "Hindi", speechLocale: "hi-IN" },
] as const;

export const HILL_PHRASE_CATEGORIES: readonly {
  readonly id: PhraseCategoryId;
  readonly label: string;
}[] = [
  { id: "cab_and_transport", label: "Cab & Transport" },
  { id: "stay_and_homestay", label: "Stay & Homestay" },
  { id: "food_and_diet", label: "Food & Diet" },
  { id: "road_and_weather", label: "Road & Weather" },
  { id: "medical_and_emergency", label: "Medical & Emergency" },
] as const;

function makeTranslation(
  phonetic: string,
  contextNote: string,
  speechLocale: string
): PhraseTranslation {
  return {
    script: phonetic,
    phonetic,
    contextNote,
    speechLocale,
  };
}

export const HILL_PHRASEBOOK_ENTRIES: readonly HillPhraseEntry[] = [
  {
    id: "cab_fare_to_hub",
    category: "cab_and_transport",
    categoryLabel: "Cab & Transport",
    english: "How much is the fare up to Rangpo?",
    translations: {
      nepali: makeTranslation(
        "Rangpo samma kati bhada lagchha?",
        "Standard across Darjeeling, Kalimpong, and Sikkim stands.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Rangpo porjonto bhara koto?",
        "Useful at Siliguri Junction, NJP, and Dooars counters.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Rangpo tak kitna kiraya lagega?",
        "Understood by all regional syndicate drivers.",
        "hi-IN"
      ),
    },
  },
  {
    id: "cab_shared_seat",
    category: "cab_and_transport",
    categoryLabel: "Cab & Transport",
    english: "Is there one seat left in the shared Sumo?",
    translations: {
      nepali: makeTranslation(
        "Shared Sumo ma euta seat khali chha?",
        "Use at NJP, Junction, or town motor stands.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Shared Sumo-te ekta seat khali ache?",
        "Common in Siliguri and plains transit hubs.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Shared Sumo mein ek seat khali hai kya?",
        "Clear across WB and SK stands.",
        "hi-IN"
      ),
    },
  },
  {
    id: "cab_stop_safely",
    category: "cab_and_transport",
    categoryLabel: "Cab & Transport",
    english: "Please stop safely at the next viewpoint or tea stall.",
    translations: {
      nepali: makeTranslation(
        "Agadi viewpoint wa chiya pasal ma surakshit roknuhos.",
        "Polite phrasing with 'roknuhos' for hill drivers.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Samner viewpoint ba chayer dokane ektu daraben.",
        "Use with plains and Dooars drivers.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Aage viewpoint ya chai ki dukaan par surakshit rok dijiye.",
        "Universally understood polite request.",
        "hi-IN"
      ),
    },
  },
  {
    id: "cab_drop_homestay",
    category: "cab_and_transport",
    categoryLabel: "Cab & Transport",
    english: "Will you drop us right at the homestay gate?",
    translations: {
      nepali: makeTranslation(
        "Tapai homestay ko gate samma puryaunu hunchha?",
        "Important for steep tracks like Rishyap or Upper Pelling.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Apni ki homestay-er gate porjonto namaben?",
        "Ask before loading luggage.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Kya aap homestay ke gate tak chhod denge?",
        "Clarifies last-mile drop upfront.",
        "hi-IN"
      ),
    },
  },
  {
    id: "cab_sk_plate_check",
    category: "cab_and_transport",
    categoryLabel: "Cab & Transport",
    english: "Is this a Sikkim-registered cab or do we change at Rangpo?",
    translations: {
      nepali: makeTranslation(
        "Yo SK number gadi ho ki Rangpo ma badalnu parchha?",
        "Saves surprise border handoff wait.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Eita ki SK number gari, naki Rangpo-te bodlate hobe?",
        "Confirm at Siliguri SNT stand.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Kya yeh SK number gaadi hai ya Rangpo mein badalni padegi?",
        "Essential for Gangtok and Pelling drops.",
        "hi-IN"
      ),
    },
  },
  {
    id: "cab_wait_time",
    category: "cab_and_transport",
    categoryLabel: "Cab & Transport",
    english: "Please wait ten minutes, we are coming right back.",
    translations: {
      nepali: makeTranslation(
        "Das minute parkhinu hos, hami turuntai aunchhaun.",
        "Useful at permit desks and roadside stops.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Dash minute ektu daraben, amra ekhuni phirchi.",
        "Polite halt confirmation.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Das minute rukiyega, hum turant aa rahe hain.",
        "Prevents unexpected stand departure.",
        "hi-IN"
      ),
    },
  },
  {
    id: "stay_room_available",
    category: "stay_and_homestay",
    categoryLabel: "Stay & Homestay",
    english: "Do you have a clean room with hot water tonight?",
    translations: {
      nepali: makeTranslation(
        "Aaja rati tato pani bhayeko sapha kotha chha?",
        "Essential after cold evening arrivals.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Aj rate gorom jol soho porishkar ghor ache?",
        "Useful across plains and hill guesthouses.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Aaj raat ke liye garam paani wala saaf kamra milega?",
        "Direct and polite check-in inquiry.",
        "hi-IN"
      ),
    },
  },
  {
    id: "stay_heater_blanket",
    category: "stay_and_homestay",
    categoryLabel: "Stay & Homestay",
    english: "Can we please have an extra blanket or room heater?",
    translations: {
      nepali: makeTranslation(
        "Kripaya euta thap sirak wa heater dinuhos na.",
        "Helpful above 2,000m in winter months.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Doya kore ekta barati kombol ba heater deben?",
        "Polite request for hill homestays.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Kripya ek extra kambal ya room heater mil sakta hai?",
        "Check if heater carries a daily INR charge.",
        "hi-IN"
      ),
    },
  },
  {
    id: "stay_power_backup",
    category: "stay_and_homestay",
    categoryLabel: "Stay & Homestay",
    english: "Is there power backup for charging phones tonight?",
    translations: {
      nepali: makeTranslation(
        "Rati phone charge garna batti backup chha?",
        "Important during hill storms and fog.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Rate phone charge korar jonno power backup ache?",
        "Verify before remote homestay stays.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Raat mein phone charge karne ke liye power backup hai?",
        "Clarifies inverter or generator timing.",
        "hi-IN"
      ),
    },
  },
  {
    id: "stay_early_checkout",
    category: "stay_and_homestay",
    categoryLabel: "Stay & Homestay",
    english: "We need to leave at five in the morning for sunrise.",
    translations: {
      nepali: makeTranslation(
        "Hami bholi bihana panch baje sunrise ko lagi niskinuparchha.",
        "Alerts hosts to unlock main gates early.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Amra kal sokal panchtay sunrise-er jonno berobo.",
        "Good for Tiger Hill or Dooars morning safari.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Humein kal subah paanch baje sunrise ke liye nikalna hai.",
        "Helps arrange packed breakfast or tea.",
        "hi-IN"
      ),
    },
  },
  {
    id: "stay_cash_or_upi",
    category: "stay_and_homestay",
    categoryLabel: "Stay & Homestay",
    english: "Do you take cash only here, or is UPI working?",
    translations: {
      nepali: makeTranslation(
        "Yahan cash matra chalchha ki UPI pani kaam garchha?",
        "Crucial in Lava, Lachen, and Lachung dead zones.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Ekhane ki shudhu cash cholbe, naki UPI kaj korche?",
        "Prevents checkout delays.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Yahan sirf cash chalega ya UPI network kaam kar raha hai?",
        "Ask at check-in while ATM access is nearby.",
        "hi-IN"
      ),
    },
  },
  {
    id: "stay_washroom_clean",
    category: "stay_and_homestay",
    categoryLabel: "Stay & Homestay",
    english: "Where is the cleanest public washroom nearby?",
    translations: {
      nepali: makeTranslation(
        "Najikai sabai bhanda sapha shauchalaya kahan chha?",
        "Useful at motor stands and bazaar stops.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Kachhe shobcheye porishkar washroom kothay ache?",
        "Polite highway rest-stop question.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Paas mein sabse saaf washroom kahan hai?",
        "Widely understood across tourist corridors.",
        "hi-IN"
      ),
    },
  },
  {
    id: "food_pure_veg",
    category: "food_and_diet",
    categoryLabel: "Food & Diet",
    english: "Please make this strictly vegetarian, without egg or meat.",
    translations: {
      nepali: makeTranslation(
        "Yo anda ra masu nabhai shuddha shakahari banaidinuhos.",
        "Helpful when ordering momo or thukpa broths.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Eita dim ba mangsho chara ekdom niramish banaben.",
        "Clear in plains and Dooars kitchens.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Kripya bina ande aur meat ke shuddh shakahari banaiyega.",
        "Clarifies stock/broth ingredients.",
        "hi-IN"
      ),
    },
  },
  {
    id: "food_less_spicy",
    category: "food_and_diet",
    categoryLabel: "Food & Diet",
    english: "Please keep the spice level very mild.",
    translations: {
      nepali: makeTranslation(
        "Kripaya piro dherai kam halnuhos.",
        "Dalle chillies in Sikkim and Darjeeling are very hot.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Doya kore jhal khub kom deben.",
        "Useful for kids and seniors.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Kripya mirch bilkul kam rakhiyega.",
        "Ask before local soup or curry is cooked.",
        "hi-IN"
      ),
    },
  },
  {
    id: "food_hot_water",
    category: "food_and_diet",
    categoryLabel: "Food & Diet",
    english: "Could we get warm drinking water for our flask?",
    translations: {
      nepali: makeTranslation(
        "Hamro thermos ko lagi manitato khane pani paunchha?",
        "Essential for cold high-altitude drives.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Amader flask-er jonno ektu gorom khawar jol pawa jabe?",
        "Helpful for morning hill journeys.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Kya hamare flask ke liye garam peene ka paani mil jayega?",
        "Aids hydration at higher altitudes.",
        "hi-IN"
      ),
    },
  },
  {
    id: "food_bill_price",
    category: "food_and_diet",
    categoryLabel: "Food & Diet",
    english: "How much is one plate of momo or thukpa?",
    translations: {
      nepali: makeTranslation(
        "Ek plate momo wa thukpa ko kati ho?",
        "Friendly check at roadside tea shops.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Ek plate momo ba thukpa-r dam koto?",
        "Simple pricing check before ordering.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Ek plate momo ya thukpa kitne ka hai?",
        "Universal everyday phrase.",
        "hi-IN"
      ),
    },
  },
  {
    id: "food_ginger_tea",
    category: "food_and_diet",
    categoryLabel: "Food & Diet",
    english: "Two cups of hot ginger tea, less sugar please.",
    translations: {
      nepali: makeTranslation(
        "Dui cup adua chiya, chini kam halnuhos.",
        "Helps settle hill-motion nausea.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Du cup ada cha, chini kom deben.",
        "Great morning road halt order.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Do cup adrak chai, cheeni kam dena ji.",
        "Warm comfort on foggy climbs.",
        "hi-IN"
      ),
    },
  },
  {
    id: "food_boiled_light",
    category: "food_and_diet",
    categoryLabel: "Food & Diet",
    english: "Do you have simple dal, rice, and boiled vegetables?",
    translations: {
      nepali: makeTranslation(
        "Sadharan dal, bhat ra usineko tarkari painchha?",
        "Best light meal when acclimatizing above 2,500m.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Sadharon dal, bhat ar seddho sobji pawa jabe?",
        "Easy on the stomach for seniors.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Kya saada dal, chawal aur ubli sabzi mil sakti hai?",
        "Recommended before high-altitude passes.",
        "hi-IN"
      ),
    },
  },
  {
    id: "road_open_ahead",
    category: "road_and_weather",
    categoryLabel: "Road & Weather",
    english: "Is the road ahead open right now, or is there a landslide?",
    urgent: true,
    translations: {
      nepali: makeTranslation(
        "Agadi bato khula chha ki pahiro gayeko chha?",
        "Critical check on NH10 and North Sikkim gorges.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Samner rasta ki khola ache, naki dhos nemecche?",
        "Ask at Sevoke, Teesta Bazaar, or police bays.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Aage rasta khula hai ya kahin landslide hua hai?",
        "Verify before leaving checkpost towns.",
        "hi-IN"
      ),
    },
  },
  {
    id: "road_alternate_route",
    category: "road_and_weather",
    categoryLabel: "Road & Weather",
    english: "Which alternate road is safe to reach Gangtok?",
    urgent: true,
    translations: {
      nepali: makeTranslation(
        "Gangtok pugna kun baikalpik bato surakshit chha?",
        "Helps confirm Kalimpong-Pedong vs. Lava bypass.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Gangtok jawar jonno kon bikolpo rasta nirapod?",
        "Ask local taxi syndicate supervisors.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Gangtok jaane ke liye kaun sa alternate rasta safe hai?",
        "Confirm road surface for hatchbacks vs. SUVs.",
        "hi-IN"
      ),
    },
  },
  {
    id: "road_clear_before_dark",
    category: "road_and_weather",
    categoryLabel: "Road & Weather",
    english: "Can we cross this stretch safely before dark?",
    urgent: true,
    translations: {
      nepali: makeTranslation(
        "Andhyaro hunu bhanda agadi yo bato surakshit par garna sakincha?",
        "Winter mountain dusk arrives around 17:00 IST.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Ondhokar howar age ei rasta nirapode perono jabe?",
        "Helps decide whether to stage overnight.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Kya andhera hone se pehle yeh rasta safe paar ho jayega?",
        "Essential for family and senior hill travel.",
        "hi-IN"
      ),
    },
  },
  {
    id: "road_last_atm_fuel",
    category: "road_and_weather",
    categoryLabel: "Road & Weather",
    english: "Where is the last working ATM or fuel pump on this route?",
    translations: {
      nepali: makeTranslation(
        "Yo bato ma antim chalu ATM wa petrol pump kahan chha?",
        "Check at Rangpo, Mangan, and Kalimpong.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Ei rastay shesh chalu ATM ba petrol pump kothay?",
        "Ask before leaving plains or district towns.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Is raste par aakhiri chalu ATM ya petrol pump kahan hai?",
        "Avoid running dry before mountain climbs.",
        "hi-IN"
      ),
    },
  },
  {
    id: "road_fog_visibility",
    category: "road_and_weather",
    categoryLabel: "Road & Weather",
    english: "Is there heavy fog up near Ghoom or Tiger Hill today?",
    translations: {
      nepali: makeTranslation(
        "Aaja Ghoom wa Tiger Hill tira kasto kuhiro lageko chha?",
        "Decides sunrise departure vs. afternoon swap.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Aj Ghoom ba Tiger Hill-er dike khub kuasha ache ki?",
        "Helpful check with returning morning cabs.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Aaj Ghoom ya Tiger Hill ki taraf zyada kohra hai kya?",
        "Use before pre-dawn taxi dispatches.",
        "hi-IN"
      ),
    },
  },
  {
    id: "road_network_point",
    category: "road_and_weather",
    categoryLabel: "Road & Weather",
    english: "Where nearby can I get mobile signal to make a call?",
    translations: {
      nepali: makeTranslation(
        "Phone garna najikai mobile network kahan aunchha?",
        "Ridge bends often regain voice signal before data.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Phone korar jonno kachhe mobile network kothay pawa jabe?",
        "Useful inside Teesta Gorge or forest pockets.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Call karne ke liye paas mein mobile network kahan milega?",
        "Remember 112 works on emergency roaming.",
        "hi-IN"
      ),
    },
  },
  {
    id: "med_need_help",
    category: "medical_and_emergency",
    categoryLabel: "Medical & Emergency",
    english: "Please help us immediately, someone is unwell.",
    urgent: true,
    translations: {
      nepali: makeTranslation(
        "Kripaya turuntai maddat garnuhos, ekjana birami hunubhayo.",
        "Immediate distress alert in hills and Sikkim.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Doya kore ekhuni sahajjo korun, ekjon oshustho hoyechen.",
        "Clear urgent call for help.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Kripya turant madad kijiye, ek vyakti ki tabiyat kharab hai.",
        "Universal emergency alert phrase.",
        "hi-IN"
      ),
    },
  },
  {
    id: "med_nearest_hospital",
    category: "medical_and_emergency",
    categoryLabel: "Medical & Emergency",
    english: "Where is the nearest hospital or army medical post?",
    urgent: true,
    translations: {
      nepali: makeTranslation(
        "Najikai aspatal wa army medical camp kahan chha?",
        "Army posts assist critically ill travelers on upper Sikkim roads.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Kachhe haspatal ba swastho kendro kothay ache?",
        "Critical on plains and highway stretches.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Sabse nazdeeki aspatal ya army medical post kahan hai?",
        "Direct medical navigation question.",
        "hi-IN"
      ),
    },
  },
  {
    id: "med_altitude_sickness",
    category: "medical_and_emergency",
    categoryLabel: "Medical & Emergency",
    english: "They are feeling dizzy and short of breath from the altitude.",
    urgent: true,
    translations: {
      nepali: makeTranslation(
        "Uchhai le garda ringata lagyo ra sas pherna garo bhayo.",
        "Descend immediately to lower altitude if symptoms persist.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Ucchotar karone matha ghorcche ar shwash nite koshto hocche.",
        "Clear symptom phrasing for doctors.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Unchai ki wajah se chakkar aa raha hai aur saans lene mein takleef hai.",
        "Signals urgent AMS assessment.",
        "hi-IN"
      ),
    },
  },
  {
    id: "med_call_ambulance",
    category: "medical_and_emergency",
    categoryLabel: "Medical & Emergency",
    english: "Please call 112 or an ambulance to this location.",
    urgent: true,
    translations: {
      nepali: makeTranslation(
        "Kripaya 112 wa ambulance yahan bolai dinuhos.",
        "112 routes over available carrier signals.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Doya kore ekhane 112 ba ambulance dakun.",
        "Pair with nearest milestone or checkpost name.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Kripya yahan 112 ya ambulance bula dijiye.",
        "State landmark clearly once connected.",
        "hi-IN"
      ),
    },
  },
  {
    id: "med_pharmacy_medicine",
    category: "medical_and_emergency",
    categoryLabel: "Medical & Emergency",
    english: "Where is an open pharmacy for motion sickness medicine?",
    translations: {
      nepali: makeTranslation(
        "Banta lagne ausadhi paune khula medical pasal kahan chha?",
        "Helpful before hairpin climbs.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Bomi bhab komanor oshudh-er khola dokan kothay?",
        "Ask in bazaar towns before ascending.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Ulat ya chakkar ki dawai ke liye khuli medical dukaan kahan hai?",
        "Carry basic kit when leaving Siliguri or Gangtok.",
        "hi-IN"
      ),
    },
  },
  {
    id: "med_police_checkpost",
    category: "medical_and_emergency",
    categoryLabel: "Medical & Emergency",
    english: "Please direct us to the nearest police checkpost.",
    urgent: true,
    translations: {
      nepali: makeTranslation(
        "Kripaya najikai ko police checkpost ko bato dekhainuhos.",
        "Checkposts hold wireless radios during cell outages.",
        "ne-NP"
      ),
      bengali: makeTranslation(
        "Doya kore kachher police checkpost-er rasta dekhan.",
        "Safe refuge during roadblocks or dusk.",
        "bn-IN"
      ),
      hindi: makeTranslation(
        "Kripya sabse paas wale police checkpost ka rasta bataiye.",
        "Checkposts coordinate road clearance and rescue.",
        "hi-IN"
      ),
    },
  },
] as const;

export interface PhraseFilterOptions {
  category?: string;
  query?: string;
}

export function filterHillPhrases(
  entries: readonly HillPhraseEntry[],
  options: PhraseFilterOptions
): HillPhraseEntry[] {
  const category = (options.category ?? "all").trim().toLowerCase();
  const query = (options.query ?? "").trim().toLowerCase();

  return entries.filter((entry) => {
    if (category.length > 0 && category !== "all" && entry.category !== category) {
      return false;
    }
    if (query.length === 0) {
      return true;
    }
    if (
      entry.english.toLowerCase().includes(query) ||
      entry.categoryLabel.toLowerCase().includes(query) ||
      (entry.contextTip ?? "").toLowerCase().includes(query)
    ) {
      return true;
    }
    return PHRASE_LANGUAGES.some((lang) => {
      const tr = entry.translations[lang.id];
      return (
        tr.phonetic.toLowerCase().includes(query) ||
        tr.script.toLowerCase().includes(query) ||
        tr.contextNote.toLowerCase().includes(query)
      );
    });
  });
}
