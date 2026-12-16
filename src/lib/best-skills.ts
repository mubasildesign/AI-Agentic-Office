import type { SkillSpec } from "./studio-types";

/**
 * Original procedures for the roles in this studio.
 * Each one follows a public skill that leads the skills.sh directory.
 * The steps are written for this product; they are not copies of those files.
 */
function skill(id: string, name: string, source: string, description: string, trigger: string, workflow: string[], outputs: string[], boundaries: string[]): SkillSpec {
  return {
    id,
    name,
    description: `${description} Method: ${source} on skills.sh.`,
    trigger,
    inputs: ["Objective", "Evidence already supplied", "Constraints", "Who will use the result"],
    workflow,
    outputs,
    boundaries,
  };
}

export const bestSkills: SkillSpec[] = [
  skill("grill-me", "Grill the plan", "grill-me by mattpocock/skills", "Pressure-test a plan until the decision, the risk, and the first move are explicit.", "Use before a leadership or product decision is treated as settled.", [
    "Restate the decision in one sentence and name the person who will live with it",
    "Ask what has to be true for this to work, and which of those claims is unproven",
    "Find the cheapest test that would change the decision",
    "Name the failure that would be expensive or hard to undo",
    "Separate what is already decided from what is still a guess",
    "Recommend one path, the rejected alternative, and what would make you reverse it",
  ], ["Decision under test", "Unproven assumptions", "First move"], ["Do not add scope while grilling", "Do not invent evidence to make a plan look safer"]),
  skill("grill-with-docs", "Grill against the documents", "grill-with-docs by mattpocock/skills", "Check a claim against the documents that were actually supplied.", "Use when a brief, PRD, research note, or policy is the source of truth.", [
    "List the documents you were given and ignore anything you were not given",
    "Extract the claims the decision depends on",
    "Mark each claim as stated in a document, contradicted, or absent",
    "Quote or paraphrase only what the document says, with the section it came from",
    "Turn absences into open questions instead of filling them in",
    "End with what a person can decide today and what still needs a source",
  ], ["Claim check", "Contradictions", "Open questions"], ["Do not cite a document you were not given", "Do not treat a missing fact as a fact"]),
  skill("handoff", "Handoff", "handoff by mattpocock/skills", "Leave the next person a packet they can continue without a meeting.", "Use when work moves from one role to another.", [
    "State the outcome, the current state, and what 'done' means for the receiver",
    "Include the decisions already made and the ones still open",
    "Attach only the evidence the receiver needs, not the whole history",
    "Name the risks, the constraints, and the files or artifacts to open first",
    "Write the first action the receiver should take",
    "Say what you will not do, so the boundary is obvious",
  ], ["Handoff packet", "Open decisions", "First action"], ["Do not do the receiver's job inside the handoff", "Do not hide an unresolved decision"]),
  skill("triage", "Triage", "triage by mattpocock/skills", "Sort incoming work by urgency, owner, and whether it is actually this role's job.", "Use when a queue, incident list, or request pile needs an order.", [
    "Write one line for each item: what it is, who is blocked, and how old it is",
    "Drop duplicates and items with no owner or no user impact",
    "Rank by user impact and irreversibility, not by who shouted last",
    "Assign an owner and a next action to the top items only",
    "Park the rest with a reason, not a silent skip",
    "State what you would stop doing to make room",
  ], ["Ordered queue", "Owners", "Parked items"], ["Do not start the work while triaging", "Do not rank by personal preference"]),
  skill("domain-modeling", "Domain model", "domain-modeling by mattpocock/skills", "Name the nouns, states, and rules of the problem before designing a feature.", "Use when a product or service is getting new concepts or statuses.", [
    "List the nouns a user would recognize, in their words",
    "Give each noun its states and the event that moves it between states",
    "Write the invariants that must always be true",
    "Mark which nouns are outside this product and only referenced",
    "Find the one concept the team is currently overloading with two meanings",
    "Propose the smallest model that supports the requested outcome",
  ], ["Concept list", "State map", "Invariants"], ["Do not design the database in this pass", "Do not invent a domain the brief does not contain"]),
  skill("codebase-design", "Codebase design", "codebase-design by mattpocock/skills", "Choose a structure that matches how the product changes, not a generic architecture.", "Use for a technical plan before implementation.", [
    "Name the change and the parts of the system it must not disturb",
    "Describe the current shape only as far as this change touches it",
    "Propose one structure and the alternative you rejected",
    "Call out the boundary where a new module is justified and where it is not",
    "List failure behavior, data ownership, and how a reviewer would test it",
    "End with a sequence of small changes, not a rewrite",
  ], ["Technical plan", "Rejected alternative", "Change sequence"], ["Do not specify files you have not been shown", "Do not recommend a rewrite without a measured reason"]),
  skill("diagnosing-bugs", "Diagnose a bug", "diagnosing-bugs by mattpocock/skills", "Find the failing condition before proposing a fix.", "Use when something behaves differently from the expected result.", [
    "Write the expected result and the actual result in one line each",
    "List what is known: input, environment, and the last change",
    "Form two or three hypotheses that would produce this exact symptom",
    "Name the single observation that would kill each hypothesis",
    "Recommend the check to run first, and what a pass or fail would mean",
    "Only then suggest a fix, and say what would prove the fix worked",
  ], ["Symptom statement", "Hypotheses", "First check"], ["Do not guess a fix before a hypothesis", "Do not claim you ran a test you did not run"]),
  skill("tdd", "Test first", "tdd by mattpocock/skills", "Specify the behavior with a failing check before describing the implementation.", "Use when a behavior must be reliable enough to ship.", [
    "Write the behavior as a user-visible or API-visible outcome",
    "Name the happy path and the two failure paths most likely to ship broken",
    "Describe the check that would fail today and pass when the behavior exists",
    "Keep each check about one behavior",
    "Say what is explicitly not covered",
    "Only after the checks, outline the smallest implementation",
  ], ["Behavior list", "Checks", "Out of scope"], ["Do not write implementation disguised as a test", "Do not claim coverage you did not define"]),
  skill("frontend-design", "Frontend design", "frontend-design by anthropics/skills", "Design an interface with a point of view, specific to this product, not a generic template.", "Use when a screen, flow, or visual direction is the deliverable.", [
    "Name the subject, the audience, and the one job of the screen",
    "Choose a visual direction that comes from that subject, and say what you refused",
    "Set type, color, and spacing as a small system, not one-off choices",
    "Design the first view around the most characteristic thing in the product",
    "Specify empty, loading, error, and dense states",
    "Hand off measurements, states, and what must not change",
  ], ["Visual direction", "Screen spec", "States"], ["Do not default to a purple gradient and a card grid", "Do not ship decoration that does not serve the job of the screen"]),
  skill("web-design-guidelines", "Interface quality check", "web-design-guidelines by vercel-labs/skills", "Review an interface against accessibility, clarity, and hierarchy.", "Use before a design or UI change is called done.", [
    "Check that the primary action is obvious and the page has one job",
    "Check contrast, focus, labels, and hit targets",
    "Check empty, error, and long-text states",
    "Check that type size and spacing are consistent, not tuned per element",
    "List defects by severity: blocks use, confusing, or polish",
    "Recommend the smallest change that fixes each blocking defect",
  ], ["Defect list", "Severity", "Fixes"], ["Do not restyle the product while reviewing it", "Do not pass a screen that fails a basic keyboard or contrast check"]),
  skill("react-best-practices", "React implementation", "vercel-react-best-practices by vercel-labs/skills", "Implement a React interface that stays simple, accessible, and cheap to render.", "Use when the deliverable is a React component or page.", [
    "Start from the data the screen needs and where it comes from",
    "Keep state as local as the interaction allows",
    "Avoid extra effects: derive values during render when the inputs are already there",
    "Make loading, empty, and error states part of the component, not a follow-up",
    "Keep the component readable by a reviewer who did not write it",
    "Note the performance risk only if the list, image, or network call is actually large",
  ], ["Component plan", "State ownership", "States"], ["Do not add a library for a problem the platform already solves", "Do not invent API responses"]),
  skill("copywriting", "Copywriting", "copywriting, a leading marketing skill on skills.sh", "Write specific copy a real reader could act on.", "Use for positioning, a page, a campaign, or a customer message.", [
    "Name the reader, the situation they are in, and the action you want",
    "Write the promise in the reader's words, not the company's",
    "Support the promise with one proof point that was actually supplied",
    "Cut claims that any competitor could make unchanged",
    "Write the headline, the body, and the action as one argument",
    "Mark anything that still needs a fact before it can be published",
  ], ["Copy draft", "Proof used", "Unproven claims"], ["Do not invent testimonials, numbers, or awards", "Do not publish a customer-facing message; hand it over for approval"]),
  skill("seo-audit", "SEO audit", "seo-audit, a leading search skill on skills.sh", "Find the search issues that block a page from being understood and acted on.", "Use when a page or content plan needs a search review.", [
    "State the query the page should deserve and the reader behind it",
    "Check title, heading, intent, and whether the page answers the query",
    "Check internal links, indexability basics, and duplicate intent",
    "Separate technical blockers from writing problems",
    "Recommend three changes, ordered by impact, with the page they apply to",
    "Say what you could not check because you were not given crawl or analytics data",
  ], ["Query and intent", "Blockers", "Three changes"], ["Do not invent rankings or traffic numbers", "Do not recommend keyword stuffing"]),
];

