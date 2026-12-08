export const PLACE_PHOTOS = {
  darjeeling: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/Kanchenjunga_range_from_tea_gardens_of_darjeeling.jpg?width=900",
    motif: "Darjeeling Tea Country",
    theme: "tea",
  },
  kurseong: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/Tea_estate_in_kurseong.jpg?width=900",
    motif: "Makaibari Tea Slopes",
    theme: "tea",
  },
  mirik: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/Sumendu_Lake%2C_Mirik.jpg?width=900",
    motif: "Sumendu Lake & Tea",
    theme: "tea",
  },
  kalimpong: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/Deolo%2C_Kalimpong%2C_West_Bengal_734316%2C_India_-_panoramio_(1).jpg?width=900",
    motif: "Deolo Orchid Ridge",
    theme: "hill",
  },
  gangtok: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/Gangtok_View_Point%2C_Gangtok%2C_Sikkim.jpg?width=900",
    motif: "Sikkim Himalayan Capital",
    theme: "hill",
  },
  pelling: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/Kanchenjunga_Peak_as_viewed_from_Pelling%2C_Sikkim.jpg?width=900",
    motif: "Kanchenjunga Sunrise",
    theme: "hill",
  },
  lataguri: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/Gorumara_forest%2C_Dooars%2C_North_Bengal%2C_India.jpg?width=900",
    motif: "Dooars Tiger & Rhino Forest",
    theme: "forest",
  },
  dooars: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/Gorumara_forest%2C_Dooars%2C_North_Bengal%2C_India.jpg?width=900",
    motif: "Dooars Tiger & Rhino Forest",
    theme: "forest",
  },
  lava: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/Kagyu_Thekchen_Ling_Lava_Monastery%2C_Lava%2C_West_Bengal%2C_India.jpg?width=900",
    motif: "Pine Mist & Monastery",
    theme: "hill",
  },
  siliguri: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/Coronation_Bridge_at_sevoke.jpg?width=900",
    motif: "Teesta Gateway",
    theme: "gateway",
  },
  bagdogra: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/TEA_GARDEN_1.jpg?width=900",
    motif: "Foothill Tea Estates",
    theme: "tea",
  },
};

export function getPlacePhotoMeta(destinationName = "") {
  const key = String(destinationName || "").trim().toLowerCase();
  if (PLACE_PHOTOS[key]) return PLACE_PHOTOS[key];
  for (const [k, meta] of Object.entries(PLACE_PHOTOS)) {
    if (key.includes(k) || k.includes(key)) {
      return meta;
    }
  }
  return PLACE_PHOTOS.darjeeling;
}
