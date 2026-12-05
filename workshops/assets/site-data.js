/* ============================================================
   11:11 WORKSHOPS: THE ONLY FILE YOU EDIT TO OPEN REGISTRATION
   ------------------------------------------------------------
   For each workshop and language (ua / en):
     status: "soon"  = registration closed, button shows "Registration soon"
             "open"  = registration open, button opens the link below
     date:   text shown on the page, e.g. "Середа, 11 листопада"
     time:   text shown on the page, e.g. "11:00 ET"
     link:   PAID  = Stripe payment link (https://buy.stripe.com/...)
             FREE  = Google Form link (https://forms.gle/...)
   Individual sessions (i1, i2) also take  price: 125   (a number, no $).
   Nothing else on the site needs to change.
   ============================================================ */
window.SITE1111 = {
  announce: "https://instagram.com/xixistrategy",
  events: {
    f1: { ua: { status: "soon", date: "", time: "", link: "" }, en: { status: "soon", date: "", time: "", link: "" } },
    f2: { ua: { status: "soon", date: "", time: "", link: "" }, en: { status: "soon", date: "", time: "", link: "" } },
    f3: { ua: { status: "soon", date: "", time: "", link: "" }, en: { status: "soon", date: "", time: "", link: "" } },
    f4: { ua: { status: "soon", date: "", time: "", link: "" }, en: { status: "soon", date: "", time: "", link: "" } },
    f5: { ua: { status: "soon", date: "", time: "", link: "" }, en: { status: "soon", date: "", time: "", link: "" } },
    f6: { ua: { status: "soon", date: "", time: "", link: "" }, en: { status: "soon", date: "", time: "", link: "" } },
    m1: { ua: { status: "soon", date: "", time: "", link: "" }, en: { status: "open", date: "Saturday, November 28, 2026", time: "11:00 ET", link: "https://www.eventbrite.com/e/where-to-start-when-you-have-no-resources-tickets-2004248054885" } },
    // P1: Nov 11 (UA) and Nov 21 (EN) sessions have taken place. Set status "open" and a new date to reopen.
    p1: { ua: { status: "soon", date: "Нова дата скоро", time: "11:00 ET", link: "https://buy.stripe.com/3cIfZgeidceIfKW5MCaR200" }, en: { status: "soon", date: "New date coming soon", time: "11:00 ET", link: "https://buy.stripe.com/aFa7sK1vrceIgP0ej8aR20e" } },
    p2: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/28E9ASb61baE9mya2SaR201" }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/28E9ASb61baE9mya2SaR201" } },
    p3: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/8x28wOgql0w0eGScb0aR202" }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/8x28wOgql0w0eGScb0aR202" } },
    p4: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/dRm5kCeidguY0Q21wmaR203" }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/dRm5kCeidguY0Q21wmaR203" } },
    p5: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/7sYeVc7TPemQcyKdf4aR204" }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/7sYeVc7TPemQcyKdf4aR204" } },
    p6: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/6oUcN4b610w06am1wmaR205" }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/6oUcN4b610w06am1wmaR205" } },
    p7: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/bJe14m0rn5Qk56i1wmaR209" }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/bJe14m0rn5Qk56i1wmaR209" } },
    p8: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/7sY14mca57YsaqCgrgaR206" }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/7sY14mca57YsaqCgrgaR206" } },
    p9: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/dRm9AS1vr92weGS7UKaR207" }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/dRm9AS1vr92weGS7UKaR207" } },
    p10: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/9B628q7TP6UoeGS0siaR208" }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/9B628q7TP6UoeGS0siaR208" } },
    p11: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/4gM5kCgql1A48iucb0aR20a" }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/4gM5kCgql1A48iucb0aR20a" } },
    series: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/28E8wO3Dz3IcdCOej8aR20b" }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/28E8wO3Dz3IcdCOej8aR20b" } },
    // n1-n4: new workshops (Dec 2026, from the UABIN one-pager). Add a Stripe link and set status "open" to start registration.
    n1: { ua: { status: "soon", date: "", time: "", link: "" }, en: { status: "soon", date: "", time: "", link: "" } },
    n2: { ua: { status: "soon", date: "", time: "", link: "" }, en: { status: "soon", date: "", time: "", link: "" } },
    n3: { ua: { status: "soon", date: "", time: "", link: "" }, en: { status: "soon", date: "", time: "", link: "" } },
    n4: { ua: { status: "soon", date: "", time: "", link: "" }, en: { status: "soon", date: "", time: "", link: "" } },
    i1: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/5kQ7sKde94MggP07UKaR20c", price: 125 }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/5kQ7sKde94MggP07UKaR20c", price: 125 } },
    i2: { ua: { status: "open", date: "", time: "", link: "https://buy.stripe.com/aFa6oG2zv92w8iucb0aR20d", price: 125 }, en: { status: "open", date: "", time: "", link: "https://buy.stripe.com/aFa6oG2zv92w8iucb0aR20d", price: 125 } },
  }
};
