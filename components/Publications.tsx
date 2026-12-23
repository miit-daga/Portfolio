'use client';
import React from 'react';
import { HoverEffectPublications } from "@/components/ui/card-hover-effect-publications"; // New import
import Heading from "@/components/Heading";
import { accentVars, getSection } from "@/constants/sections";
import { OrcidIcon } from "@/components/ui/orcid-icon";
import { ORCID_URL } from "@/lib/orcid";

export const Publications = [
    {
        type: "journal" as const,
        venue: "Results in Engineering · Elsevier",
        title: "Reusability of Public Run-to-Failure Datasets for Reliability Prognostics: A Three-Leg Audit of Target Determination, Event Provenance, and Clock-Like Channels",
        description: "Remaining-life models are trained on public run-to-failure datasets, yet none of four audited releases states whether its target and channels can support that task. A three-leg audit scores the released dataset and fits no model. It tests whether the released target is determined by record length, grades how the documentation establishes the failure event, and screens each channel against a clock null, asking whether its excursion grows in proportion to unit lifetime. A polymer extrusion filter’s released lifetime equals its row count in 55 of 60 runs. The same eleven FEMTO bearings give a target set by definition when released to failure, and one that record length does not determine when truncated (R² = 0.092). Passing the screen rules out a lifetime-proportional excursion but does not show that a channel senses damage, and the test has low power at seventeen units. On the C-MAPSS turbofan simulator, with the audit re-run inside each training fold, channels that pass improve on an age-based prediction with a skill of 0.379 and exceed clock-like channels by 0.060, a margin that shrinks under post hoc size matching. Both margins stay above zero in a four-group stress test that resamples whole sub-datasets. In a post hoc ranking, channels nearest a clock form weaker sets than random ones of equal size, so the screen points to a weaker channel set. The physical deposits do not clearly repeat this. The audit also found five release-versus-documentation disagreements, three of them in a release with several versions.",
        link: "https://doi.org/10.1016/j.rineng.2026.114829",
        visual: "audit" as const,
        tldr: "Models that predict how long a machine has left are trained on public run-to-failure datasets, but nobody checks whether those datasets can actually teach that. This audit checks the released files themselves, without training a model. In one dataset a filter's recorded lifetime simply equals how many rows it has in 55 of 60 runs, so a model can score well just by counting. On a jet-engine simulator, the sensors that pass the audit beat an age-only guess, and the audit found five places where datasets disagree with their own documentation.",
        cite: {
            bibtex: `@article{daga2027runtofailure,
  title     = {Reusability of public run-to-failure datasets for reliability prognostics: A three-leg audit of target determination, event provenance, and clock-like channels},
  author    = {Daga, Miit and Ramu, Swarna Priya},
  journal   = {Results in Engineering},
  volume    = {33},
  pages     = {114829},
  year      = {2027},
  publisher = {Elsevier},
  doi       = {10.1016/j.rineng.2026.114829}
}`,
            apa: "Daga, M., & Ramu, S. P. (2027). Reusability of public run-to-failure datasets for reliability prognostics: A three-leg audit of target determination, event provenance, and clock-like channels. Results in Engineering, 33, 114829. https://doi.org/10.1016/j.rineng.2026.114829",
        },
    },
    {
        type: "journal" as const,
        venue: "Array · Elsevier",
        title: "VeriX-Anon: A multi-layered framework for mathematically verifiable outsourced target-driven data anonymization",
        description: "Organizations increasingly outsource privacy-sensitive data transformations to cloud providers, yet no practical mechanism lets the data owner verify that the contracted algorithm was faithfully executed. VeriX-Anon is a multi-layered verification framework for outsourced Target-Driven k-anonymization combining three orthogonal mechanisms: deterministic verification via Merkle-style hashing of an Authenticated Decision Tree, probabilistic verification via Boundary Sentinels and exact-duplicate Twins with cryptographic identifiers, and utility-based verification via Explainable AI fingerprinting that compares SHAP value distributions before and after anonymization using the Wasserstein distance. Across seven cross-domain datasets and four cloud profiles (28 scenarios), against Lazy (drops records), Dumb (fake hash), and Approximate (valid hash) adversaries, VeriX-Anon detects 25 of 28 deviations under a fixed threshold and 27 of 28 once the threshold is calibrated per dataset, with no false alarms. No single layer achieved this alone. The XAI layer was the only mechanism that caught the Approximate adversary, succeeding on six of seven datasets and missing only a high-dimensional case where honest generalization shifts SHAP as much as the attack. Target-Driven anonymization preserved significantly more utility than blind splitting, with mean F1 gaps of +0.058 to +0.362 and Wilcoxon p ≤ 0.001 on six of seven datasets. Client-side verification completes under one second at one million rows. The threat model covers three empirically evaluated profiles and one theoretical Informed Attacker unable to defeat the cryptographic salt. Sentinel evasion probability ranges from near-zero to 0.82 for the most imbalanced data, which the twin layer offsets in every scenario.",
        link: "https://doi.org/10.1016/j.array.2026.101169",
        visual: "verix" as const,
        tldr: "When a company pays a cloud provider to anonymise sensitive data, it has no way to check the job was actually done. VeriX-Anon hides three kinds of tripwire in the data (a cryptographic fingerprint, planted decoy records, and an AI check on the data's shape) so the owner can catch shortcuts. It caught 27 of 28 cheating attempts with no false alarms, and checking takes under a second, even at a million rows.",
        cite: {
            bibtex: `@article{daga2026verixanon,
  title     = {VeriX-Anon: A multi-layered framework for mathematically verifiable outsourced target-driven data anonymization},
  author    = {Daga, Miit and Ramu, Swarna Priya},
  journal   = {Array},
  volume    = {31},
  pages     = {101169},
  year      = {2026},
  publisher = {Elsevier},
  doi       = {10.1016/j.array.2026.101169}
}`,
            apa: "Daga, M., & Ramu, S. P. (2026). VeriX-Anon: A multi-layered framework for mathematically verifiable outsourced target-driven data anonymization. Array, 31, 101169. https://doi.org/10.1016/j.array.2026.101169",
        },
    },
    {
        type: "journal" as const,
        venue: "Machine Learning with Applications · Elsevier",
        title: "HemoCline: Threshold gap dynamics in cumulative-link ordinal models for imbalanced blood cell maturation",
        description: "In cumulative-link ordinal models, the probability of any interior stage is bounded by threshold spacing: P_max(g) = 2σ(g/2) − 1. This bound is elementary, but its interaction with gradient-based training under class imbalance is not. The gaps widen only under pressure from interior samples sitting near their thresholds; before features separate the stages, too few are positioned there, so narrow gaps reinforce. We characterize this feedback loop and derive the minimum gap g_min(τ) for a target interior recall. We validate the analysis with HemoCline, a 532K-parameter network pairing an MBConv backbone with a hierarchical cumulative-link head for blood cell maturation staging (167:1 class imbalance). Trained from scratch without ImageNet pretraining, HemoCline reaches 98.79 ± 0.17% accuracy / 98.86 ± 0.18% macro-F1 on Barcelona PBC (8 classes) and 93.36 ± 0.89% accuracy / 79.53 ± 1.45% macro-F1 on KU-Optofil (13 classes). Against MobileNetV3-Small trained from scratch under an identical recipe, it matches accuracy using 2.9× fewer parameters, with higher macro-F1, maturation-chain F1, and calibration. Across five seeds, removing the ordinal structure costs 0.030 maturation-chain F1, and CORN (Conditional Ordinal Regression for Neural networks), which avoids the P_max ceiling by construction, is statistically indistinguishable from the cumulative-link head (−0.008 macro-F1), its only per-class deficit falling on Metamyelocyte. The optimizer self-widens narrow gaps from 1.0 to 2.0 without intervention, and a gap-floor regularizer derived from g_min proves inactive at the working initialization. Two pre-specified hypotheses were falsified under a five-seed deployment-readiness protocol.",
        link: "https://doi.org/10.1016/j.mlwa.2026.101031",
        visual: "hemocline" as const,
        tldr: "Blood cells mature through four stages, and the early ones are rare: in one dataset the most mature stage outnumbers the earliest 167 to 1. Models that respect that order have a hidden ceiling on how likely the in-between stages can ever be, and under that imbalance they can get stuck below it. The paper works out the ceiling and the fix, and HemoCline, a small 532K-parameter network, reaches 98.8% accuracy on one dataset and 93.4% at 167:1 imbalance, matching a model almost three times its size.",
        cite: {
            bibtex: `@article{daga2026hemocline,
  title={HemoCline: Threshold gap dynamics in cumulative-link ordinal models for imbalanced blood cell maturation},
  author={Daga, Miit and Bommineni, Kundanika Reddy and Ramu, Swarna Priya},
  journal={Machine Learning with Applications},
  volume={26},
  pages={101031},
  year={2026},
  publisher={Elsevier},
  doi={10.1016/j.mlwa.2026.101031}
}`,
            apa: "Daga, M., Bommineni, K. R., & Ramu, S. P. (2026). HemoCline: Threshold gap dynamics in cumulative-link ordinal models for imbalanced blood cell maturation. Machine Learning with Applications, 26, 101031. https://doi.org/10.1016/j.mlwa.2026.101031",
        },
    },
    {
        type: "patent" as const,
        venue: "Indian Patent",
        status: "Published · filed Sep 2025",
        title: "Co-inventor, AI Powered Smart Disease Detection",
        description: "A multi-crop diagnostic system using deep learning to achieve 99.3% accuracy in under 2.5 seconds. The invention discloses a system and method for rapid plant disease diagnosis across multiple crop species, supporting at least five plant species including coconut, rubber, black gram, turmeric, and eggplant. It enables high accuracy detection without specialized hardware, addressing critical needs in modern agriculture. The work has been filed as Indian Patent Application No. 202541082595 in September 2025.",
        link: "",
        visual: "patent" as const,
        tldr: "A system that spots disease in the leaves of five crops, including coconut, rubber and turmeric, from an ordinary photo, with 99.3% accuracy in under 2.5 seconds and no special hardware. Filed as an Indian patent in September 2025, and now published.",
    },
];

