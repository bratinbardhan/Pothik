import React, { useEffect, useState } from "react";
import { HeartPulse, ExternalLink, MapPin } from "lucide-react";
import { getNearbySafety } from "../api";

const MEDICAL_GROUPS = [
  {
    title: "Motion Sickness & Nausea",
    items: [
      { id: "med-1", label: "Motion sickness tablets (such as dimenhydrinate or meclizine) for winding mountain drives" },
      { id: "med-2", label: "Ginger candies or plain crackers (avoid heavy meals right before climbing)" },
    ],
  },
  {
    title: "Cold, Cough, Throat & Fever",
    items: [
      { id: "med-3", label: "Fever / pain reliever (such as paracetamol)" },
      { id: "med-4", label: "Throat lozenges & antihistamines/decongestants for cold or allergy symptoms" },
      { id: "med-5", label: "Digital thermometer" },
    ],
  },
  {
    title: "Stomach & Hydration",
    items: [
      { id: "med-6", label: "Oral rehydration salts (ORS) & antacids for acidity/indigestion" },
      { id: "med-7", label: "Anti-diarrheal medication as advised by a doctor" },
      { id: "med-8", label: "Plenty of safe bottled or boiled water" },
    ],
  },
  {
    title: "First Aid, Cold Care & Essentials",
    items: [
      { id: "med-9", label: "Adhesive bandages, antiseptic wipes/ointment, sterile gauze & muscle-relief gel/spray" },
      { id: "med-10", label: "Moisturizer, lip balm & warm layered clothing (preventing chills helps stop colds worsening)" },
      { id: "med-11", label: "Daily prescription medicines (extra days' supply + copies of prescriptions)" },
      { id: "med-12", label: "Health insurance / ID details & local regional hospital list" },
    ],
  },
];

const FALLBACK_HOSPITALS = [
  {
    badge: "District Hospital",
    name: "Shahid Durga Malla District Hospital (Eden Hospital)",
    address: "63A, HD Lama Rd, near CMOH Office, Chauk Bazaar, Darjeeling, WB 734101",
    lat: 27.0445,
    lng: 88.2636,
  },
  {
    badge: "Sadar Hospital & MRI",
    name: "Sadar Hospital and MRI Centre",
    address: "Chauk Bazaar, Darjeeling, West Bengal 734101",
    lat: 27.0449,
    lng: 88.2639,
  },
  {
    badge: "Hospital",
    name: "D&DMA Planter's Hospital",
    address: "7, Nehru Rd, Chauk Bazaar, Darjeeling, West Bengal 734101",
    lat: 27.0419,
    lng: 88.2647,
  },
];

