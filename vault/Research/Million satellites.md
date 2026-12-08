# What if 1 million satellites circled Earth? (research, 2026-12-08)
For [[Backlog]] #22. Page fetches (FCC, ESA, arXiv, CNBC) were blocked, so **every figure comes from WebSearch summaries**. **(2°)** = press or secondary only: check before it goes on screen. **ours** = our arithmetic.

**FCC status (use this wording):** On 25 Nov 2026 the FCC Space Bureau (Order DA 26-1273) *granted in part and deferred in part* SpaceX's "Starmind" orbital-data-centre application. It licenses **up to** 1,000,000 satellites in six shells at ~500–1,002 km (SpaceX had asked for 500–2,000 km). Deployment is cleared only **below 600 km**; the 4 higher shells wait for an acceptable debris plan. Milestones: first satellite by Nov 2033, 10% by 2035, 50% by 2038, all by 2040, or the licence lapses. None are built; SpaceX says launches start in 2027 (2°). Script: "US regulators licensed SpaceX to launch up to a million satellites". Not "approved / launching a million".

## Other filings
- **30 Jan 2026:** SpaceX files (FCC accepts it for filing 4 Feb, DA 26-113): ≤1M sats, 500–2,000 km, 30° + sun-synchronous, shells ≤50 km thick, solar-powered AI compute, "a first step towards becoming a Kardashev II-level civilization" (2°). Amazon ("lofty ambition rather than a real plan"), Viasat and the AAS opposed; petitions denied. Earthjustice: approved with no environmental review.
- **9 Jan 2026:** the FCC grants 7,500 more Starlink Gen2 (15,000 Gen2 in total) and defers the other 14,988. **Late Dec 2025:** China files ~14 constellations with the ITU (CTC-1 and CTC-2 at 96,714 each, ~200,000 in total). That is ITU paperwork, not approval. **2026:** SpaceX lowers ~4,400 Starlinks from 550 to 480 km for safety.

## Numbers
| Quantity | Value | Source |
|---|---|---|
| Active satellites | 17,099 (26 Oct 2026); other trackers 16–18k | McDowell catalogue via press (2°) |
| Starlink in orbit / working | 11,177 / 11,162 (6 Dec 2026) → ~65% of active (ours) | McDowell via KeepTrack (2°) |
| Debris >10 cm / 1–10 cm / 1 mm–1 cm | ~68,450 / ~1.5 million / ~230 million (model, Feb 2026 population; 2025: 54k / 1.2M / 140M) | ESA MASTER-8 statistics page, updated 2 Nov 2026 |
| Regularly tracked objects | ~47,000 | ESA statistics page (2°) |
| Naked-eye stars | 9,096 in the whole sky (to mag 6.5); about half above the horizon at once | Yale Bright Star Cat. via Sky & Telescope |
| Satellites above a typical (UK) town after dark | ~710 above the horizon, ~105 sunlit (Nov 2026) | Accu Components, **not peer-reviewed** |
| 26,000-sat sky | ~260 brighter than mag 6 at astronomical twilight, ~95% near the horizon | Hainaut & Williams 2020, A&A 636 A121 |
| 65,000-sat sky | at ~50° latitude near the solstice, "1 in 15 points of light" is a satellite | Lawler, Boley & Rein 2022, AJ 163 21 (press wording) |
| Hubble images with a trail | 2.7% (2002–21); ACS/WFC 2.8% (2002–05) → 4.3% (2018–21) | Kruk et al. 2023, Nat. Astron. 7, 262 |
| 560,000-sat projection | ~1 in 3 Hubble images; >96% of exposures for SPHEREx, ARRAKIHS, Xuntian | Borlaff et al. 2025, Nature 648, 51 |
| Rubin/LSST | ~10% of images streaked at 40,000 sats (most twilight ones); up to 30% with full Starlink | Rubin FAQ and 2022 statement |
| Starlink dodges (6-month reports) | ~50,000 (Dec 23–May 24) → 144,404 (Dec 24–May 25) → 148,696 (Jun–Nov 25) → **207,152 (Dec 25–May 26)** | SpaceX semi-annual reports to the FCC, via press |
| Dodges per Starlink per year | Gen1 ~36, Gen2 ~46 | same report (2°) |
| CRASH clock (expected time to a catastrophic collision if all manoeuvres stop) | v1 (Dec 2025): **2.8 d** (Jun 2025) vs **121 d** (2018). Revised: **5.5 d** vs **164 d**; **2.5 d** on 4 May 2026 | Thiele, Heiland, Boley & Lawler, arXiv 2512.09643, **preprint** |
| Iridium 33 × Cosmos 2251 (10 Feb 2009) | 11.7 km/s at ~789 km; ~2,300 catalogued fragments (1,668 + 628) | NASA / SpaceNews via Wikipedia |
| Fengyun-1C ASAT (11 Jan 2007) | 3,378 catalogued (NASA 2013); 3,430 (Guinness) → say "over 3,000" | NASA (Liou), CelesTrak |
| Kosmos 1408 ASAT (15 Nov 2021) | ≥1,500 trackable pieces | US government via press |
| 1 cm fragment at 10 km/s | ESA: "impact energy corresponding to the explosive force of a hand grenade"; also "the same amount of destructive energy as a small car crashing at 40 km/h" | ESA hypervelocity page; ESA debris infographic |
| Starlink life / re-entries | "5+ years" design life; 1–2 a day (McDowell, Oct 2025); 260 deorbited Dec 25–May 26 ≈ 1.4/day (ours) | Starlink safety docs; press; SpaceX report |
| Alumina from re-entry | ~30 kg per 250 kg satellite; 17 t (2022) → 360 t/yr if planned constellations fly. Ozone loss **not quantified** | Ferreira et al. 2024, GRL |
| Spacecraft metals in the stratosphere | ~10% of sulfuric-acid particles >120 nm; up to ~50% projected | Murphy et al. 2023, PNAS 120, e2313374120 |
| Orbital data centres | Claimed: dawn-dusk sun-synchronous orbit rides the day/night line → near-constant sun (">99%", 2°), no weather; radiators reject heat. Fact: a vacuum has no air for cooling, so every watt becomes heat to radiate: ~1,200–1,600 m² per MW at ~20 °C. AWS CEO: "far from reality" | IEEE Spectrum, Starcloud paper (2°) |