const PublicationsSection = () => {
    const items = Publications.map(pub => ({
        type: pub.type,
        venue: pub.venue,
        status: "status" in pub ? pub.status : undefined,
        title: pub.title,
        description: pub.description,
        link: pub.link || '',
        visual: pub.visual,
        tldr: pub.tldr,
        cite: "cite" in pub ? pub.cite : undefined,
    }));

    return (
        <div className="max-w-5xl mx-auto px-8 py-16" id="publications" style={accentVars(getSection("publications"))}>
            <Heading section="publications" />
            <p data-sky-avoid className="mt-4 text-center text-sm md:text-base text-neutral-400">
                A few highlights below, drawn from 13 Scopus-indexed papers (with more under review), plus a book chapter and a published patent.
            </p>
            {/* The whole list lives on ORCID */}
            <div className="mt-4 flex justify-center">
                <a
                    href={ORCID_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-sm text-neutral-200 transition-colors hover:border-[rgba(var(--accent-rgb),0.6)] hover:bg-[rgba(var(--accent-rgb),0.08)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(var(--accent-rgb),0.7)]"
                >
                    <OrcidIcon className="h-4 w-4 shrink-0" />
                    <span className="font-medium">Full publication record on ORCID</span>
                    <span className="font-mono text-[11px] text-neutral-400 transition-colors group-hover:text-neutral-300">{ORCID_URL} ↗</span>
                </a>
            </div>
            <HoverEffectPublications items={items} />
        </div>
    );
};

export default PublicationsSection;
