import { z } from "zod";

export const Evidence = z.object({
  sourceId: z.string(),
  quote: z.string(),
  location: z.string(),
  speakerRole: z.string().nullable(),
});

export const Actor = z.object({
  id: z.string(),
  role: z.string(),
  description: z.string(),
});

export const Step = z.object({
  id: z.string(),
  type: z.enum(["start", "task", "decision", "end"]),
  gatewayKind: z.enum(["exclusive","parallel"]).optional(),
  label: z.string(),
  description: z.string(),
  actorId: z.string(),
  tool: z.enum([
    "paper",
    "excel",
    "whatsapp",
    "email",
    "phone",
    "in_person",
    "software",
    "none",
    "unknown",
  ]),
  isManual: z.boolean(),
  waitTime: z.string().nullable(),
  evidence: z.array(Evidence),
});

export const Flow = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  label: z.string().nullable(),
  isLoopBack: z.boolean(),
});

export const Statement = z.object({
  claim: z.string(),
  evidence: z.array(Evidence),
});

export const Contradiction = z.object({
  id: z.string(),
  topic: z.string(),
  statementA: Statement,
  statementB: Statement,
  whyItMatters: z.string(),
  severity: z.enum(["high", "medium", "low"]),
  relatedStepIds: z.array(z.string()),
  questionToResolve: z.string(),
});

export const Problem = z.object({
  id: z.string(),
  title: z.string(),
  type: z.enum([
    "bottleneck",
    "repetitive_task",
    "missing_information",
    "rework_loop",
    "single_point_of_failure",
    "other",
  ]),
  description: z.string(),
  relatedStepIds: z.array(z.string()),
  frequency: z.enum(["daily", "weekly", "monthly", "rare", "unknown"]),
  timeImpact: z.enum(["high", "medium", "low", "unknown"]),
  mentionedByRoles: z.array(z.string()),
  evidence: z.array(Evidence),
  recommendation: z.object({
    category: z.enum(["existing_tool", "ai_or_custom", "digitise_first"]),
    suggestedSolution: z.string(),
    rationale: z.string(),
    effort: z.enum(["low", "medium", "high"]),
  }),
  // How to measure the improvement (productivity, execution time, cost), with today's value when known.
  indicator: z
    .object({ name: z.string(), today: z.string().nullable() })
    .nullable()
    .optional(),
});

export const Assumption = z.object({
  id: z.string(),
  statement: z.string(),
  basis: z.string(),
  questionForNextInterview: z.string(),
});

export const Diagnosis = z.object({
  summary: z.string(),
  actors: z.array(Actor),
  process: z.object({
    name: z.string(),
    steps: z.array(Step),
    flows: z.array(Flow),
  }),
  contradictions: z.array(Contradiction),
  problems: z.array(Problem),
  assumptions: z.array(Assumption),
});

export const EnrichedEvidence = Evidence.extend({
  verified: z.boolean(),
  matchedLocation: z.string().nullable(),
});

export const EnrichedStep = Step.extend({
  evidence: z.array(EnrichedEvidence),
  editedBy: z.string().nullable(),
});

export const ResolutionStatus = z.enum(["open", "both_true", "confirmed_by_data", "resolved"]);
export type ResolutionStatus = z.infer<typeof ResolutionStatus>;

export const EnrichedContradiction = Contradiction.extend({
  statementA: Statement.extend({ evidence: z.array(EnrichedEvidence) }),
  statementB: Statement.extend({ evidence: z.array(EnrichedEvidence) }),
  resolutionStatus: ResolutionStatus.optional(),
  resolutionNote: z.string().nullable().optional(),
  editedBy: z.string().nullable(),
});

export const EnrichedProblem = Problem.extend({
  evidence: z.array(EnrichedEvidence),
  score: z.number(),
  rank: z.number(),
  scoreBreakdown: z.object({
    frequency: z.number(),
    timeImpact: z.number(),
    mentions: z.number(),
    evidenceBonus: z.number(),
  }),
  editedBy: z.string().nullable(),
});

export const EnrichedAssumption = Assumption.extend({
  editedBy: z.string().nullable(),
});

export const EnrichedDiagnosis = Diagnosis.extend({
  process: z.object({
    name: z.string(),
    steps: z.array(EnrichedStep),
    flows: z.array(Flow),
  }),
  contradictions: z.array(EnrichedContradiction),
  problems: z.array(EnrichedProblem),
  assumptions: z.array(EnrichedAssumption),
});

export const ChangeSummary = z.object({
  lines: z.array(z.string()),
  stepsAdded: z.array(z.string()),
  stepsRemoved: z.array(z.string()),
  stepsRelabelled: z.array(
    z.object({ id: z.string(), from: z.string(), to: z.string() }),
  ),
  contradictionsAdded: z.array(z.string()),
  contradictionsRemoved: z.array(z.string()),
  problemsAdded: z.array(z.string()),
  problemsRemoved: z.array(z.string()),
  rankChanges: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      from: z.number(),
      to: z.number(),
    }),
  ),
  assumptionsAdded: z.array(z.string()),
  assumptionsRemoved: z.array(z.string()),
});

export type Evidence = z.infer<typeof Evidence>;
export type Diagnosis = z.infer<typeof Diagnosis>;
export type EnrichedEvidence = z.infer<typeof EnrichedEvidence>;
export type EnrichedDiagnosis = z.infer<typeof EnrichedDiagnosis>;
export type EnrichedProblem = z.infer<typeof EnrichedProblem>;
export type EnrichedContradiction = z.infer<typeof EnrichedContradiction>;
export type EnrichedStep = z.infer<typeof EnrichedStep>;
export type EnrichedAssumption = z.infer<typeof EnrichedAssumption>;
export type ChangeSummary = z.infer<typeof ChangeSummary>;
