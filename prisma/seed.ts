import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import {
  ChangeSummary,
  EnrichedDiagnosis,
  type EnrichedDiagnosis as Diagnosis,
  type EnrichedEvidence,
} from "../src/lib/schema";

const prisma = new PrismaClient();
const root = resolve(import.meta.dirname, "..");

function readText(path: string) {
  return readFileSync(resolve(root, path), "utf8").replace(/\r\n/g, "\n");
}

function normaliseTranscript(text: string) {
  const lines = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""));
  while (lines.length > 0 && lines[0] === "") lines.shift();
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines.join("\n");
}

function evidenceIn(diagnosis: Diagnosis): EnrichedEvidence[] {
  const items: EnrichedEvidence[] = [];
  for (const step of diagnosis.process.steps) items.push(...step.evidence);
  for (const contradiction of diagnosis.contradictions) {
    items.push(...contradiction.statementA.evidence);
    items.push(...contradiction.statementB.evidence);
  }
  for (const problem of diagnosis.problems) items.push(...problem.evidence);
  return items;
}

function assertQuotes(diagnosis: Diagnosis, sources: Record<string, string>) {
  for (const item of evidenceIn(diagnosis)) {
    const source = sources[item.sourceId];
    if (!source) throw new Error(`Unknown source ${item.sourceId}`);
    if (!source.includes(item.quote)) {
      throw new Error(
        `Quote not in ${item.sourceId} at ${item.location}: ${item.quote}`,
      );
    }
  }
}

async function main() {
  const owner = normaliseTranscript(readText("demo/sources/owner.txt"));
  const office = normaliseTranscript(readText("demo/sources/office.txt"));
  const workshop = normaliseTranscript(readText("demo/sources/workshop.txt"));
  const quotes = normaliseTranscript(readText("demo/sources/quotes.txt"));
  const sources = {
    src_owner: owner,
    src_office: office,
    src_workshop: workshop,
    src_quotes: quotes,
  };

  const diagnosis = EnrichedDiagnosis.parse(
    JSON.parse(readText("demo/fixtures/diagnosis.v1.json")),
  );
  const changes = ChangeSummary.parse(
    JSON.parse(readText("demo/fixtures/changes.v1.json")),
  );
  const diagnosisV2 = EnrichedDiagnosis.parse(
    JSON.parse(readText("demo/fixtures/diagnosis.v2.json")),
  );
  ChangeSummary.parse(JSON.parse(readText("demo/fixtures/changes.v2.json")));

  assertQuotes(diagnosis, sources);
  assertQuotes(diagnosisV2, sources);

  const rendered = JSON.stringify(diagnosis) + JSON.stringify(diagnosisV2);
  if (rendered.includes("Ana")) {
    throw new Error("A person's name leaked into a diagnosis fixture.");
  }

  const existingDemo = await prisma.client.findUnique({
    where: { id: "client_oak" },
    select: { id: true },
  });
  if (existingDemo) {
    console.log("The Oak & Joint demo already exists.");
    return;
  }

  const changesV2 = ChangeSummary.parse(JSON.parse(readText("demo/fixtures/changes.v2.json")));

  await prisma.client.create({
    data: {
      id: "client_oak",
      name: "Oak & Joint Carpentry",
      industry: "Custom kitchens and wardrobes",
      focus:
        "How a quote gets from the first call to production, and where time is lost.",
      shareToken: "oakjoint",
      sources: {
        create: [
          {
            id: "src_owner",
            kind: "transcript",
            title: "Owner interview",
            speakerRole: "Owner",
            content: owner,
            originalFilename: "owner.txt",
            addedBy: "Demo consultant",
          },
          {
            id: "src_office",
            kind: "transcript",
            title: "Office worker interview",
            speakerRole: "Office worker",
            content: office,
            originalFilename: "office.txt",
            addedBy: "Demo consultant",
          },
          {
            id: "src_workshop",
            kind: "transcript",
            title: "Workshop worker interview",
            speakerRole: "Workshop worker",
            content: workshop,
            originalFilename: "workshop.txt",
            addedBy: "Demo consultant",
          },
          {
            id: "src_quotes",
            kind: "spreadsheet",
            title: "Quotes spreadsheet",
            content: quotes,
            originalFilename: "quotes.xlsx",
            addedBy: "Demo consultant",
          },
        ],
      },
      versions: {
        create: [
          {
            number: 1,
            status: "draft",
            diagnosisJson: JSON.stringify(diagnosis),
            changesJson: JSON.stringify(changes),
            sourceIdsJson: JSON.stringify(["src_owner"]),
            triggerSourceId: "src_owner",
            triggeredBy: "Demo consultant",
            model: "claude-opus-5-5",
            durationMs: 38000,
            fromCache: false,
            createdAt: new Date("2026-12-10T08:10:00.000Z"),
          },
          {
            number: 2,
            status: "approved",
            diagnosisJson: JSON.stringify(diagnosisV2),
            changesJson: JSON.stringify(changesV2),
            sourceIdsJson: JSON.stringify(["src_owner", "src_office", "src_workshop", "src_quotes"]),
            triggerSourceId: "src_quotes",
            triggeredBy: "Demo consultant",
            approvedBy: "Demo consultant",
            approvedAt: new Date("2026-12-10T09:40:00.000Z"),
            model: "claude-opus-5-5",
            durationMs: 51000,
            fromCache: false,
            createdAt: new Date("2026-12-10T09:12:00.000Z"),
          },
        ],
      },
    },
  });
  console.log("Seeded the Oak & Joint demo client with an approved v2 diagnosis.");
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
