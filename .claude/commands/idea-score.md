---
name: idea-score
description: Score and evaluate a business idea against validation criteria
---

# Idea Scoring Skill

Score a business idea against key validation criteria. The user may specify an idea by name (look it up in `01-Ideas/`) or describe a new one.

## Process

1. **Find or capture the idea** — read the note from `01-Ideas/` or create one if it doesn't exist
2. **Score against 10 criteria** (1-5 scale each):

| Criterion | Question | Score |
|-----------|----------|-------|
| Problem Clarity | Can you state the problem in one sentence? | /5 |
| Problem Severity | How painful is this for customers? | /5 |
| Market Size | Is the market large enough? ($100M+) | /5 |
| Market Growth | Is the market growing? | /5 |
| Competition | How crowded is the space? (5 = wide open) | /5 |
| Differentiation | Is this 10x better than alternatives? | /5 |
| Revenue Potential | Can this reach $1M ARR in 2-3 years? | /5 |
| Feasibility | Can you build an MVP in 4 weeks? | /5 |
| Founder Fit | Do you have relevant expertise/passion? | /5 |
| Timing | Why now? Is there a catalyst? | /5 |

3. **Calculate total** out of 50
4. **Provide verdict:**
   - 40-50: Strong — pursue aggressively
   - 30-39: Promising — needs more validation on weak areas
   - 20-29: Weak — consider pivoting
   - <20: Kill — move on

5. **Identify the top 3 weakest areas** and suggest specific next steps to validate them
6. **Update the idea note** with the score and verdict in a `## Scoring` section
7. Update frontmatter `confidence` based on score (40+ = high, 30+ = medium, <30 = low)

Be honest and rigorous. Inflated scores help nobody.
