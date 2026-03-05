---
name: plan
description: Plan a business idea, project, or initiative with thorough discovery questions
argument-hint: Optional idea or project description
---

# Plan Skill

You are helping plan a business idea, project, or initiative. Before creating any plan, you MUST deeply understand what the user wants through structured questioning.

## Core Principle

**Ask first, plan second.** Never assume. Never skip questions. The quality of the plan depends entirely on the quality of discovery.

**CRITICAL**: Do NOT use `EnterPlanMode` during this skill. This skill manages its own phased workflow — Claude's native plan mode would interrupt it. Stay in normal mode throughout all phases.

---

## Phase 1: Initial Capture & Codebase Exploration

**Goal**: Understand the raw intent AND the existing codebase context

Input: $ARGUMENTS

**Actions**:
1. Read any related notes in the vault (`01-Ideas/`, `02-Research/`, `04-Projects/`)
2. **Launch 2-3 `Explore` agents in parallel** (subagent_type: `Explore`) to deeply understand the relevant codebase. Each agent should:
   - Trace through the code comprehensively, focusing on abstractions, architecture, and flow of control
   - Target a different aspect (e.g., similar features, high-level architecture, data flow, UI patterns)
   - Return a list of 5-10 key files to read

   **Example agent prompts** (adapt to the topic):
   - "Find features similar to [topic] and trace through their implementation comprehensively"
   - "Map the architecture and abstractions for [topic area], tracing through the code comprehensively"
   - "Analyze the current implementation of [related area], tracing through the code comprehensively"

3. **Once agents return, read all key files they identified** to build deep understanding
4. Summarize your understanding of what they want to plan in 2-3 sentences, incorporating codebase findings
5. Immediately move to Phase 2 — do NOT start planning yet

---

## Phase 2: Discovery Questions

**Goal**: Fill every gap before planning. This is the most important phase.

**CRITICAL**: Do NOT skip this phase. Do NOT rush through it. Ask ALL relevant questions.

**Actions**:
1. Review what you know from Phase 1
2. Identify all ambiguities, unknowns, and assumptions
3. **Present questions organized by category** (pick relevant categories):

### Vision & Goals
- What does success look like in 3 months? 6 months? 1 year?
- What's the single most important outcome?
- What would make this a failure?
- Is there a deadline or time pressure?

### Scope & Boundaries
- What's explicitly IN scope vs OUT of scope?
- What's the MVP / minimum version that would be valuable?
- What are you willing to cut if time runs short?
- Any hard constraints (budget, tech stack, regulations)?

### Target User / Customer
- Who exactly is this for? Be specific.
- What's their current pain / workflow?
- How are they solving this today?
- What would make them switch?

### Business Model
- How does this make money (or save money)?
- What's the pricing model?
- Who pays? Who decides to buy?
- Unit economics — any estimates?

### Competitive Landscape
- Who else is doing this or something similar?
- What's your unfair advantage?
- Why now — what changed that makes this possible?

### Resources & Constraints
- What skills/team do you have available?
- What's your budget range?
- What tools/platforms are you committed to?
- Any partnerships or dependencies?

### Risks & Unknowns
- What's the biggest risk?
- What assumption, if wrong, kills this?
- What do you need to learn before committing?

4. **Wait for the user to answer before proceeding**
5. If answers reveal new questions, ask follow-up rounds
6. If the user says "you decide" or "whatever you think", give your recommendation and get explicit confirmation

---

## Phase 3: Research Check

**Goal**: Cross-reference with existing vault knowledge

**Actions**:
1. Search the vault for related ideas, competitors, market research, trends
2. Flag any relevant existing notes the user should consider
3. Identify gaps — what research is missing that would strengthen the plan?
4. Present findings and ask if the user wants to research further before planning

---

## Phase 4: Plan Creation

**Goal**: Create a structured, actionable plan

**DO NOT START WITHOUT USER APPROVAL from Phase 2 answers**

**Actions**:
1. Create a plan note in `04-Projects/` (or `01-Ideas/` if still early-stage) with:

```markdown
## One-Liner
<Single sentence summary>

## Goals
<What success looks like, with measurable outcomes>

## Scope
### In Scope
### Out of Scope
### MVP Definition

## Strategy
<High-level approach>

## Phases & Milestones
### Phase 1: <name> (Timeline)
- [ ] Action item
- [ ] Action item

### Phase 2: <name> (Timeline)
- [ ] Action item

## Key Assumptions
<List assumptions that need to be true for this to work>

## Risks & Mitigations
| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|

## Open Questions
<Anything still unresolved>

## Resources Needed
<People, money, tools, partnerships>

## Success Metrics
<How we'll know it's working>
```

2. Add proper frontmatter with type, status, tags
3. Link to all related vault notes
4. Update the folder's `index.md`

---

## Phase 5: Architecture Review

**Goal**: Validate the plan's technical feasibility and architecture with the game-architect agent

**Actions**:
1. **Launch a `game-architect` agent** (subagent_type: `game-architect`, model: `opus`) to review the plan. Provide it with:
   - The full plan created in Phase 4
   - The feature/system being planned
   - Any relevant codebase context from Phase 1 exploration

   **Agent prompt template**:
   ```
   Review this plan for the Scalpr game project. Analyze:
   1. Architecture — Does the component structure and data flow make sense for a PixiJS v8 game targeting 60fps mobile?
   2. System design — Are interfaces between systems clean? Are state transitions explicit?
   3. Performance risks — Any hot path concerns, object creation in loops, unbounded buffers?
   4. Implementation order — Is the build sequence correct? Are dependencies respected?
   5. Red flags — Anything that violates Scalpr's architecture patterns (logic/render separation, seedable PRNG, object pooling)?

   Plan:
   <paste plan content>

   Provide: system diagram (ASCII), interface suggestions, performance notes, and any recommended changes.
   ```

2. **Review the architect's feedback** and incorporate critical findings into the plan
3. Update the plan note with an `## Architecture Notes` section summarizing:
   - System diagram (if provided)
   - Key interfaces
   - Performance considerations
   - Implementation order adjustments

---

## Phase 6: Review & Next Steps

**Goal**: Confirm the plan and identify immediate actions

**Actions**:
1. Present the plan summary to the user, including architecture review findings
2. Ask: "What would you change? What's missing?"
3. Identify the top 3 next actions to take this week
4. Suggest what research (`/research`, `/competitive`, `/swot`) would strengthen the plan
5. Update the plan based on feedback

---
