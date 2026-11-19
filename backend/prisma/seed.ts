/**
 * Database seed script.
 *
 * Creates:
 *  - Admin user
 *  - Demo tourist (US traveler visiting Ethiopia)
 *  - Demo service provider (verified hotel + tour operator)
 *  - 6 destinations including Addis Ababa
 *  - 3 hotels in Addis Ababa (ACTIVE listings)
 *  - 3 tour packages in Addis Ababa with guide info
 *  - 2 tour guides linked to the provider
 *
 * Run: npm run prisma:seed
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Generate available dates for the next 90 days
function generateDates(count = 30, capacityPerSlot = 10) {
  const dates = [];
  const start = new Date();
  for (let i = 1; i <= count; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    dates.push({
      date: d.toISOString().split("T")[0],
      capacity: capacityPerSlot,
      booked: 0,
    });
  }
  return dates;
}

async function main(): Promise<void> {
  console.log("🌱 Seeding database…\n");

  // ── Admin ────────────────────────────────────────────────────────────────────
  const adminHash = await bcrypt.hash("Admin@123", 12);
  await prisma.user.upsert({
    where: { email: "admin@tourethiopia.com" },
    update: {},
    create: {
      email: "admin@tourethiopia.com",
      passwordHash: adminHash,
      role: "ADMIN",
    },
  });
  console.log("✅ Admin:   admin@tourethiopia.com  /  Admin@123");

  // ── Demo tourist (American traveler) ─────────────────────────────────────────
  const touristHash = await bcrypt.hash("Tourist@123", 12);
  const touristUser = await prisma.user.upsert({
    where: { email: "tourist@example.com" },
    update: {},
    create: {
      email: "tourist@example.com",
      passwordHash: touristHash,
      role: "TOURIST",
      tourist: {
        create: {
          name: "James Wilson",
          age: 34,
          preferredActivities: ["history", "culture", "photography", "hiking"],
          budgetMin: 500,
          budgetMax: 3000,
          preferredDestinations: [
            "Addis Ababa",
            "Lalibela",
            "Simien Mountains",
          ],
        },
      },
    },
    include: { tourist: true },
  });
  console.log("✅ Tourist: tourist@example.com  /  Tourist@123");

  // ── Demo service provider (verified) ────────────────────────────────────────
  const providerHash = await bcrypt.hash("Provider@123", 12);
  const providerUser = await prisma.user.upsert({
    where: { email: "provider@addistours.com" },
    update: {},
    create: {
      email: "provider@addistours.com",
      passwordHash: providerHash,
      role: "SERVICE_PROVIDER",
      serviceProvider: {
        create: {
          businessName: "Addis Tours & Hotels",
          businessType: "TOUR_OPERATOR",
          contactEmail: "info@addistours.com",
          contactPhone: "+251-911-234-567",
          address: "Bole Road, Addis Ababa, Ethiopia",
          status: "VERIFIED",
        },
      },
    },
    include: { serviceProvider: true },
  });
  const provider = providerUser.serviceProvider!;
  console.log(
    "✅ Provider: provider@addistours.com  /  Provider@123  (VERIFIED)",
  );

  // ── Destinations ─────────────────────────────────────────────────────────────
  const destinationData = [
    {
      name: "Addis Ababa",
      description:
        "Addis Ababa ('New Flower') is Ethiopia's vibrant capital city at 2,355m altitude — the highest capital in Africa. It is the political hub of the continent, home to the African Union, and a city that blends ancient traditions with modern development. Must-sees include the National Museum (Lucy fossil), Mercato (Africa's largest open-air market), Holy Trinity Cathedral, and the lively Piazza district.",
      category: "City & Culture",
      region: "Addis Ababa",
      latitude: 9.0054,
      longitude: 38.7636,
      images: [
        "https://upload.wikimedia.org/wikipedia/commons/thumb/4/44/Addis_Abeba_Skyline.jpg/1200px-Addis_Abeba_Skyline.jpg",
        "https://upload.wikimedia.org/wikipedia/commons/thumb/5/56/Merkato_Addis_Ababa.jpg/1200px-Merkato_Addis_Ababa.jpg",
      ],
      activities: [
        "National Museum (Lucy fossil)",
        "Mercato market tour",
        "Holy Trinity Cathedral",
        "Ethiopian coffee ceremony",
        "Entoto Hill viewpoint",
        "Red Terror Martyrs Museum",
        "African Union headquarters tour",
        "Yod Abyssinia cultural dinner show",
      ],
      emergencyContacts: [
        { name: "Addis Ababa Police", phone: "991" },
        { name: "Ambulance", phone: "907" },
        { name: "Tourist Police", phone: "+251-11-515-6015" },
        { name: "Black Lion Hospital", phone: "+251-11-551-1211" },
        { name: "St. Paul's Hospital", phone: "+251-11-275-3822" },
      ],
    },
    {
      name: "Lalibela",
      description:
        "Lalibela is a town in the Amhara region renowned for its monolithic rock-cut churches. Designated a UNESCO World Heritage Site, its 11 medieval churches were carved from volcanic rock in the 12th century — often called the 'eighth wonder of the world'.",
      category: "Cultural & Historical",
      region: "Amhara",
      latitude: 12.0316,
      longitude: 39.0472,
      images: [
        "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Lalibela_Ethiopia.jpg/1200px-Lalibela_Ethiopia.jpg",
      ],
      activities: [
        "Rock-hewn church tours",
        "Ethiopian Orthodox ceremonies",
        "Photography",
        "Cultural festivals",
        "Highland hiking",
      ],
      emergencyContacts: [
        { name: "Lalibela Police Station", phone: "+251-333-600-009" },
        { name: "Lalibela Health Center", phone: "+251-333-600-200" },
      ],
    },
    {
      name: "Axum (Aksum)",
      description:
        "Axum is an ancient city in Tigray and one of the oldest continuously inhabited places in Africa. Capital of the Kingdom of Aksum, it is famous for its ancient obelisks, underground tombs, and the Church of Our Lady Mary of Zion.",
      category: "Cultural & Historical",
      region: "Tigray",
      latitude: 14.1231,
      longitude: 38.7259,
      images: [
        "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a9/Aksum_Obelisk.jpg/800px-Aksum_Obelisk.jpg",
      ],
      activities: [
        "Obelisk park tours",
        "Underground tomb exploration",
        "Church of St. Mary of Zion",
        "Archaeological museum",
      ],
      emergencyContacts: [
        { name: "Axum Police Station", phone: "+251-347-752-178" },
        { name: "Axum Hospital", phone: "+251-347-752-001" },
      ],
    },
    {
      name: "Simien Mountains National Park",
      description:
        "A UNESCO World Heritage Site in the Amhara region featuring dramatic highland scenery. Home to the Gelada baboon, Ethiopian wolf, and Walia ibex. Ras Dashen (4,550 m) is the highest peak in Ethiopia.",
      category: "Nature & Wildlife",
      region: "Amhara",
      latitude: 13.2177,
      longitude: 38.0664,
      images: [
        "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Simien_mountains_Gelada.jpg/1200px-Simien_mountains_Gelada.jpg",
      ],
      activities: [
        "Trekking and hiking",
        "Gelada baboon watching",
        "Ethiopian wolf spotting",
        "Ras Dashen summit climb",
        "Bird watching",
      ],
      emergencyContacts: [
        { name: "Simien Mountains Park HQ", phone: "+251-581-117-222" },
        { name: "Debark Hospital", phone: "+251-581-117-001" },
      ],
    },
    {
      name: "Danakil Depression",
      description:
        "One of the hottest places on Earth and among the most geologically fascinating. Features the Erta Ale volcano with its permanent lava lake and the colorful sulfuric acid pools of the Dallol hydrothermal field.",
      category: "Adventure & Geology",
      region: "Afar",
      latitude: 14.2417,
      longitude: 40.3,
      images: [
        "https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Erta_Ale_Lava_Lake.jpg/1200px-Erta_Ale_Lava_Lake.jpg",
      ],
      activities: [
        "Erta Ale volcano night hike",
        "Dallol sulfur springs tour",
        "Salt flat photography",
        "Camel caravan experience",
      ],
      emergencyContacts: [
        { name: "Afar Regional Emergency", phone: "+251-335-660-001" },
        { name: "Mekele Referral Hospital", phone: "+251-344-408-001" },
      ],
    },
    {
      name: "Omo Valley",
      description:
        "Home to over 16 distinct indigenous tribes including the Mursi, Hamer, Karo, and Dassanetch. A UNESCO World Heritage Site following the Omo River to Lake Turkana, offering unparalleled cultural diversity.",
      category: "Cultural & Tribal",
      region: "Southern Nations",
      latitude: 5.85,
      longitude: 36.08,
      images: [
        "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Mursi_women_Omo_Valley.jpg/800px-Mursi_women_Omo_Valley.jpg",
      ],
      activities: [
        "Tribal village visits",
        "Bull-jumping ceremony",
        "Hamer tribe market",
        "Omo River boat trip",
        "Bird watching",
      ],
      emergencyContacts: [
        { name: "Jinka Hospital", phone: "+251-467-750-001" },
        { name: "SNNPR Tourism Office", phone: "+251-462-200-001" },
      ],
    },
  ];

  const destMap: Record<string, string> = {};
  for (const dest of destinationData) {
    const existing = await prisma.destination.findFirst({
      where: { name: dest.name },
    });
    if (existing) {
      await prisma.destination.update({
        where: { id: existing.id },
        data: { ...dest, isActive: true },
      });
      destMap[dest.name] = existing.id;
      console.log(`🔄 Updated destination: ${dest.name}`);
    } else {
      const created = await prisma.destination.create({ data: dest });
      destMap[dest.name] = created.id;
      console.log(`✅ Created destination: ${dest.name}`);
    }
  }

  const addisId = destMap["Addis Ababa"]!;

  // ── Tour Guides ───────────────────────────────────────────────────────────────
  console.log("\n🧭 Seeding tour guides…");

  const guideData = [
    {
      name: "Dawit Bekele",
      email: "dawit@addistours.com",
      phone: "+251-911-100-111",
      languages: ["English", "Amharic", "French"],
      experience: "12 years",
      specialties: [
        "History & Archaeology",
        "Coffee Ceremony",
        "City Tours",
        "Museum Tours",
      ],
      bio: "Born and raised in Addis Ababa, Dawit holds a degree in Ethiopian History from Addis Ababa University. He has guided thousands of international visitors through the capital's rich heritage sites. Fluent in English and French, he specializes in making Ethiopian history accessible and fascinating for international visitors.",
      photoUrl: "https://randomuser.me/api/portraits/men/32.jpg",
      isAvailable: true,
    },
    {
      name: "Tigist Haile",
      email: "tigist@addistours.com",
      phone: "+251-922-200-222",
      languages: ["English", "Amharic", "Italian", "Arabic"],
      experience: "8 years",
      specialties: [
        "Cultural Tours",
        "Food & Cuisine",
        "Women Empowerment Tours",
        "Photography Tours",
      ],
      bio: "Tigist is a passionate cultural ambassador who grew up in a traditional Ethiopian household. She specializes in authentic culinary experiences, artisan market tours, and connecting female travelers with local women artisans. Her photography tours capture the soul of Addis Ababa's streets, markets, and people.",
      photoUrl: "https://randomuser.me/api/portraits/women/44.jpg",
      isAvailable: true,
    },
    {
      name: "Solomon Tesfaye",
      email: "solomon@addistours.com",
      phone: "+251-933-300-333",
      languages: ["English", "Amharic", "German"],
      experience: "15 years",
      specialties: [
        "Adventure Tours",
        "Hiking & Trekking",
        "Wildlife",
        "Multi-day Expeditions",
      ],
      bio: "Solomon is an adventurer at heart with 15 years of guiding experience across Ethiopia. He has led expeditions to Danakil Depression, Simien Mountains, and Omo Valley. He is certified in wilderness first aid and holds a license from the Ethiopian Tourism Organization. Based in Addis Ababa, he organizes multi-day tours across the country.",
      photoUrl: "https://randomuser.me/api/portraits/men/68.jpg",
      isAvailable: true,
    },
  ];

  for (const g of guideData) {
    const existing = await prisma.tourGuide.findFirst({
      where: { email: g.email, providerId: provider.id },
    });
    if (!existing) {
      await prisma.tourGuide.create({
        data: { ...g, providerId: provider.id },
      });
      console.log(`✅ Guide: ${g.name} (${g.languages.join(", ")})`);
    } else {
      await prisma.tourGuide.update({ where: { id: existing.id }, data: g });
      console.log(`🔄 Updated guide: ${g.name}`);
    }
  }

  // ── Hotel listings in Addis Ababa ─────────────────────────────────────────────
  console.log("\n🏨 Seeding hotel listings…");

  const hotelListings = [
    {
      name: "Sheraton Addis",
      description:
        "Five-star luxury hotel set on 12 acres of lush gardens in the heart of Addis Ababa. Features 8 world-class restaurants, a stunning outdoor pool, spa, and panoramic views of the city. The preferred hotel for heads of state and international business travelers.",
      category: "ACCOMMODATION" as const,
      price: 280,
      images: [
        "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Sheraton_Addis.jpg/1200px-Sheraton_Addis.jpg",
        "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800",
      ],
      amenities: [
        "Free WiFi",
        "Swimming Pool",
        "Spa & Wellness",
        "8 Restaurants",
        "Business Center",
        "Airport Shuttle",
        "24h Room Service",
        "Fitness Center",
        "Concierge",
      ],
      availableDates: generateDates(60, 50),
      status: "ACTIVE" as const,
    },
    {
      name: "Radisson Blu Hotel Addis Ababa",
      description:
        "Contemporary 4-star hotel in the diplomatic district near Bole International Airport. Known for its stylish rooms, rooftop pool, and excellent service. Ideal for both business and leisure travelers.",
      category: "ACCOMMODATION" as const,
      price: 150,
      images: [
        "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=800",
        "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=800",
      ],
      amenities: [
        "Free WiFi",
        "Rooftop Pool",
        "Restaurant & Bar",
        "Airport Shuttle",
        "Gym",
        "Parking",
        "Business Center",
        "Room Service",
      ],
      availableDates: generateDates(60, 80),
      status: "ACTIVE" as const,
    },
    {
      name: "Kuriftu Resort & Spa Addis",
      description:
        "Ethiopia's premier boutique resort brand, offering an authentic Ethiopian luxury experience. Beautifully designed rooms blending traditional craftsmanship with modern comfort. Renowned for its spa treatments using local herbs and oils, and its outstanding Ethiopian cuisine.",
      category: "ACCOMMODATION" as const,
      price: 120,
      images: [
        "https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?w=800",
        "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800",
      ],
      amenities: [
        "Free WiFi",
        "Ethiopian Spa",
        "Traditional Restaurant",
        "Garden",
        "Cultural Shows",
        "Coffee Ceremony",
        "Parking",
        "Room Service",
      ],
      availableDates: generateDates(60, 30),
      status: "ACTIVE" as const,
    },
    {
      name: "Intercontinental Addis",
      description:
        "Iconic 5-star hotel with spectacular panoramic views over the city. Located in the heart of Addis Ababa close to the African Union. Features a large outdoor swimming pool, multiple dining options, and full business facilities.",
      category: "ACCOMMODATION" as const,
      price: 200,
      images: [
        "https://images.unsplash.com/photo-1455587734955-081b22074882?w=800",
      ],
      amenities: [
        "Free WiFi",
        "Swimming Pool",
        "3 Restaurants",
        "Bar & Lounge",
        "Spa",
        "Fitness Center",
        "Business Center",
        "Airport Shuttle",
        "Valet Parking",
      ],
      availableDates: generateDates(60, 60),
      status: "ACTIVE" as const,
    },
  ];

  for (const hotel of hotelListings) {
    const existing = await prisma.serviceListing.findFirst({
      where: { name: hotel.name, providerId: provider.id },
    });
    if (!existing) {
      await prisma.serviceListing.create({
        data: { ...hotel, providerId: provider.id, destinationId: addisId },
      });
      console.log(`✅ Hotel: ${hotel.name} — $${hotel.price}/night`);
    } else {
      await prisma.serviceListing.update({
        where: { id: existing.id },
        data: { ...hotel, destinationId: addisId },
      });
      console.log(`🔄 Updated hotel: ${hotel.name}`);
    }
  }

  // ── Tour packages in Addis Ababa ──────────────────────────────────────────────
  console.log("\n🎒 Seeding tour packages…");

  const tourPackages = [
    {
      name: "Addis Ababa City Highlights — Full Day",
      description:
        "The ultimate introduction to Ethiopia's capital. Visit the National Museum to see 'Lucy' (Australopithecus afarensis — oldest known human ancestor), explore the vibrant Mercato market, tour Holy Trinity Cathedral, enjoy an authentic Ethiopian coffee ceremony, and end with a traditional dinner show at Yod Abyssinia.",
      category: "TOUR_PACKAGE" as const,
      price: 85,
      images: [
        "https://upload.wikimedia.org/wikipedia/commons/thumb/4/44/Addis_Abeba_Skyline.jpg/1200px-Addis_Abeba_Skyline.jpg",
      ],
      amenities: [
        "Hotel pickup & drop-off",
        "Lunch included",
        "Entrance fees included",
        "Professional guide",
        "Air-conditioned vehicle",
      ],
      availableDates: generateDates(60, 12),
      guideInfo: {
        name: "Dawit Bekele",
        experience: "12 years",
        languages: ["English", "French", "Amharic"],
        contact: "+251-911-100-111",
      },
      status: "ACTIVE" as const,
    },
    {
      name: "Ethiopian Culture & Coffee Experience",
      description:
        "An immersive half-day tour celebrating Ethiopia's most iconic cultural exports. Start with a traditional coffee ceremony in a local home, visit a tej (honey wine) house, explore the colorful Churchill Avenue artisan shops, and visit the Ethnological Museum inside the former Emperor Haile Selassie's palace.",
      category: "TOUR_PACKAGE" as const,
      price: 55,
      images: [
        "https://images.unsplash.com/photo-1447933601403-0c6688de9d35?w=800",
      ],
      amenities: [
        "Hotel pickup",
        "Coffee tasting included",
        "Tej tasting included",
        "Professional guide",
        "Small group (max 8)",
      ],
      availableDates: generateDates(60, 8),
      guideInfo: {
        name: "Tigist Haile",
        experience: "8 years",
        languages: ["English", "Italian", "Arabic", "Amharic"],
        contact: "+251-922-200-222",
      },
      status: "ACTIVE" as const,
    },
    {
      name: "Photography Walk: Hidden Addis Ababa",
      description:
        "A unique 4-hour photography tour through the lesser-known corners of Addis Ababa. Discover colorful street art in Piazza, the old Merkato neighborhood, traditional blacksmiths and weavers at work, and the stunning Entoto Hill viewpoint for panoramic city shots. Perfect for photographers and curious travelers.",
      category: "TOUR_PACKAGE" as const,
      price: 65,
      images: [
        "https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?w=800",
      ],
      amenities: [
        "Hotel pickup",
        "Photography tips",
        "Small group (max 6)",
        "Local snacks",
        "Professional guide",
      ],
      availableDates: generateDates(60, 6),
      guideInfo: {
        name: "Tigist Haile",
        experience: "8 years",
        languages: ["English", "Italian", "Amharic"],
        contact: "+251-922-200-222",
      },
      status: "ACTIVE" as const,
    },
    {
      name: "4-Day Ethiopia Essential (Addis + Lalibela)",
      description:
        "Ethiopia's most popular multi-day tour for first-time visitors. Day 1: Addis Ababa city tour — National Museum, Mercato, cultural dinner. Day 2: Fly to Lalibela, afternoon church tour. Day 3: Full day Lalibela rock-hewn churches with expert guide. Day 4: Return flight to Addis, departure. Includes domestic flights.",
      category: "TOUR_PACKAGE" as const,
      price: 850,
      images: [
        "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Lalibela_Ethiopia.jpg/1200px-Lalibela_Ethiopia.jpg",
      ],
      amenities: [
        "Domestic flights included",
        "3-night accommodation",
        "All meals included",
        "Entrance fees",
        "Airport transfers",
        "Expert guide throughout",
      ],
      availableDates: generateDates(60, 8),
      guideInfo: {
        name: "Solomon Tesfaye",
        experience: "15 years",
        languages: ["English", "German", "Amharic"],
        contact: "+251-933-300-333",
      },
      status: "ACTIVE" as const,
    },
  ];

  for (const tour of tourPackages) {
    const existing = await prisma.serviceListing.findFirst({
      where: { name: tour.name, providerId: provider.id },
    });
    if (!existing) {
      await prisma.serviceListing.create({
        data: { ...tour, providerId: provider.id, destinationId: addisId },
      });
      console.log(`✅ Tour: ${tour.name} — $${tour.price}/person`);
    } else {
      await prisma.serviceListing.update({
        where: { id: existing.id },
        data: { ...tour, destinationId: addisId },
      });
      console.log(`🔄 Updated tour: ${tour.name}`);
    }
  }

  // ── Also seed listings for Lalibela ─────────────────────────────────────────
  const lalibelaId = destMap["Lalibela"];
  if (lalibelaId) {
    const lalibelaHotel = {
      name: "Lalibela Lodge",
      description:
        "Charming mountain lodge perched on a cliff with breathtaking views of the Lalibela valley. Traditional tukul-style rooms, excellent Ethiopian cuisine, and guided church tours included.",
      category: "ACCOMMODATION" as const,
      price: 80,
      images: [
        "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800",
      ],
      amenities: [
        "Free WiFi",
        "Restaurant",
        "Church Tour Included",
        "Mountain Views",
        "Cultural Shows",
      ],
      availableDates: generateDates(60, 20),
      status: "ACTIVE" as const,
    };
    const existingLalibela = await prisma.serviceListing.findFirst({
      where: { name: lalibelaHotel.name, providerId: provider.id },
    });
    if (!existingLalibela) {
      await prisma.serviceListing.create({
        data: {
          ...lalibelaHotel,
          providerId: provider.id,
          destinationId: lalibelaId,
        },
      });
      console.log(
        `✅ Hotel: ${lalibelaHotel.name} — $${lalibelaHotel.price}/night`,
      );
    }
  }

  console.log("\n✅ Seeding complete!");
  console.log("═══════════════════════════════════════════════");
  console.log("  Admin:    admin@tourethiopia.com  /  Admin@123");
  console.log("  Tourist:  tourist@example.com     /  Tourist@123");
  console.log("  Provider: provider@addistours.com /  Provider@123");
  console.log("═══════════════════════════════════════════════");
  console.log("\n  Addis Ababa: 4 hotels + 4 tour packages + 3 guides");
  console.log("  Lalibela:    1 hotel");
  console.log("═══════════════════════════════════════════════");
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    throw err;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