## Arithmetic (all ours)
1. **Spacing:** a shell at 550 km has r = 6,921 km, so area 4πr² ≈ 6.0×10⁸ km² ÷ 1M ≈ 600 km² each → **~25 km apart** (17k sats today → ~190 km). Orbit speed 7.6 km/s (95 min per lap); 25 km at a 10 km/s closing speed = 2.5 s.
2. **Re-entries:** 1M ÷ 5 yr = 200,000/yr ≈ **550/day ≈ one every 2.6 min** (~400× today's ~1.4/day). At 250 kg each: 200,000 × 30 kg ≈ **6,000 t alumina/yr** (350× 2022). Starmind mass is unknown; heavier means more.
3. **Dodges scale ~N²:** 1M ÷ 11,162 ≈ 90 → each sat dodges 46 × 90 ≈ 4,100/yr ≈ **11/day**; in total ≈ 414,000/yr × 90² ≈ 3.3 billion/yr ≈ **9 million/day (~100/s)**.
4. **CRASH clock ∝ 1/N²:** 5.5 d × (12,000 ÷ 1M)² ≈ **70 s**, so roughly "a minute". Crude: spreading over 500–1,002 km would stretch it, perhaps to minutes.
5. **Sky:** Lawler: sats = stars ÷ 14 at 65k; × 15.4 → sats ≈ 1.1 × stars → **~1 in 2 points of light**. Hainaut: 260 × (1M ÷ 26k) ≈ **10,000 naked-eye sats at twilight** vs ~4,500 stars above the horizon (~2 : 1). Plain count: 1M ÷ 9,096 ≈ **110 satellites per naked-eye star**.
6. **Telescopes (Poisson, streaks ∝ N):** Hubble 1 in 3 at 560k → **~1 in 2 at 1M**; Rubin 10% at 40k → **~93% at 1M**.
7. **1 cm check:** an aluminium sphere is 1.4 g; ½mv² at 10 km/s = 71 kJ, about a 1 t car at 43 km/h (62 kJ at 40 km/h), so ESA's car line holds. **Radiator:** σT⁴, 293 K, ε 0.9, two sides → ~1,330 m² per MW.

## Caveats
- The scalings assume today's brightness, orbits and dodge thresholds. Starmind sats are larger (the AAS says brighter) and higher (sunlit longer), so the sky could be worse. Wider shells lower the collision numbers.
- The CRASH clock is a non-peer-reviewed preprint whose numbers changed between versions. It measures resilience: "not saying Kessler syndrome is days away" (Thiele). "1 in 15" is press wording; the abstract says "a few percent… all night near the solstice". The Accu study is not peer-reviewed.
- Some outlets date the order 28 Nov. SpaceX had 30 days (to ~25 Dec) to decline the conditions. Kessler & Cour-Palais 1978 (JGR 83, 2637): collision fragments raise the odds of more collisions, so a debris belt grows. The name "Kessler syndrome" was coined later.

## Twist candidates
1. **CRASH clock:** if every satellite stopped dodging today, a big crash is expected within days (5.5; it was 164 in 2018). With a million: about a minute (ours).
2. **More satellites than stars:** 110 satellites for every star you can see; at dusk, about 2 visible satellites per visible star (ours).
3. **Metal rain:** one satellite burning up every ~3 minutes, and spacecraft metal is already inside 1 in 10 stratospheric droplets (Murphy 2023).

## Narration numbers (rounded)
- "licensed for up to a million" · "about 17,000 working satellites today, two in three are Starlink" · "about 25 km apart"
- "each one dodging ~10 times a day, 9 million dodges a day" (ours) · "a crash expected in days today, in about a minute then" (ours)
- "a 1 cm bolt hits like a hand grenade" (ESA) · "2009: two satellites met at 42,000 km/h, 2,000+ pieces"
- "550 burn up every day, one every 3 minutes" (ours) · "half the lights in the sky would be satellites" (ours) · "half of Hubble's photos streaked" (ours)