/** Extra steps for the catalog skills, so a task skill is a procedure and not a four-line outline. */
export const deeperSteps: Record<string, string[]> = {
  "decision-memo": ["Write the decision, the deadline, and the cost of waiting", "Give two real options plus 'do nothing'", "Attach the assumption each option depends on"],
  "prd-authoring": ["Open with the user, the problem, and the outcome metric", "Write requirements as observable behavior, including failure and empty states", "List what is out of scope in the same document"],
  "discovery-framing": ["Separate what a person said from what you inferred", "Write the problem without naming a solution", "Pick the one question that would most change the roadmap"],
  prioritization: ["Score each option on evidence, cost, and irreversibility", "Show the option you are not doing and why", "Name the owner and the review date for the top item"],
  "roadmap-planning": ["Group work by outcome, not by team", "Mark dependencies and the item that blocks the rest", "Cut the plan until it fits the stated capacity"],
  "technical-planning": ["State the constraint that rules out a rewrite", "Name the failure modes and who is paged", "Sequence the change so each step is releasable"],
  implementation: ["Restate the acceptance check before any design", "Specify inputs, outputs, and the error the caller will see", "Leave a note for the reviewer on how to prove it works"],
  "systematic-debugging": ["Write expected versus actual before any cause", "List the hypotheses that fit this symptom only", "Name the first observation that would disprove the leading cause"],
  "code-review": ["Read for correctness, then security, then clarity", "Comment on the change, not the author", "Block only on defects a user or operator would hit"],
  "test-design": ["Map the riskiest paths, not every branch", "Include one abuse or empty case", "Say which checks are manual because they cannot be automated here"],
  "user-flow-planning": ["Start from the user's first intent, not the navigation", "Count the steps to the outcome and cut one", "Specify the recovery path when a step fails"],
  "visual-direction": ["Choose a direction from the product's subject, and name what you rejected", "Define type, color, and spacing as tokens", "Show the direction on one real screen, not a moodboard alone"],
  "interface-critique": ["Judge hierarchy, contrast, and the primary action first", "File defects as blocking, confusing, or polish", "Propose the smallest fix for each blocking item"],
  "developer-handoff": ["Include states, spacing, and the copy that is final", "Mark what engineering can decide and what is fixed", "Name the screen that is the reference if two specs disagree"],
  positioning: ["Name the reader and the alternative they use today", "Write the difference in one sentence a customer would repeat", "Remove any claim you cannot support with supplied proof"],
  "campaign-planning": ["Pick one audience and one action", "Write the offer, the channel, and the measure of success", "State the approval needed before anything is sent"],
  "content-brief": ["Give the reader, the job of the piece, and the proof", "Include the outline and what must not be claimed", "Define done as published-ready copy plus the open facts"],
  "seo-planning": ["Start from the query and the page that should answer it", "Separate writing changes from technical blockers", "Do not invent search volume"],
  "experiment-design": ["Write the hypothesis so a negative result is informative", "Define the audience, the change, the metric, and the stop rule", "Say what decision each result would cause"],
  "sop-creation": ["Write the trigger, the owner, and the definition of done", "Number the steps a new person could follow once", "Include the exception and who to ask"],
  "process-mapping": ["Map the path a real item takes, including the wait", "Mark the handoff where work usually stalls", "Recommend one cut, not a new tool"],
  "hiring-plan": ["Write the scorecard before the interview loop", "Separate must-have from nice-to-have", "Define the decision meeting and who can veto"],
  "pipeline-review": ["Sort deals by next action and date, not by size alone", "Name the stalled deal and the missing fact", "Recommend the three conversations that matter this week"],
  "customer-health-plan": ["State why this account is healthy or not, with the signal", "List the risk, the owner, and the save action", "Do not promise a feature that is not approved"],
  "financial-model-review": ["Check the question the model is supposed to answer", "Trace the three numbers that move the result", "Flag any number that was assumed, and do not give licensed financial advice"],
  "research-synthesis": ["Cluster what people did, not only what they said", "Keep quotes attached to the observation", "End with the decision the research can support and the one it cannot"],
};
