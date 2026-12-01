# Five competing directions
D1 preset morphology: role/cardinality lookup into prevalidated responsive variants; O(n) binding, strongest predictability, limited novelty.
D2 constraint grammar: bounded recursive productions with hard min-width/order/accessibility constraints and local candidate scoring; expressive, potential solver cost.
D3 progressive editorial commit: reserve only known roles, commit stable identities, local repair under exposure locks; optimized for streaming, risk of early suboptimal choice.
D4 graph-driven composition: derive hierarchy/sequence/comparison from typed edges, bounded graph traversal and canonical ordering; useful for relational explanations, fallback on ambiguous/cyclic containment.
D5 retrieval of authored exemplars: deterministic retrieval from approved template metadata using role counts, density and topology; no per-token LLM, no private text cache, exact version; risk of coverage gaps.
All implement same proposed RepresentationCandidate interface. D3 may wrap D1/D2/D4/D5; compare standalone and hybrid. No new runtime or dependency. No claim these are novel independently.