export default function WellnessCareSection({
  destination = "Darjeeling",
  lat = 27.041,
  lng = 88.2663,
}) {
  const [packed, setPacked] = useState({});
  const [hospitals, setHospitals] = useState(FALLBACK_HOSPITALS);

  const totalItems = MEDICAL_GROUPS.reduce((sum, g) => sum + g.items.length, 0);
  const packedCount = Object.values(packed).filter(Boolean).length;

  useEffect(() => {
    let active = true;
    const safeLat = Number.isFinite(Number(lat)) ? Number(lat) : 27.041;
    const safeLng = Number.isFinite(Number(lng)) ? Number(lng) : 88.2663;

    getNearbySafety(safeLat, safeLng)
      .then((res) => {
        if (!active) return;
        const apiHosp = (res?.hospitals || []).slice(0, 3);
        if (apiHosp.length >= 2) {
          setHospitals(
            apiHosp.map((h) => ({
              badge: h.distance_km ? `${h.distance_km} km away` : "Nearby Hospital",
              name: h.name,
              address: h.note || `Medical facility near ${destination}`,
              lat: h.lat,
              lng: h.lng,
            }))
          );
        } else {
          setHospitals(FALLBACK_HOSPITALS);
        }
      })
      .catch(() => {
        if (active) setHospitals(FALLBACK_HOSPITALS);
      });

    return () => {
      active = false;
    };
  }, [destination, lat, lng]);

  function togglePacked(id) {
    setPacked((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <section className="space-y-6 text-[#2A4356]">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-[#C0392B]">
          <HeartPulse className="h-3.5 w-3.5" />
          Wellness, First Aid &amp; Local Care
        </span>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#2A4356]">
          What to Carry &amp; What to Do If Someone Gets Sick
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm text-[#2A4356]/75">
          Winding hill roads, sudden temperature drops, and changes in food or water can trigger motion sickness, colds, or stomach upset. Check with a doctor or pharmacist before departure if anyone has allergies or regular prescriptions.
        </p>
      </div>

      {/* 2-Column Medical Pouch Checklist + What To Do Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Interactive 12-Item Medical Pouch Checklist */}
        <div className="rounded-2xl border border-[#2A4356]/12 bg-white p-6 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-[#2A4356]">Travel Medical Pouch Checklist</h3>
            <span className="rounded-full bg-[#2E6F40]/12 px-2.5 py-1 text-xs font-semibold text-[#2E6F40]">
              {packedCount} / {totalItems} packed
            </span>
          </div>
          <p className="mb-4 text-xs text-[#2A4356]/65">
            Tap items as you pack your group&apos;s medical pouch so nothing is missed before departure.
          </p>

          <div className="space-y-4 text-sm">
            {MEDICAL_GROUPS.map((group) => (
              <div key={group.title}>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#2E6F40]">
                  {group.title}
                </p>
                <div className="space-y-1.5">
                  {group.items.map((item) => (
                    <label
                      key={item.id}
                      className="flex cursor-pointer items-start gap-2.5 py-0.5 text-xs sm:text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(packed[item.id])}
                        onChange={() => togglePacked(item.id)}
                        className="mt-1 h-4 w-4 rounded accent-[#2E6F40]"
                      />
                      <span
                        className={
                          packed[item.id]
                            ? "text-[#2A4356]/45 line-through"
                            : "text-[#2A4356]/85"
                        }
                      >
                        {item.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: 4 Color-Coded Illness Response Cards */}
        <div className="rounded-2xl border border-[#2A4356]/12 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-bold text-[#2A4356]">What to Do If Someone Gets Sick</h3>
          <p className="mt-1 mb-4 text-xs text-[#2A4356]/65">
            Practical steps for your group if a traveler feels unwell during the climb or stay:
          </p>

          <div className="space-y-3.5 text-xs sm:text-sm">
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5">
              <p className="font-bold text-[#2A4356]">
                1. Motion Sickness &amp; Nausea on Winding Roads
              </p>
              <p className="mt-1 leading-relaxed text-[#2A4356]/80">
                Take approved motion sickness tablets before the drive, avoid heavy meals right before climbing, look forward toward the horizon rather than screens, and keep ginger candies or plain crackers handy. Ask the driver to pause for fresh air if needed.
              </p>
            </div>

            <div className="rounded-xl border border-sky-200 bg-sky-50/80 p-3.5">
              <p className="font-bold text-[#2A4356]">
                2. Colds, Chills, Sore Throat &amp; Fever
              </p>
              <p className="mt-1 leading-relaxed text-[#2A4356]/80">
                Put on warm layered clothing right away so chills do not worsen a cold. Check temperature with a digital thermometer, use throat lozenges or appropriate OTC cold relief, and build in a slower rest morning.
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5">
              <p className="font-bold text-[#2A4356]">3. Stomach Upset &amp; Dehydration</p>
              <p className="mt-1 leading-relaxed text-[#2A4356]/80">
                Stick strictly to safe bottled or boiled water, sip ORS for hydration, and keep meals light. Use antacids for acidity or doctor-advised anti-diarrheal medication if needed.
              </p>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5">
              <p className="font-bold text-[#C0392B]">4. When to Seek Local Medical Care</p>
              <p className="mt-1 leading-relaxed text-[#7F1D1D]">
                If fever, vomiting, stomach pain, dizziness, or breathing discomfort persists or worsens—or if anyone has pre-existing medical conditions—visit one of the nearby hospitals listed below right away.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Nearby Hospitals & Medical Facilities Grid */}
      <div className="rounded-2xl border border-[#2A4356]/12 bg-white p-6 shadow-sm">
        <div className="mb-4">
          <h3 className="text-lg font-bold text-[#2A4356]">
            Local Hospitals &amp; Medical Facilities near {destination}
          </h3>
          <p className="mt-0.5 text-xs text-[#2A4356]/65">
            Keep these nearby locations handy in case a group member needs evaluation or diagnostic support.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {hospitals.map((h, idx) => (
            <div
              key={`${h.name}-${idx}`}
              className="flex flex-col justify-between rounded-xl border border-[#2A4356]/12 bg-[#FDFBF7] p-4"
            >
              <div>
                <span className="mb-2 inline-block rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-[#C0392B]">
                  {h.badge}
                </span>
                <h4 className="text-sm font-bold text-[#2A4356]">{h.name}</h4>
                <p className="mt-1.5 text-xs leading-relaxed text-[#2A4356]/70">{h.address}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[#2A4356]/10 pt-3 text-xs">
                <span className="inline-flex items-center gap-1 text-[#2A4356]/60">
                  <MapPin className="h-3.5 w-3.5 text-[#D48822]" />
                  Medical Care
                </span>
                <a
                  href={`https://maps.google.com/?q=${h.lat},${h.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#2E6F40] hover:underline"
                >
                  Open in Maps
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
